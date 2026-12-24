import { describe, expect, itEffect } from '#testing/effect-test';
import { isString } from '@sniptt/guards';
import { Effect, Fiber, Layer, Stream } from 'effect';
import type { ConvexArgs } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';
import { AccountActivityService } from './account-activity-service.ts';

type MutableActivity = Record<string, string | number | null>;

const handleActivityMutation = (
  name: string,
  args: ConvexArgs,
  activities: MutableActivity[],
) => {
  if (name === 'accountActivities:createNote') {
    const body = isString(args.body) ? args.body : '';

    activities.unshift({
      _id: 'act-2',
      _creationTime: 200,
      workspaceId: 'ws-1',
      companyId: 'comp-1',
      kind: 'note',
      title: null,
      dueDate: null,
      status: null,
      body,
      createdBy: 'member-1',
      createdByName: 'Olivia Owner',
      createdAt: 200,
      updatedAt: 200,
    });

    return Effect.succeed('act-2');
  }

  if (name === 'accountActivities:toggleTaskStatus') {
    const status = isString(args.status) ? args.status : 'done';

    return Effect.succeed({ status });
  }

  return Effect.succeed('act-new');
};

describe('AccountActivityService', () => {
  itEffect(
    'streams activity feed updates, validates tasks/notes locally, and toggles task status',
    () =>
      Effect.gen(function* testActivities() {
        const mutations: { name: string; args: ConvexArgs }[] = [];

        const activities: Record<string, string | number | null>[] = [
          {
            _id: 'act-1',
            _creationTime: 100,
            workspaceId: 'ws-1',
            companyId: 'comp-1',
            kind: 'task',
            title: 'Call back',
            dueDate: '2026-12-01',
            status: 'open',
            body: null,
            createdBy: 'member-1',
            createdByName: 'Olivia Owner',
            createdAt: 100,
            updatedAt: 100,
          },
        ];

        const memory = ConvexClientService.makeMemory({
          query: () =>
            Effect.succeed({
              page: activities,
              isDone: true,
              continueCursor: 'done',
            }),
          mutation: (name, args) => {
            mutations.push({ name, args });

            return handleActivityMutation(name, args, activities);
          },
        });

        const layer = AccountActivityService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runActivityChecks() {
          const service = yield* AccountActivityService;

          const invalidTitle = yield* Effect.flip(
            service.createTask({
              workspaceId: 'ws-1',
              companyId: 'comp-1',
              title: '   ',
            }),
          );

          const invalidDate = yield* Effect.flip(
            service.createTask({
              workspaceId: 'ws-1',
              companyId: 'comp-1',
              title: 'Follow up',
              dueDate: '2026-02-31',
            }),
          );

          const invalidNote = yield* Effect.flip(
            service.createNote({
              workspaceId: 'ws-1',
              companyId: 'comp-1',
              body: '   ',
            }),
          );

          expect(invalidTitle.code).toBe('INVALID_TASK_TITLE');
          expect(invalidDate.code).toBe('INVALID_DUE_DATE');
          expect(invalidNote.code).toBe('INVALID_NOTE_BODY');
          expect(mutations).toHaveLength(0);

          const streamFiber = yield* service
            .watchList({ workspaceId: 'ws-1', companyId: 'comp-1' })
            .pipe(Stream.take(2), Stream.runCollect, Effect.forkChild);

          yield* Effect.yieldNow;

          const noteId = yield* service.createNote({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
            body: '  Left message  ',
          });

          expect(noteId).toBe('act-2');

          const nextStatus = yield* service.toggleTaskStatus({
            workspaceId: 'ws-1',
            activityId: 'act-1',
            status: 'done',
          });

          expect(nextStatus).toBe('done');

          const snapshots = yield* Fiber.join(streamFiber);
          const [, second] = snapshots;

          expect(snapshots).toHaveLength(2);
          expect(second?._tag).toBe('Loaded');

          if (second?._tag === 'Loaded') {
            expect(second.page.items).toHaveLength(2);
            expect(second.page.items[0]?.body).toBe('Left message');
          }
        }).pipe(Effect.provide(layer));
      }),
  );
});
