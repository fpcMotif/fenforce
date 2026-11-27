import { Command, UiSchema } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';
import {
  AccountListQuerySchema,
  AccountViewFailureCodeSchema,
  AccountViewScopeSchema,
  toAccountViewConfiguration,
} from '../../domain/account-query.ts';
import { AccountViewService } from '../../services/account-view-service.ts';
import { ListAccountViewsCommand } from './account-view-list-command.ts';

export const SaveAccountViewOutcome = UiSchema.TaggedEnum({
  SavedView: { viewId: Schema.String },
  SaveViewFailed: { code: AccountViewFailureCodeSchema },
});

export const RemoveAccountViewOutcome = UiSchema.TaggedEnum({
  RemovedView: { viewId: Schema.String },
  RemoveViewFailed: { code: AccountViewFailureCodeSchema },
});

export class SaveAccountViewCommand extends Command.Service<SaveAccountViewCommand>()(
  'fenforce-web/SaveAccountView',
  {
    args: {
      workspaceId: Schema.String,
      name: Schema.String,
      scope: AccountViewScopeSchema,
      query: AccountListQuerySchema,
    },
    success: SaveAccountViewOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildSaveViewLayer() {
      const views = yield* AccountViewService;

      return ({ workspaceId, name, scope, query }) =>
        views
          .save({
            workspaceId,
            name,
            scope,
            configuration: toAccountViewConfiguration(query),
          })
          .pipe(
            Effect.match({
              onSuccess: (viewId) =>
                SaveAccountViewOutcome.SavedView({ viewId }),
              onFailure: (failure) =>
                SaveAccountViewOutcome.SaveViewFailed({ code: failure.code }),
            }),
          );
    }),
  );
}

export class RemoveAccountViewCommand extends Command.Service<RemoveAccountViewCommand>()(
  'fenforce-web/RemoveAccountView',
  {
    args: {
      workspaceId: Schema.String,
      viewId: Schema.String,
      expectedRevision: Schema.Finite,
    },
    success: RemoveAccountViewOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildRemoveViewLayer() {
      const views = yield* AccountViewService;

      return ({ workspaceId, viewId, expectedRevision }) =>
        views.remove({ workspaceId, viewId, expectedRevision }).pipe(
          Effect.match({
            onSuccess: () => RemoveAccountViewOutcome.RemovedView({ viewId }),
            onFailure: (failure) =>
              RemoveAccountViewOutcome.RemoveViewFailed({ code: failure.code }),
          }),
        );
    }),
  );
}

export const AccountViewCommandsLayer = Layer.mergeAll(
  ListAccountViewsCommand.layer,
  SaveAccountViewCommand.layer,
  RemoveAccountViewCommand.layer,
);
