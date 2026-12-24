import { Command, UiSchema } from '@effect/ui';
import { Effect, Layer, Option, Schema } from 'effect';
import {
  BootstrapWorkspaceRoleSchema,
  WorkspaceListPageSchema,
} from '../domain/workspace.ts';
import { WorkspaceService } from '../services/workspace-service.ts';

export const ListWorkspacesOutcome = UiSchema.TaggedEnum({
  ListedWorkspaces: {
    page: WorkspaceListPageSchema,
    append: Schema.Boolean,
  },
  ListFailed: {},
});

export const CreateWorkspaceOutcome = UiSchema.TaggedEnum({
  CreatedWorkspace: {
    workspaceId: Schema.String,
    role: BootstrapWorkspaceRoleSchema,
  },
  CreateFailed: {},
});

export class ListWorkspacesCommand extends Command.Service<ListWorkspacesCommand>()(
  'fenforce-web/ListWorkspaces',
  {
    args: {
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
    },
    success: ListWorkspacesOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildListLayer() {
      const workspaces = yield* WorkspaceService;

      return ({ cursor, append }) =>
        workspaces.listMine(Option.fromNullishOr(cursor)).pipe(
          Effect.match({
            onSuccess: (page) =>
              ListWorkspacesOutcome.ListedWorkspaces({ page, append }),
            onFailure: () => ListWorkspacesOutcome.ListFailed(),
          }),
        );
    }),
  );
}

export class CreateWorkspaceCommand extends Command.Service<CreateWorkspaceCommand>()(
  'fenforce-web/CreateWorkspace',
  {
    args: {
      name: Schema.String,
      role: BootstrapWorkspaceRoleSchema,
    },
    success: CreateWorkspaceOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateLayer() {
      const workspaces = yield* WorkspaceService;

      return ({ name, role }) =>
        workspaces.create({ name, role }).pipe(
          Effect.match({
            onSuccess: (workspaceId) =>
              CreateWorkspaceOutcome.CreatedWorkspace({ workspaceId, role }),
            onFailure: () => CreateWorkspaceOutcome.CreateFailed(),
          }),
        );
    }),
  );
}

export const WorkspaceCommandsLayer = Layer.mergeAll(
  ListWorkspacesCommand.layer,
  CreateWorkspaceCommand.layer,
);
