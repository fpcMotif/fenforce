import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import {
  AccountListPageSchema,
  EligibleOwnerListPageSchema,
} from '../../domain/account.ts';
import { AccountListQuerySchema } from '../../domain/account-query.ts';
import { AccountService } from '../../services/account-service.ts';

export const ListAccountsOutcome = UiSchema.TaggedEnum({
  ListedAccounts: {
    page: AccountListPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  OwnerFilterUnavailable: {
    ownerId: Schema.String,
    requestId: Schema.Finite,
  },
  ListAccountsFailed: {
    requestId: Schema.Finite,
  },
});

export const ListEligibleOwnersOutcome = UiSchema.TaggedEnum({
  ListedOwners: {
    page: EligibleOwnerListPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  ListOwnersFailed: {
    requestId: Schema.Finite,
  },
});

export class ListAccountsCommand extends Command.Service<ListAccountsCommand>()(
  'fenforce-web/ListAccounts',
  {
    args: {
      workspaceId: Schema.String,
      query: AccountListQuerySchema,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      numItems: Schema.Finite,
      requestId: Schema.Finite,
    },
    success: ListAccountsOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildListAccountsLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, query, cursor, append, numItems, requestId }) =>
        accounts
          .list({
            workspaceId,
            query,
            cursor: Option.fromNullishOr(cursor),
            numItems,
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                ListAccountsOutcome.ListedAccounts({
                  page,
                  append,
                  requestId,
                }),
              onFailure: (failure) =>
                failure.code === 'OWNER_FILTER_UNAVAILABLE' &&
                query.ownerId !== null
                  ? ListAccountsOutcome.OwnerFilterUnavailable({
                      ownerId: query.ownerId,
                      requestId,
                    })
                  : ListAccountsOutcome.ListAccountsFailed({ requestId }),
            }),
          );
    }),
  );
}

export class ListEligibleOwnersCommand extends Command.Service<ListEligibleOwnersCommand>()(
  'fenforce-web/ListEligibleOwners',
  {
    args: {
      workspaceId: Schema.String,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      requestId: Schema.Finite,
    },
    success: ListEligibleOwnersOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildListOwnersLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, cursor, append, requestId }) =>
        accounts
          .listEligibleOwners({
            workspaceId,
            cursor: Option.fromNullishOr(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                ListEligibleOwnersOutcome.ListedOwners({
                  page,
                  append,
                  requestId,
                }),
              onFailure: () =>
                ListEligibleOwnersOutcome.ListOwnersFailed({ requestId }),
            }),
          );
    }),
  );
}
