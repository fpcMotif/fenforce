import {
  isNonEmptyString,
  isNull,
  isString,
  isUndefined,
} from '@sniptt/guards';
import { Context, Effect, Layer, Option } from 'effect';
import type {
  AccountFailureCode,
  AccountIndustry,
  AccountListPage,
  EligibleOwnerListPage,
} from '../domain/account.ts';
import {
  ACCOUNT_OWNERS_PAGE_SIZE,
  ACCOUNT_PAGE_SIZE,
  AccountActionError,
  decodeAccountListPage,
  decodeEligibleOwnerListPage,
  isUnavailableOwnerFilterError,
  validateAccountDomain,
  validateAccountName,
} from '../domain/account.ts';
import type { AccountListQuery } from '../domain/account-query.ts';
import { toConvexAccountListArgs } from '../domain/account-query.ts';
import type { ConvexRpcError } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

type ListAccountsInput = {
  readonly workspaceId: string;
  readonly query: AccountListQuery;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type ListEligibleOwnersInput = {
  readonly workspaceId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type CreateAccountInput = {
  readonly workspaceId: string;
  readonly name: string;
  readonly industry: AccountIndustry | null;
  readonly domainName?: string | null;
  readonly accountOwnerId?: string | null;
  readonly operationId?: string;
};

type CreateAccountPayload = {
  operationId: string;
  workspaceId: string;
  name: string;
  industry: AccountIndustry | null;
  domainName?: string;
  accountOwnerId?: string;
};

type AccountOperations = {
  readonly list: (
    input: ListAccountsInput,
  ) => Effect.Effect<AccountListPage, AccountActionError>;
  readonly listEligibleOwners: (
    input: ListEligibleOwnersInput,
  ) => Effect.Effect<EligibleOwnerListPage, AccountActionError>;
  readonly create: (
    input: CreateAccountInput,
  ) => Effect.Effect<string, AccountActionError>;
};

const KNOWN_ACCOUNT_ERROR_CODES = [
  'INVALID_COMPANY_NAME',
  'INVALID_DOMAIN_NAME',
  'COMPANY_CHANGED',
  'FORBIDDEN',
] as const;

const toAccountErrorCode = (code: string | undefined): AccountFailureCode =>
  KNOWN_ACCOUNT_ERROR_CODES.find((candidate) => candidate === code) ??
  'UNKNOWN';

const mapListAccountError = (
  query: AccountListQuery,
  failure: ConvexRpcError,
): AccountActionError => {
  if (!isNull(query.ownerId) && isUnavailableOwnerFilterError(failure)) {
    return new AccountActionError({
      code: 'OWNER_FILTER_UNAVAILABLE',
      reason: failure.message,
    });
  }

  return new AccountActionError({
    code: toAccountErrorCode(failure.code),
    reason: failure.message,
  });
};

const validateOptionalDomain = (
  domainName: string | null | undefined,
): Effect.Effect<string | undefined, AccountActionError> => {
  if (isNull(domainName) || isUndefined(domainName)) {
    return Effect.undefined;
  }

  const validDomain = validateAccountDomain(domainName);

  if (Option.isNone(validDomain)) {
    return Effect.fail(
      new AccountActionError({
        code: 'INVALID_DOMAIN_NAME',
        reason: 'INVALID_DOMAIN_NAME',
      }),
    );
  }

  return Effect.succeed(validDomain.value);
};

const buildCreatePayload = (
  input: CreateAccountInput,
): Effect.Effect<CreateAccountPayload, AccountActionError> =>
  Effect.gen(function* validateCreateInput() {
    const validName = validateAccountName(input.name);

    if (Option.isNone(validName)) {
      return yield* new AccountActionError({
        code: 'INVALID_COMPANY_NAME',
        reason: 'INVALID_COMPANY_NAME',
      });
    }

    const validDomain = yield* validateOptionalDomain(input.domainName);

    const payload: CreateAccountPayload = {
      operationId: input.operationId ?? crypto.randomUUID(),
      workspaceId: input.workspaceId,
      name: validName.value,
      industry: input.industry,
    };

    if (!isUndefined(validDomain)) {
      payload.domainName = validDomain;
    }

    if (isNonEmptyString(input.accountOwnerId)) {
      payload.accountOwnerId = input.accountOwnerId;
    }

    return payload;
  });

export class AccountService extends Context.Service<
  AccountService,
  AccountOperations
>()('fenforce-web/AccountService') {
  static readonly layerLive: Layer.Layer<
    AccountService,
    never,
    ConvexClientService
  > = Layer.effect(
    AccountService,
    Effect.gen(function* buildAccountService() {
      const client = yield* ConvexClientService;

      return {
        list: ({
          workspaceId,
          query,
          cursor = Option.none(),
          numItems = ACCOUNT_PAGE_SIZE,
        }) =>
          client
            .query(
              'workspaceCompanies:list',
              toConvexAccountListArgs(
                workspaceId,
                query,
                Option.getOrNull(cursor),
                numItems,
              ),
            )
            .pipe(
              Effect.mapError((failure) => mapListAccountError(query, failure)),
              Effect.flatMap((raw) =>
                Effect.fromOption(decodeAccountListPage(raw)).pipe(
                  Effect.mapError(
                    () =>
                      new AccountActionError({
                        code: 'INVALID_ACCOUNT_PAGE',
                        reason: 'INVALID_ACCOUNT_PAGE',
                      }),
                  ),
                ),
              ),
            ),
        listEligibleOwners: ({
          workspaceId,
          cursor = Option.none(),
          numItems = ACCOUNT_OWNERS_PAGE_SIZE,
        }) =>
          client
            .query('workspaceCompanies:listEligibleOwners', {
              workspaceId,
              paginationOpts: {
                numItems,
                cursor: Option.getOrNull(cursor),
              },
            })
            .pipe(
              Effect.mapError(
                (failure) =>
                  new AccountActionError({
                    code: toAccountErrorCode(failure.code),
                    reason: failure.message,
                  }),
              ),
              Effect.flatMap((raw) =>
                Effect.fromOption(decodeEligibleOwnerListPage(raw)).pipe(
                  Effect.mapError(
                    () =>
                      new AccountActionError({
                        code: 'INVALID_ACCOUNT_PAGE',
                        reason: 'INVALID_ACCOUNT_PAGE',
                      }),
                  ),
                ),
              ),
            ),
        create: (input) =>
          Effect.gen(function* runCreateAccount() {
            const payload = yield* buildCreatePayload(input);

            const result = yield* client
              .mutation('workspaceCompanies:create', payload)
              .pipe(
                Effect.mapError(
                  (failure) =>
                    new AccountActionError({
                      code: toAccountErrorCode(failure.code),
                      reason: failure.message,
                    }),
                ),
              );

            if (!isString(result) || !isNonEmptyString(result)) {
              return yield* new AccountActionError({
                code: 'INVALID_ACCOUNT_ID',
                reason: 'INVALID_ACCOUNT_ID',
              });
            }

            return result;
          }),
      };
    }),
  );
}
