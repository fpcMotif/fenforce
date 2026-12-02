// traits-ignore-file tag-each-failure-reason: Wraps external Convex saved-view RPC failures into typed AccountViewError codes handled at the service boundary.
import { isNonEmptyString, isString } from '@sniptt/guards';
import { Context, Effect, Layer, Option } from 'effect';
import type {
  AccountViewConfiguration,
  AccountViewFailureCode,
  AccountViewListPage,
  AccountViewScope,
} from '../domain/account-query.ts';
import {
  ACCOUNT_VIEW_PAGE_SIZE,
  AccountViewActionError,
  decodeAccountViewListPage,
  validateAccountViewName,
} from '../domain/account-query.ts';
import { ConvexClientService } from './convex-client-service.ts';

type ListAccountViewsInput = {
  readonly workspaceId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type SaveAccountViewInput = {
  readonly workspaceId: string;
  readonly name: string;
  readonly scope: AccountViewScope;
  readonly configuration: AccountViewConfiguration;
};

type RemoveAccountViewInput = {
  readonly workspaceId: string;
  readonly viewId: string;
  readonly expectedRevision: number;
};

type AccountViewOperations = {
  readonly list: (
    input: ListAccountViewsInput,
  ) => Effect.Effect<AccountViewListPage, AccountViewActionError>;
  readonly save: (
    input: SaveAccountViewInput,
  ) => Effect.Effect<string, AccountViewActionError>;
  readonly remove: (
    input: RemoveAccountViewInput,
  ) => Effect.Effect<void, AccountViewActionError>;
};

const KNOWN_VIEW_ERROR_CODES = [
  'INVALID_VIEW_NAME',
  'REVISION_CONFLICT',
  'FORBIDDEN',
  'VIEW_NOT_FOUND',
] as const;

const toViewErrorCode = (code: string | undefined): AccountViewFailureCode =>
  KNOWN_VIEW_ERROR_CODES.find((candidate) => candidate === code) ?? 'UNKNOWN';

const toMutableConfiguration = (configuration: AccountViewConfiguration) => ({
  columns: [...configuration.columns],
  search: configuration.search,
  filters: { ...configuration.filters },
  sort: { ...configuration.sort },
});

export class AccountViewService extends Context.Service<
  AccountViewService,
  AccountViewOperations
>()('fenforce-web/AccountViewService') {
  static readonly layerLive: Layer.Layer<
    AccountViewService,
    never,
    ConvexClientService
  > = Layer.effect(
    AccountViewService,
    Effect.gen(function* buildAccountViewService() {
      const client = yield* ConvexClientService;

      return {
        list: ({
          workspaceId,
          cursor = Option.none(),
          numItems = ACCOUNT_VIEW_PAGE_SIZE,
        }) =>
          client
            .query('accountViews:list', {
              workspaceId,
              paginationOpts: {
                numItems,
                cursor: Option.getOrNull(cursor),
              },
            })
            .pipe(
              Effect.mapError(
                (failure) =>
                  new AccountViewActionError({
                    code: toViewErrorCode(failure.code),
                    reason: failure.message,
                  }),
              ),
              Effect.flatMap((raw) =>
                Effect.fromOption(decodeAccountViewListPage(raw)).pipe(
                  Effect.mapError(
                    () =>
                      new AccountViewActionError({
                        code: 'INVALID_VIEW_PAGE',
                        reason: 'INVALID_VIEW_PAGE',
                      }),
                  ),
                ),
              ),
            ),
        save: ({ workspaceId, name, scope, configuration }) =>
          Effect.gen(function* runSaveView() {
            const validName = validateAccountViewName(name);

            if (Option.isNone(validName)) {
              return yield* new AccountViewActionError({
                code: 'INVALID_VIEW_NAME',
                reason: 'INVALID_VIEW_NAME',
              });
            }

            const result = yield* client
              .mutation('accountViews:save', {
                workspaceId,
                name: validName.value,
                scope,
                configuration: toMutableConfiguration(configuration),
              })
              .pipe(
                Effect.mapError(
                  (failure) =>
                    new AccountViewActionError({
                      code: toViewErrorCode(failure.code),
                      reason: failure.message,
                    }),
                ),
              );

            if (!isString(result) || !isNonEmptyString(result)) {
              return yield* new AccountViewActionError({
                code: 'INVALID_VIEW_ID',
                reason: 'INVALID_VIEW_ID',
              });
            }

            return result;
          }),
        remove: ({ workspaceId, viewId, expectedRevision }) =>
          client
            .mutation('accountViews:remove', {
              workspaceId,
              viewId,
              expectedRevision,
            })
            .pipe(
              Effect.mapError(
                (failure) =>
                  new AccountViewActionError({
                    code: toViewErrorCode(failure.code),
                    reason: failure.message,
                  }),
              ),
              Effect.asVoid,
            ),
      };
    }),
  );
}
