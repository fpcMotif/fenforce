import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import { ContactActivityFailureCodeSchema } from '../../domain/contact-activity.ts';
import { ContactActivityService } from '../../services/contact-activity-service.ts';

export const CreateContactActivityOutcome = UiSchema.TaggedEnum({
  Created: { activityId: Schema.String },
  Failed: { code: ContactActivityFailureCodeSchema },
});

const toCreateContactActivityOutcome = <
  TError extends {
    readonly code: typeof ContactActivityFailureCodeSchema.Type;
  },
>(
  effect: Effect.Effect<string, TError>,
) =>
  effect.pipe(
    Effect.match({
      onSuccess: (activityId) =>
        CreateContactActivityOutcome.Created({ activityId }),
      onFailure: (failure) =>
        CreateContactActivityOutcome.Failed({ code: failure.code }),
    }),
  );

export class CreateContactTaskCommand extends Command.Service<CreateContactTaskCommand>()(
  'fenforce-web/CreateContactTask',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      title: Schema.String,
      dueDate: Schema.NullOr(Schema.String),
    },
    success: CreateContactActivityOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateContactTaskLayer() {
      const activities = yield* ContactActivityService;

      return ({ workspaceId, contactId, title, dueDate }) =>
        toCreateContactActivityOutcome(
          activities.createTask({ workspaceId, contactId, title, dueDate }),
        );
    }),
  );
}

export class CreateContactNoteCommand extends Command.Service<CreateContactNoteCommand>()(
  'fenforce-web/CreateContactNote',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      body: Schema.String,
    },
    success: CreateContactActivityOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateContactNoteLayer() {
      const activities = yield* ContactActivityService;

      return ({ workspaceId, contactId, body }) =>
        toCreateContactActivityOutcome(
          activities.createNote({ workspaceId, contactId, body }),
        );
    }),
  );
}
