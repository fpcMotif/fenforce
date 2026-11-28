import { describe, expect, itEffect } from '#testing/effect-test';
import { Effect, Layer, Stream } from 'effect';
import { ConvexClientService } from './convex-client-service.ts';
import { ContactActivityService } from './contact-activity-service.ts';

describe('ContactActivityService', () => {
  itEffect(
    'streams activity feed updates, validates inputs locally, and toggles tasks',
    () => {
      const items = [
        {
          _id: 'cact-1',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          kind: 'task',
          title: 'Initial call',
          dueDate: '2026-12-01',
          status: 'open',
          body: null,
          createdBy: 'member-1',
          createdByName: 'Seller A',
          createdAt: 100,
          updatedAt: 100,
        },
      ];

      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: items,
            isDone: true,
            continueCursor: 'done',
          }),
        mutation: (name) => {
          if (name === 'contactActivities:toggleTaskStatus') {
            return Effect.succeed({ status: 'done' });
          }

          return Effect.succeed('cact-2');
        },
      });

      const layer = ContactActivityService.layerLive.pipe(
        Layer.provide(convex.layer),
      );

      return Effect.gen(function* runContactActivityServiceTests() {
        const service = yield* ContactActivityService;

        const firstUpdate = yield* service
          .watchList({ workspaceId: 'ws-1', contactId: 'contact-1' })
          .pipe(Stream.take(1), Stream.runCollect);

        expect(firstUpdate[0]?._tag).toBe('Loaded');

        const invalidDate = yield* service
          .createTask({
            workspaceId: 'ws-1',
            contactId: 'contact-1',
            title: 'Call back',
            dueDate: '2026-02-31',
          })
          .pipe(Effect.flip);

        expect(invalidDate.code).toBe('INVALID_DUE_DATE');

        const taskId = yield* service.createTask({
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          title: '  Follow up  ',
          dueDate: '2026-12-02',
        });

        expect(taskId).toBe('cact-2');

        const toggled = yield* service.toggleTaskStatus({
          workspaceId: 'ws-1',
          activityId: 'cact-1',
          status: 'done',
        });

        expect(toggled).toBe('done');

        const noteId = yield* service.createNote({
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          body: '  Spoke briefly  ',
        });

        expect(noteId).toBe('cact-2');
      }).pipe(Effect.provide(layer));
    },
  );
});
