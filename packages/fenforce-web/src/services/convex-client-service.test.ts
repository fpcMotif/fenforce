import { describe, expect, itEffect } from '#testing/effect-test';
import { it } from 'bun:test';
import { ConvexError } from 'convex/values';
import { Effect, Fiber, Stream } from 'effect';
import type { ConvexMemoryController } from './convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
  toRpcError,
} from './convex-client-service.ts';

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

        const program = Effect.gen(function* runOperations() {
          const client = yield* ConvexClientService;

          const queryResult = yield* client.query(
            'employeeIdentity:session',
            {},
          );

          const mutationResult = yield* client.mutation('workspaces:create', {
            name: 'Acme',
          });

          const actionResult = yield* client.action('auth:signOut', {});

          yield* client.clearCache;

          expect(queryResult).toEqual({ ok: 'employeeIdentity:session' });
          expect(mutationResult).toEqual({
            mutated: 'workspaces:create',
            args: { name: 'Acme' },
          });
          expect(actionResult).toEqual({ ran: 'auth:signOut' });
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

  itEffect(
    'preserves ConvexError string codes through memory and RPC error conversion',
    () =>
      Effect.gen(function* verifyErrorCodes() {
        const memory = ConvexClientService.makeMemory({
          query: (name) =>
            name === 'forbidden'
              ? Effect.fail(new ConvexError('FORBIDDEN'))
              : Effect.fail(new ConvexRpcError({ message: 'network down' })),
        });

        yield* Effect.gen(function* runFailures() {
          const client = yield* ConvexClientService;

          const forbiddenError = yield* Effect.flip(
            client.query('forbidden', {}),
          );

          const plainError = yield* Effect.flip(client.query('plain', {}));

          expect(forbiddenError.code).toBe('FORBIDDEN');
          expect(forbiddenError.message).toBe('FORBIDDEN');
          expect(plainError.code).toBeUndefined();
          expect(plainError.message).toBe('network down');
        }).pipe(Effect.provide(memory.layer));
      }),
  );

  itEffect(
    'streams live watchQuery updates across mutations and external invalidations',
    () =>
      Effect.gen(function* verifyWatchQuery() {
        let revision = 1;

        const memory: ConvexMemoryController = ConvexClientService.makeMemory({
          query: () => Effect.succeed({ revision }),
          mutation: () => {
            revision += 1;

            return Effect.succeed({ revision });
          },
        });

        yield* Effect.gen(function* runWatch() {
          const client = yield* ConvexClientService;

          const fiber = yield* client
            .watchQuery('workspaceCompanies:get', { companyId: 'comp-1' })
            .pipe(Stream.take(3), Stream.runCollect, Effect.forkChild);

          yield* Effect.yieldNow;
          yield* client.mutation('workspaceCompanies:update', {});
          yield* Effect.yieldNow;
          revision = 3;
          yield* memory.notifyQueries();

          const updates = yield* Fiber.join(fiber);

          expect(updates).toEqual([
            { revision: 1 },
            { revision: 2 },
            { revision: 3 },
          ]);
        }).pipe(Effect.provide(memory.layer));
      }),
  );

  it('leaves plain Error codes undefined in toRpcError', () => {
    const rpcFromPlain = toRpcError(new Error('network down'));
    const rpcFromConvex = toRpcError(new ConvexError('INVALID_VIEW_NAME'));

    expect(rpcFromPlain.code).toBeUndefined();
    expect(rpcFromPlain.message).toBe('network down');
    expect(rpcFromConvex.code).toBe('INVALID_VIEW_NAME');
    expect(rpcFromConvex.message).toBe('INVALID_VIEW_NAME');
  });
});
