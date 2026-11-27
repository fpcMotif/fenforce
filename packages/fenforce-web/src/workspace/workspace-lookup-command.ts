import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import { WorkspaceSummarySchema } from '../domain/workspace.ts';
import { WorkspaceService } from '../services/workspace-service.ts';

export const LookupWorkspaceOutcome = UiSchema.TaggedEnum({
  FoundWorkspace: { summary: WorkspaceSummarySchema },
  MissingWorkspace: { workspaceId: Schema.String },
  LookupFailed: {},
});

type LookupOutcomeValue = typeof LookupWorkspaceOutcome.Type;

export class GetWorkspaceCommand extends Command.Service<GetWorkspaceCommand>()(
  'fenforce-web/GetWorkspace',
  {
    args: { workspaceId: Schema.String },
    success: LookupWorkspaceOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLookupLayer() {
      const workspaces = yield* WorkspaceService;

      return ({ workspaceId }): Effect.Effect<LookupOutcomeValue> =>
        workspaces.getMine(workspaceId).pipe(
          Effect.match({
            onSuccess: (maybeSummary) =>
              Option.isSome(maybeSummary)
                ? LookupWorkspaceOutcome.FoundWorkspace({
                    summary: maybeSummary.value,
                  })
                : LookupWorkspaceOutcome.MissingWorkspace({ workspaceId }),
            onFailure: () => LookupWorkspaceOutcome.LookupFailed(),
          }),
        );
    }),
  );
}

export const WorkspaceLookupLayer = GetWorkspaceCommand.layer;
