// traits-ignore-file prefer-union-variant-guards: Test assertions inspect _tag on AuthState snapshots directly.
import { describe, expect, itEffect } from '#testing/effect-test';
import type { Value } from 'convex/values';
import { Effect, Exit, Fiber, Layer, Option, Redacted } from 'effect';
import { TestClock } from 'effect/testing';
import { AttemptStorage } from './attempt-storage.ts';
import { AuthSessionService } from './auth-session-service.ts';
import type { ConvexArgs } from './convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from './convex-client-service.ts';

type ActionHandler = (
  name: string,
  args: ConvexArgs,
) => Effect.Effect<Value, ConvexRpcError>;

type QueryHandler = (
  name: string,
  args: ConvexArgs,
) => Effect.Effect<Value, ConvexRpcError>;

const buildAuthLayer = (
  actionHandler: ActionHandler,
  queryHandler?: QueryHandler,
) => {
  const memory = ConvexClientService.makeMemory(
    queryHandler === undefined
      ? { action: actionHandler }
      : { action: actionHandler, query: queryHandler },
  );

  const layer = AuthSessionService.layerLive.pipe(
    Layer.provideMerge(memory.layer),
    Layer.provideMerge(AttemptStorage.layerMemory()),
  );

  return { memory, layer };
};

describe('AuthSessionService', () => {
  itEffect('times out hung employee OIDC sign-in after 10 seconds', () =>
    Effect.gen(function* testOidcTimeout() {
      const { layer } = buildAuthLayer(() => Effect.never);

      const exit = yield* Effect.gen(function* runOidcTimeout() {
        const auth = yield* AuthSessionService;

        const fiber = yield* auth
          .signInEmployeeOidc('/objects/companies')
          .pipe(Effect.exit, Effect.forkChild);

        yield* TestClock.adjust('10 seconds');

        return yield* Fiber.join(fiber);
      }).pipe(Effect.provide(layer));

      expect(Exit.isFailure(exit)).toBe(true);
    }),
  );

  itEffect(
    'maps all six failure states and trims preview password inputs',
    () =>
      Effect.gen(function* testPreviewPasswordErrors() {
        const calls: ConvexArgs[] = [];

        const codes = [
          'PASSWORD_TOO_SHORT',
          'INVALID_INVITE_CODE',
          'SIGN_UP_NOT_ALLOWED',
          'SIGN_UP_DISABLED',
          'Something unexpected',
        ] as const;

        let index = 0;

        const { layer } = buildAuthLayer((_name, args) => {
          calls.push(args);

          const msg = codes[index] ?? 'DEFAULT';

          index += 1;

          return Effect.fail(new ConvexRpcError({ message: msg }));
        });

        const observedCodes = yield* Effect.gen(function* runFailures() {
          const auth = yield* AuthSessionService;
          const out: string[] = [];

          for (const _item of codes) {
            const code = yield* auth
              .signInPreviewPassword({
                flow: 'signUp',
                email: '  founder@example.com  ',
                password: Redacted.make('secret-pass-123'),
                inviteCode: '  invite-code-32  ',
              })
              .pipe(
                Effect.flip,
                Effect.map((failure) => failure.code),
              );

            out.push(code);
          }

          return out;
        }).pipe(Effect.provide(layer));

        expect(observedCodes).toEqual([
          'PASSWORD_TOO_SHORT',
          'INVALID_INVITE_CODE',
          'SIGN_UP_NOT_ALLOWED',
          'SIGN_UP_DISABLED',
          'DEFAULT',
        ]);
        expect(calls[0]).toEqual({
          provider: 'preview-password',
          params: {
            flow: 'signUp',
            email: 'founder@example.com',
            password: 'secret-pass-123',
            inviteCode: 'invite-code-32',
          },
        });
      }),
  );

  itEffect(
    'times out hung preview password sign-in after 10 seconds with CONNECTION_TIMEOUT',
    () =>
      Effect.gen(function* testPasswordTimeout() {
        const { layer } = buildAuthLayer(() => Effect.never);

        const code = yield* Effect.gen(function* runTimeout() {
          const auth = yield* AuthSessionService;

          const fiber = yield* auth
            .signInPreviewPassword({
              flow: 'signIn',
              email: 'founder@example.com',
              password: Redacted.make('secret-pass-123'),
              inviteCode: '',
            })
            .pipe(
              Effect.flip,
              Effect.map((failure) => failure.code),
              Effect.forkChild,
            );

          yield* TestClock.adjust('10 seconds');

          return yield* Fiber.join(fiber);
        }).pipe(Effect.provide(layer));

        expect(code).toBe('CONNECTION_TIMEOUT');
      }),
  );

  itEffect('checks sessions and clears Convex cache on sign-out', () =>
    Effect.gen(function* testSessionAndSignOut() {
      const { memory, layer } = buildAuthLayer(
        () => Effect.succeed({ tokens: { token: 'jwt-abc' }, signingIn: true }),
        () =>
          Effect.succeed({
            userId: 'user-1',
            expiresAt: 1_900_000_000_000,
          }),
      );

      yield* Effect.gen(function* runSessionFlow() {
        const auth = yield* AuthSessionService;

        yield* auth.signInPreviewPassword({
          flow: 'signIn',
          email: 'founder@example.com',
          password: Redacted.make('secret-pass-123'),
          inviteCode: '',
        });

        const stateAfterSignIn = yield* auth.currentState;
        const session = yield* auth.checkSession();

        expect(stateAfterSignIn._tag).toBe('Authenticated');
        expect(session).toEqual(
          Option.some({ userId: 'user-1', expiresAt: 1_900_000_000_000 }),
        );

        yield* auth.signOut;

        expect(memory.clearCacheCount()).toBe(1);
        expect((yield* auth.currentState)._tag).toBe('Unauthenticated');
      }).pipe(Effect.provide(layer));
    }),
  );

  itEffect(
    'preserves AttemptStorage and invokes redirect callback when employee OIDC returns redirect URL',
    () =>
      Effect.gen(function* testOidcRedirect() {
        const redirects: string[] = [];

        const convex = ConvexClientService.makeMemory({
          action: () =>
            Effect.succeed({ redirect: 'https://sso.example.com/authorize' }),
        });

        const storageLayer = AttemptStorage.layerMemory();

        const layer = Layer.mergeAll(
          AuthSessionService.makeLayer(undefined, (url) => {
            redirects.push(url);
          }).pipe(
            Layer.provideMerge(convex.layer),
            Layer.provideMerge(storageLayer),
          ),
          storageLayer,
        );

        yield* Effect.gen(function* runOidcRedirect() {
          const auth = yield* AuthSessionService;
          const storage = yield* AttemptStorage;

          yield* auth.signInEmployeeOidc('/objects/companies');

          expect(redirects).toEqual(['https://sso.example.com/authorize']);
          expect((yield* auth.currentState)._tag).toBe('Unauthenticated');
          expect(yield* storage.consumeRecentAttempt).toBe(true);
        }).pipe(Effect.provide(layer));
      }),
  );
});
