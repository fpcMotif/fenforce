// traits-ignore-file read-time-and-randomness-through-effect: Mutation idempotency keys fall back to crypto.randomUUID at the Convex boundary.
import {
  isNonEmptyString,
  isNull,
  isString,
  isUndefined,
} from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Context, Effect, Layer, Option, Stream } from 'effect';
import type {
  AccountFailureCode,
  AccountHistoryPage,
  AccountIndustry,
  AccountLifecycleResult,
  AccountListPage,
  AccountRecord,
  EligibleOwnerListPage,
  WatchAccountUpdate,
  WatchTrashUpdate,
} from '../domain/account.ts';
import {
  ACCOUNT_HISTORY_PAGE_SIZE,
  ACCOUNT_OWNERS_PAGE_SIZE,
  ACCOUNT_PAGE_SIZE,
  AccountActionError,
  decodeAccountHistoryPage,
  decodeAccountLifecycleResult,
  decodeAccountListPage,
  decodeAccountRecord,
  decodeEligibleOwnerListPage,
  isUnavailableOwnerFilterError,
  validateAccountDomain,
  validateAccountName,
} from '../domain/account.ts';
import type { AccountListQuery } from '../domain/account-query.ts';
import { toConvexAccountListArgs } from '../domain/account-query.ts';
import type { ContactSummaryPage } from '../domain/contact-summary.ts';
import {
  decodeContactSummaryPage,
  LINKED_CONTACTS_PAGE_SIZE,
} from '../domain/contact-summary.ts';
import type { ConvexArgs, ConvexRpcError } from './convex-client-service.ts';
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

type GetAccountInput = {
  readonly workspaceId: string;
  readonly companyId: string;
};

type CreateAccountInput = {
  readonly workspaceId: string;
  readonly name: string;
  readonly industry: AccountIndustry | null;
  readonly domainName?: string | null;
  readonly accountOwnerId?: string | null;
  readonly operationId?: string;
};

type UpdateAccountInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly expectedRevision: number;
  readonly name: string;
  readonly industry: AccountIndustry | null;
  readonly domainName?: string | null;
  readonly accountOwnerId?: string | null;
  readonly operationId?: string;
};

type AccountHistoryInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type LifecycleAccountInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly expectedRevision: number;
  readonly operationId?: string;
};

type ReassignTrashedInput = LifecycleAccountInput & {
  readonly accountOwnerId: string;
};

type ListTrashInput = {
  readonly workspaceId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type ListLinkedContactsInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type AccountMutationPayload = {
  operationId: string;
  workspaceId: string;
  name: string;
  industry: AccountIndustry | null;
  domainName?: string;
  accountOwnerId?: string;
};

type UpdateAccountPayload = AccountMutationPayload & {
  companyId: string;
  expectedRevision: number;
};

type AccountOperations = {
  readonly list: (
    input: ListAccountsInput,
  ) => Effect.Effect<AccountListPage, AccountActionError>;
  readonly get: (
    input: GetAccountInput,
  ) => Effect.Effect<AccountRecord | null, AccountActionError>;
  readonly watchGet: (
    input: GetAccountInput,
  ) => Stream.Stream<WatchAccountUpdate>;
  readonly listEligibleOwners: (
    input: ListEligibleOwnersInput,
  ) => Effect.Effect<EligibleOwnerListPage, AccountActionError>;
  readonly create: (
    input: CreateAccountInput,
  ) => Effect.Effect<string, AccountActionError>;
  readonly update: (
    input: UpdateAccountInput,
  ) => Effect.Effect<void, AccountActionError>;
  readonly history: (
    input: AccountHistoryInput,
  ) => Effect.Effect<AccountHistoryPage, AccountActionError>;
  readonly trash: (
    input: LifecycleAccountInput,
  ) => Effect.Effect<AccountLifecycleResult, AccountActionError>;
  readonly restore: (
    input: LifecycleAccountInput,
  ) => Effect.Effect<AccountLifecycleResult, AccountActionError>;
  readonly reassignTrashed: (
    input: ReassignTrashedInput,
  ) => Effect.Effect<AccountLifecycleResult, AccountActionError>;
  readonly listTrash: (
    input: ListTrashInput,
  ) => Effect.Effect<AccountListPage, AccountActionError>;
  readonly watchListTrash: (
    input: ListTrashInput,
  ) => Stream.Stream<WatchTrashUpdate>;
  readonly listLinkedContacts: (
    input: ListLinkedContactsInput,
  ) => Effect.Effect<ContactSummaryPage, AccountActionError>;
};

const KNOWN_ACCOUNT_ERROR_CODES = [
  'INVALID_COMPANY_NAME',
  'INVALID_DOMAIN_NAME',
  'INVALID_ACCOUNT_OWNER',
  'COMPANY_CHANGED',
  'COMPANY_NOT_FOUND',
  'FORBIDDEN',
] as const;

const toAccountErrorCode = (code: string | undefined): AccountFailureCode =>
  KNOWN_ACCOUNT_ERROR_CODES.find((candidate) => candidate === code) ??
  'UNKNOWN';

const mapAccountError = (failure: ConvexRpcError): AccountActionError =>
  new AccountActionError({
    code: toAccountErrorCode(failure.code),
    reason: failure.message,
  });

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

  return mapAccountError(failure);
};

