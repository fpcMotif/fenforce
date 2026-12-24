import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import { AccountListPageSchema } from '../../domain/account.ts';
import { AccountService } from '../../services/account-service.ts';
import {
  LifecycleAccountOutcome,
  toLifecycleOutcome,
} from './account-lifecycle-commands.ts';

export const LoadMoreTrashedOutcome = UiSchema.TaggedEnum({
  LoadedTrashPage: {
    page: AccountListPageSchema,
    requestId: Schema.Finite,
  },
  LoadTrashFailed: {
    requestId: Schema.Finite,
  },
});

export class ReassignTrashedAccountCommand extends Command.Service<ReassignTrashedAccountCommand>()(
  'fenforce-web/ReassignTrashedAccount',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      expectedRevision: Schema.Finite,
      accountOwnerId: Schema.String,
    },
    success: LifecycleAccountOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildReassignTrashedLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, companyId, expectedRevision, accountOwnerId }) =>
        toLifecycleOutcome(
          accounts.reassignTrashed({
            workspaceId,
            companyId,
            expectedRevision,
            accountOwnerId,
          }),
        );
    }),
  );
}

export class LoadMoreTrashedAccountsCommand extends Command.Service<LoadMoreTrashedAccountsCommand>()(
  'fenforce-web/LoadMoreTrashedAccounts',
  {
    args: {
      workspaceId: Schema.String,
      cursor: Schema.String,
      requestId: Schema.Finite,
    },
    success: LoadMoreTrashedOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLoadMoreTrashLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, cursor, requestId }) =>
        accounts
          .listTrash({
            workspaceId,
            cursor: Option.some(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                LoadMoreTrashedOutcome.LoadedTrashPage({ page, requestId }),
              onFailure: () =>
                LoadMoreTrashedOutcome.LoadTrashFailed({ requestId }),
            }),
          );
    }),
  );
}
