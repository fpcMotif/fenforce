import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import {
  AccountActivityFailureCodeSchema,
  AccountTaskStatusSchema,
} from '../../domain/account-activity.ts';
import { AccountActivityService } from '../../services/account-activity-service.ts';

export const ToggleActivityTaskOutcome = UiSchema.TaggedEnum({
  Toggled: {
    activityId: Schema.String,
    status: AccountTaskStatusSchema,
  },
  Failed: {
    activityId: Schema.String,
    code: AccountActivityFailureCodeSchema,
  },
});

export class ToggleAccountTaskCommand extends Command.Service<ToggleAccountTaskCommand>()(
  'fenforce-web/ToggleAccountTask',
  {
    args: {
      workspaceId: Schema.String,
      activityId: Schema.String,
      status: AccountTaskStatusSchema,
    },
    success: ToggleActivityTaskOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildToggleTaskLayer() {
      const activities = yield* AccountActivityService;

      return ({ workspaceId, activityId, status }) =>
        activities.toggleTaskStatus({ workspaceId, activityId, status }).pipe(
          Effect.match({
            onSuccess: (nextStatus) =>
              ToggleActivityTaskOutcome.Toggled({
                activityId,
                status: nextStatus,
              }),
            onFailure: (failure) =>
              ToggleActivityTaskOutcome.Failed({
                activityId,
                code: failure.code,
              }),
          }),
        );
    }),
  );
}
