import { describe, expect, itEffect } from '#testing/effect-test';
import { Effect, Fiber, Stream } from 'effect';
import type { ConvexMemoryController } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

describe('ConvexClientService', () => {
  itEffect(
    'dispatches queries, mutations, actions, and tracks cache clears',
    () =>
      Effect.gen(function* verifyDispatch() {
        const memory = ConvexClientService.makeMemory({
          query: (name) => Effect.succeed({ ok: name }),
          mutation: (name, args) => Effect.succeed({ mutated: name, args }),
          action: (name) => Effect.succeed({ ran: name }),
        });

        const program = Effect.gen(function* runOps() {
          const client = yield* ConvexClientService;

          const qResult = yield* client.query('employeeIdentity:session', {});

          const mResult = yield* client.mutation('workspaces:create', {
            name: 'Acme',
          });

          const aResult = yield* client.action('auth:signOut', {});

          yield* client.clearCache;

          expect(qResult).toEqual({ ok: 'employeeIdentity:session' });
          expect(mResult).toEqual({
            mutated: 'workspaces:create',
            args: { name: 'Acme' },
          });
          expect(aResult).toEqual({ ran: 'auth:signOut' });
          expect(memory.clearCacheCount()).toBe(1);
        }).pipe(Effect.provide(memory.layer));

        yield* program;
      }),
  );

  itEffect('streams WebSocket connection transitions', () =>
    Effect.gen(function* verifyConnectionStream() {
      const memory: ConvexMemoryController = ConvexClientService.makeMemory({});

      const program = Effect.gen(function* runStream() {
        const client = yield* ConvexClientService;

        expect(yield* client.isConnected).toBe(true);

        const fiber = yield* client.connectionChanges.pipe(
          Stream.take(2),
          Stream.runCollect,
          Effect.forkChild,
        );

        yield* Effect.yieldNow;
        yield* memory.setConnected(false);
        yield* memory.setConnected(true);

        const collected = yield* Fiber.join(fiber);

        expect(collected).toEqual([false, true]);
      }).pipe(Effect.provide(memory.layer));

      yield* program;
    }),
  );
});
