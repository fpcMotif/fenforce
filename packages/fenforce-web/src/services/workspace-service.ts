// traits-ignore-file tag-each-failure-reason: Wraps external Convex workspace RPC and decode failures into WorkspaceActionError handled as one reason.
import { isString } from '@sniptt/guards';
import { Context, Effect, Layer, Option } from 'effect';
import type {
  BootstrapWorkspaceRole,
  WorkspaceListPage,
  WorkspaceSummary,
} from '../domain/workspace.ts';
import {
  decodeWorkspaceListPage,
  decodeWorkspaceSummary,
  validateWorkspaceName,
  WorkspaceActionError,
} from '../domain/workspace.ts';
import { ConvexClientService } from './convex-client-service.ts';

type WorkspaceOperations = {
  readonly listMine: (
    cursor?: Option.Option<string>,
    numItems?: number,
  ) => Effect.Effect<WorkspaceListPage, WorkspaceActionError>;
  readonly getMine: (
    workspaceId: string,
  ) => Effect.Effect<Option.Option<WorkspaceSummary>, WorkspaceActionError>;
  readonly create: (input: {
    readonly name: string;
    readonly role: BootstrapWorkspaceRole;
  }) => Effect.Effect<string, WorkspaceActionError>;
};

const DEFAULT_PAGE_SIZE = 50;

export class WorkspaceService extends Context.Service<
  WorkspaceService,
  WorkspaceOperations
>()('fenforce-web/WorkspaceService') {
  static readonly layerLive: Layer.Layer<
    WorkspaceService,
    never,
    ConvexClientService
  > = Layer.effect(
    WorkspaceService,
    Effect.gen(function* buildWorkspaceService() {
      const client = yield* ConvexClientService;

      return {
        listMine: (cursor = Option.none(), numItems = DEFAULT_PAGE_SIZE) =>
          client
            .query('workspaces:listMine', {
              paginationOpts: {
                numItems,
                cursor: Option.getOrNull(cursor),
              },
            })
            .pipe(
              Effect.mapError(
                (failure) =>
                  new WorkspaceActionError({ reason: failure.message }),
              ),
              Effect.flatMap((raw) =>
                Effect.fromOption(decodeWorkspaceListPage(raw)).pipe(
                  Effect.mapError(
                    () =>
                      new WorkspaceActionError({
                        reason: 'INVALID_WORKSPACE_PAGE',
                      }),
                  ),
                ),
              ),
            ),
        getMine: (workspaceId) =>
          client.query('workspaces:getMine', { workspaceId }).pipe(
            Effect.mapError(
              (failure) =>
                new WorkspaceActionError({ reason: failure.message }),
            ),
            Effect.map((raw) => decodeWorkspaceSummary(raw)),
          ),
        create: ({ name, role }) =>
          Effect.gen(function* runCreateWorkspace() {
            const validName = validateWorkspaceName(name);

            if (Option.isNone(validName)) {
              return yield* new WorkspaceActionError({
                reason: 'INVALID_WORKSPACE_NAME',
              });
            }

            const result = yield* client
              .mutation('workspaces:create', {
                name: validName.value,
                role,
              })
              .pipe(
                Effect.mapError(
                  (failure) =>
                    new WorkspaceActionError({ reason: failure.message }),
                ),
              );

            if (!isString(result)) {
              return yield* new WorkspaceActionError({
                reason: 'INVALID_WORKSPACE_ID',
              });
            }

            return result;
          }),
      };
    }),
  );
}
