import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import { AccountTaskStatusSchema } from '../../domain/account-activity.ts';
import { ContactActivityFailureCodeSchema } from '../../domain/contact-activity.ts';
import { ContactActivityService } from '../../services/contact-activity-service.ts';

export const ToggleContactTaskOutcome = UiSchema.TaggedEnum({
  Toggled: {
    activityId: Schema.String,
    status: AccountTaskStatusSchema,
  },
  Failed: {
    activityId: Schema.String,
    code: ContactActivityFailureCodeSchema,
  },
});

export class ToggleContactTaskCommand extends Command.Service<ToggleContactTaskCommand>()(
  'fenforce-web/ToggleContactTask',
  {
    args: {
      workspaceId: Schema.String,
      activityId: Schema.String,
      status: AccountTaskStatusSchema,
    },
    success: ToggleContactTaskOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildToggleContactTaskLayer() {
      const activities = yield* ContactActivityService;

      return ({ workspaceId, activityId, status }) =>
        activities.toggleTaskStatus({ workspaceId, activityId, status }).pipe(
          Effect.match({
            onSuccess: (nextStatus) =>
              ToggleContactTaskOutcome.Toggled({
                activityId,
                status: nextStatus,
              }),
            onFailure: (failure) =>
              ToggleContactTaskOutcome.Failed({
                activityId,
                code: failure.code,
              }),
          }),
        );
    }),
  );
}
