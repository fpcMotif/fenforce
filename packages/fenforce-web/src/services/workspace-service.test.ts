import { describe, expect, itEffect } from '#testing/effect-test';
import { Effect, Layer, Option } from 'effect';
import type { ConvexArgs } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';
import { WorkspaceService } from './workspace-service.ts';

describe('WorkspaceService', () => {
  itEffect(
    'lists workspaces, gets a workspace, and creates workspaces with selected roles',
    () =>
      Effect.gen(function* testWorkspaceOps() {
        const createdCalls: ConvexArgs[] = [];

        const memory = ConvexClientService.makeMemory({
          query: (name, args) => {
            if (name === 'workspaces:listMine') {
              return Effect.succeed({
                page: [
                  {
                    workspaceId: 'ws-1',
                    name: 'Northwind',
                    role: 'manager',
                  },
                ],
                isDone: true,
                continueCursor: '',
              });
            }

            if (name === 'workspaces:getMine' && args.workspaceId === 'ws-1') {
              return Effect.succeed({
                workspaceId: 'ws-1',
                name: 'Northwind',
                role: 'manager',
              });
            }

            return Effect.succeed(null);
          },
          mutation: (_name, args) => {
            createdCalls.push(args);

            return Effect.succeed('ws-new');
          },
        });

        const layer = WorkspaceService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runOps() {
          const workspaces = yield* WorkspaceService;
          const listed = yield* workspaces.listMine();
          const found = yield* workspaces.getMine('ws-1');
          const missing = yield* workspaces.getMine('ws-missing');

          const createdId = yield* workspaces.create({
            name: '  New Team  ',
            role: 'seller',
          });

          expect(listed.items).toHaveLength(1);
          expect(found).toEqual(
            Option.some({
              workspaceId: 'ws-1',
              name: 'Northwind',
              role: 'manager',
            }),
          );
          expect(missing).toEqual(Option.none());
          expect(createdId).toBe('ws-new');
          expect(createdCalls[0]).toEqual({
            name: 'New Team',
            role: 'seller',
          });
        }).pipe(Effect.provide(layer));
      }),
  );
});
