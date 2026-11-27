import { describe, expect, itEffect } from '#testing/effect-test';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Clock, Effect, Layer, Option, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { ClearCacheCommandLayer } from '#auth/cache-command';
import { SessionCommandsLayer } from '#auth/session-commands';
import { SessionGate } from '#auth/session-gate';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { AttemptStorage } from '#services/attempt-storage';
import { AuthSessionService } from '#services/auth-session-service';
import type { ConvexMemoryHandlers } from '#services/convex-client-service';
import {
  ConvexClientService,
  ConvexRpcError,
} from '#services/convex-client-service';

const ProtectedContent = Html.component({
  name: 'ProtectedContent',
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr('data-testid', 'protected-view').children('Protected workspace'),
});

const GateHost = Html.component({
  name: 'GateHost',
  props: Schema.Struct({ showSignOut: Schema.Boolean }),
  model: Schema.Struct({ showSignOut: Schema.Boolean }),
  message: Schema.Never,
}).make({
  init: ($) => ({ showSignOut: $.props.showSignOut }),
  update: ($) => $.model,
  view: (h, model) =>
    SessionGate(h, {
      props: {
        locale: 'en',
        workspaceId: null,
        showSignOut: model.showSignOut,
      },
      slots: {
        content: ProtectedContent(h, {}),
      },
    }),
});

const makeGateEnv = (handlers: ConvexMemoryHandlers) => {
  const convex = ConvexClientService.makeMemory(handlers);

  const authLayer = AuthSessionService.layerLive.pipe(
    Layer.provideMerge(
      Layer.mergeAll(convex.layer, AttemptStorage.layerMemory()),
    ),
  );

  const cmdLayers = Layer.mergeAll(
    SessionCommandsLayer,
    ClearCacheCommandLayer,
  ).pipe(Layer.provideMerge(authLayer));

  return {
    convex,
    layer: Layer.mergeAll(cmdLayers, NoopHtmlHost).pipe(
      Layer.provideMerge(TestHost.layer()),
    ),
  };
};

describe('SessionGate', () => {
  itEffect(
    'starts in checking, transitions to unverified after 4s timeout, and clears cache',
    () =>
      Effect.gen(function* runUnverifiedTimeoutTest() {
        const env = makeGateEnv({
          query: () => Effect.never,
          initiallyConnected: true,
        });

        yield* Effect.gen(function* driveGate() {
          const play = yield* HtmlPlay.make(GateHost, { showSignOut: false });

          yield* play.expect(Locator.text('Checking your session…')).toExist();
          yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();

          yield* TestClock.adjust('4 seconds');

          yield* play.expect(Locator.text('Unable to load Fenforce')).toExist();
          yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();
          expect(env.convex.clearCacheCount()).toBeGreaterThanOrEqual(1);
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'transitions to ended and clears cache when session returns null',
    () => {
      const env = makeGateEnv({
        query: () => Effect.succeed(null),
        initiallyConnected: true,
      });

      return Effect.gen(function* runEndedTest() {
        const play = yield* HtmlPlay.make(GateHost, { showSignOut: false });

        yield* play.expect(Locator.text('Your session has ended')).toExist();
        yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();
        expect(env.convex.clearCacheCount()).toBeGreaterThanOrEqual(1);
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'preserves active content during WebSocket outage > 4s, re-verifies on reconnect, and expires on expiresAt',
    () =>
      Effect.gen(function* runOutageTest() {
        let queryCount = 0;

        const env = makeGateEnv({
          query: () =>
            Effect.gen(function* answerSession() {
              queryCount += 1;
              const now = yield* Clock.currentTimeMillis;

              return {
                userId: 'emp-1',
                expiresAt: now + 15_000,
              };
            }),
          initiallyConnected: true,
        });

        yield* Effect.gen(function* driveOutage() {
          const play = yield* HtmlPlay.make(GateHost, { showSignOut: false });

          yield* play.expect(Locator.text('Protected workspace')).toExist();
          const queriesBeforeOutage = queryCount;
          expect(queriesBeforeOutage).toBeGreaterThanOrEqual(1);

          yield* env.convex.setConnected(false);
          yield* TestHost.settle;
          yield* play
            .expect(Locator.text('Connection lost. Reconnecting to Fenforce…'))
            .toExist();

          yield* TestClock.adjust('6 seconds');
          yield* play.expect(Locator.text('Protected workspace')).toExist();
          expect(queryCount).toBe(queriesBeforeOutage);
          expect(env.convex.clearCacheCount()).toBe(0);

          yield* env.convex.setConnected(true);
          yield* TestHost.settle;
          expect(queryCount).toBeGreaterThan(queriesBeforeOutage);

          yield* env.convex.setConnected(false);
          yield* TestClock.adjust('16 seconds');
          yield* play.expect(Locator.text('Your session has ended')).toExist();
          expect(env.convex.clearCacheCount()).toBeGreaterThanOrEqual(1);
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'hides protected content immediately on sign-out and renders recoverable sign-out error',
    () =>
      Effect.gen(function* runSignOutFailureTest() {
        const env = makeGateEnv({
          query: () =>
            Effect.succeed({ userId: 'emp-1', expiresAt: 1_000_000 }),
          action: () =>
            Effect.fail(new ConvexRpcError({ message: 'network down' })),
          initiallyConnected: true,
        });

        yield* Effect.gen(function* driveSignOut() {
          const play = yield* HtmlPlay.make(GateHost, { showSignOut: true });

          yield* play.expect(Locator.text('Protected workspace')).toExist();
          yield* play.click(HtmlLocator.role('button', { name: 'Sign out' }));

          yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();
          yield* play
            .expect(Locator.text('Unable to complete sign-out'))
            .toExist();
          yield* play
            .expect(
              HtmlLocator.role('button', { name: 'Try signing out again' }),
            )
            .toExist();
          expect(Option.isNone(env.convex.lastAuthToken())).toBe(true);
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'arms 4s deadline while active and ignores late VerifiedActive responses after closing',
    () =>
      Effect.gen(function* runActiveDeadlineTest() {
        let shouldHang = false;

        const env = makeGateEnv({
          query: () =>
            shouldHang
              ? Effect.never
              : Effect.gen(function* okSession() {
                  const now = yield* Clock.currentTimeMillis;

                  return { userId: 'emp-1', expiresAt: now + 60_000 };
                }),
          initiallyConnected: true,
        });

        yield* Effect.gen(function* driveActiveDeadline() {
          const play = yield* HtmlPlay.make(GateHost, { showSignOut: false });

          yield* play.expect(Locator.text('Protected workspace')).toExist();

          shouldHang = true;
          yield* TestClock.adjust('4 seconds');

          yield* play.expect(Locator.text('Unable to load Fenforce')).toExist();
          yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();
          expect(env.convex.clearCacheCount()).toBeGreaterThanOrEqual(1);

          shouldHang = false;
          yield* TestClock.adjust('2 seconds');
          yield* play.expect(Locator.text('Unable to load Fenforce')).toExist();
          yield* play.expect(Locator.text('Protected workspace')).toBeAbsent();
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );
});