const decodeOrFail = <TData>(
  decoded: Option.Option<TData>,
  code: AccountFailureCode = 'INVALID_ACCOUNT_PAGE',
): Effect.Effect<TData, AccountActionError> =>
  Effect.fromOption(decoded).pipe(
    Effect.mapError(() => new AccountActionError({ code, reason: code })),
  );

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

const validateAccountFields = (
  input: Pick<
    CreateAccountInput,
    | 'workspaceId'
    | 'name'
    | 'industry'
    | 'domainName'
    | 'accountOwnerId'
    | 'operationId'
  >,
): Effect.Effect<AccountMutationPayload, AccountActionError> =>
  Effect.gen(function* validateFields() {
    const validName = validateAccountName(input.name);

    if (Option.isNone(validName)) {
      return yield* new AccountActionError({
        code: 'INVALID_COMPANY_NAME',
        reason: 'INVALID_COMPANY_NAME',
      });
    }

    const validDomain = yield* validateOptionalDomain(input.domainName);

    const payload: AccountMutationPayload = {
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

const buildUpdatePayload = (
  input: UpdateAccountInput,
): Effect.Effect<UpdateAccountPayload, AccountActionError> =>
  validateAccountFields(input).pipe(
    Effect.map((fields) => ({
      ...fields,
      companyId: input.companyId,
      expectedRevision: input.expectedRevision,
    })),
  );

const runDecodedQuery = <TData>(
  client: typeof ConvexClientService.Service,
  name: string,
  args: ConvexArgs,
  decoder: (raw: Value | null | undefined) => Option.Option<TData>,
): Effect.Effect<TData, AccountActionError> =>
  client.query(name, args).pipe(
    Effect.mapError(mapAccountError),
    Effect.flatMap((raw) => decodeOrFail(decoder(raw))),
  );

const toFailedAccountWatch = (failure: AccountActionError) =>
  Stream.succeed<WatchAccountUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

const toFailedTrashWatch = (failure: AccountActionError) =>
  Stream.succeed<WatchTrashUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

const runLifecycleMutation = (
  client: typeof ConvexClientService.Service,
  name: string,
  args: ConvexArgs,
): Effect.Effect<AccountLifecycleResult, AccountActionError> =>
  client.mutation(name, args).pipe(
    Effect.mapError(mapAccountError),
    Effect.flatMap((raw) => decodeOrFail(decodeAccountLifecycleResult(raw))),
  );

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
              Effect.flatMap((raw) => decodeOrFail(decodeAccountListPage(raw))),
            ),
        get: ({ workspaceId, companyId }) =>
          runDecodedQuery(
            client,
            'workspaceCompanies:get',
            { workspaceId, companyId },
            decodeAccountRecord,
          ),
        watchGet: ({ workspaceId, companyId }) =>
          client
            .watchQuery('workspaceCompanies:get', { workspaceId, companyId })
            .pipe(
              Stream.mapError(mapAccountError),
              Stream.mapEffect((raw) =>
                decodeOrFail(decodeAccountRecord(raw)).pipe(
                  Effect.map((account): WatchAccountUpdate => ({
                    _tag: 'Loaded',
                    account,
                  })),
                ),
              ),
              Stream.catch(toFailedAccountWatch),
            ),
        listEligibleOwners: ({
          workspaceId,
          cursor = Option.none(),
          numItems = ACCOUNT_OWNERS_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'workspaceCompanies:listEligibleOwners',
            {
              workspaceId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            },
            decodeEligibleOwnerListPage,
          ),
        create: (input) =>
          Effect.gen(function* runCreateAccount() {
            const payload = yield* validateAccountFields(input);

            const result = yield* client
              .mutation('workspaceCompanies:create', payload)
              .pipe(Effect.mapError(mapAccountError));

            if (!isString(result) || !isNonEmptyString(result)) {
              return yield* new AccountActionError({
                code: 'INVALID_ACCOUNT_ID',
                reason: 'INVALID_ACCOUNT_ID',
              });
            }

            return result;
          }),
        update: (input) =>
          Effect.gen(function* runUpdateAccount() {
            const payload = yield* buildUpdatePayload(input);

            yield* client
              .mutation('workspaceCompanies:update', payload)
              .pipe(Effect.mapError(mapAccountError));
          }),
        history: ({
          workspaceId,
          companyId,
          cursor = Option.none(),
          numItems = ACCOUNT_HISTORY_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'workspaceCompanies:history',
            {
              workspaceId,
              companyId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            },
            decodeAccountHistoryPage,
          ),
        trash: ({ workspaceId, companyId, expectedRevision, operationId }) =>
          runLifecycleMutation(client, 'accountLifecycle:trash', {
            operationId: operationId ?? crypto.randomUUID(),
            workspaceId,
            companyId,
            expectedRevision,
          }),
        restore: ({ workspaceId, companyId, expectedRevision, operationId }) =>
          runLifecycleMutation(client, 'accountLifecycle:restore', {
            operationId: operationId ?? crypto.randomUUID(),
            workspaceId,
            companyId,
            expectedRevision,
          }),
        reassignTrashed: ({
          workspaceId,
          companyId,
          expectedRevision,
          accountOwnerId,
          operationId,
        }) =>
          runLifecycleMutation(client, 'accountLifecycle:reassignTrashed', {
            operationId: operationId ?? crypto.randomUUID(),
            workspaceId,
            companyId,
            expectedRevision,
            accountOwnerId,
          }),
        listTrash: ({
          workspaceId,
          cursor = Option.none(),
          numItems = ACCOUNT_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'accountLifecycle:listTrash',
            {
              workspaceId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            },
            decodeAccountListPage,
          ),
        watchListTrash: ({ workspaceId, numItems = ACCOUNT_PAGE_SIZE }) =>
          client
            .watchQuery('accountLifecycle:listTrash', {
              workspaceId,
              paginationOpts: { numItems, cursor: null },
            })
            .pipe(
              Stream.mapError(mapAccountError),
              Stream.mapEffect((raw) =>
                decodeOrFail(decodeAccountListPage(raw)).pipe(
                  Effect.map((page): WatchTrashUpdate => ({
                    _tag: 'Loaded',
                    page,
                  })),
                ),
              ),
              Stream.catch(toFailedTrashWatch),
            ),
        listLinkedContacts: ({
          workspaceId,
          companyId,
          cursor = Option.none(),
          numItems = LINKED_CONTACTS_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'workspaceContacts:list',
            {
              workspaceId,
              accountId: companyId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            },
            decodeContactSummaryPage,
          ),
      };
    }),
  );
}
