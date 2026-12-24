import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import { AccountActivityFailureCodeSchema } from '../../domain/account-activity.ts';
import { AccountActivityService } from '../../services/account-activity-service.ts';

export const CreateActivityOutcome = UiSchema.TaggedEnum({
  Created: { activityId: Schema.String },
  Failed: { code: AccountActivityFailureCodeSchema },
});

const toCreateActivityOutcome = <
  TError extends {
    readonly code: typeof AccountActivityFailureCodeSchema.Type;
  },
>(
  effect: Effect.Effect<string, TError>,
) =>
  effect.pipe(
    Effect.match({
      onSuccess: (activityId) => CreateActivityOutcome.Created({ activityId }),
      onFailure: (failure) =>
        CreateActivityOutcome.Failed({ code: failure.code }),
    }),
  );

export class CreateAccountTaskCommand extends Command.Service<CreateAccountTaskCommand>()(
  'fenforce-web/CreateAccountTask',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      title: Schema.String,
      dueDate: Schema.NullOr(Schema.String),
    },
    success: CreateActivityOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateTaskLayer() {
      const activities = yield* AccountActivityService;

      return ({ workspaceId, companyId, title, dueDate }) =>
        toCreateActivityOutcome(
          activities.createTask({ workspaceId, companyId, title, dueDate }),
        );
    }),
  );
}

export class CreateAccountNoteCommand extends Command.Service<CreateAccountNoteCommand>()(
  'fenforce-web/CreateAccountNote',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      body: Schema.String,
    },
    success: CreateActivityOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateNoteLayer() {
      const activities = yield* AccountActivityService;

      return ({ workspaceId, companyId, body }) =>
        toCreateActivityOutcome(
          activities.createNote({ workspaceId, companyId, body }),
        );
    }),
  );
}
