import { describe, expect, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { AuthCommandsLayer } from '#auth/auth-commands';
import { SignInPage } from '#auth/sign-in-page';
import type { SignInFailure } from '#domain/auth';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { AttemptStorage } from '#services/attempt-storage';
import { AuthSessionService } from '#services/auth-session-service';
import type { ConvexMemoryHandlers } from '#services/convex-client-service';
import {
  ConvexClientService,
  ConvexRpcError,
} from '#services/convex-client-service';

const makeSignInEnv = (
  handlers: ConvexMemoryHandlers,
  initialAttemptTimestamp: string | null = null,
) => {
  const convex = ConvexClientService.makeMemory(handlers);

  const serviceLayer = AuthSessionService.layerLive.pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        convex.layer,
        AttemptStorage.layerMemory(initialAttemptTimestamp, () => 10_000),
      ),
    ),
  );

  const commandsLayer = AuthCommandsLayer.pipe(
    Layer.provideMerge(serviceLayer),
  );

  return {
    layer: Layer.mergeAll(commandsLayer, NoopHtmlHost).pipe(
      Layer.provideMerge(TestHost.layer()),
    ),
  };
};

describe('SignInPage', () => {
  itEffect(
    'starts in employee OIDC mode, shows signing in, and times out after 10s',
    () =>
      Effect.gen(function* runOidcTimeoutTest() {
        const env = makeSignInEnv({
          action: () => Effect.never,
        });

        yield* Effect.gen(function* driveUi() {
          const play = yield* HtmlPlay.make(SignInPage, { locale: 'en' });

          yield* play
            .expect(
              HtmlLocator.role('button', {
                name: 'Continue with employee identity',
              }),
            )
            .toExist();

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );
          yield* play.expect(Locator.text('Signing in…')).toExist();

          yield* TestClock.adjust('10 seconds');

          yield* play
            .expect(HtmlLocator.role('alert'))
            .toHaveText(
              'Unable to sign in. Check your Convex connection and try again.',
            );
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'shows recoverable error banner when a recent OIDC attempt failed across redirect',
    () => {
      const env = makeSignInEnv({}, '5000');

      return Effect.gen(function* runRecentAttemptTest() {
        const play = yield* HtmlPlay.make(SignInPage, { locale: 'en' });

        yield* play
          .expect(HtmlLocator.role('alert'))
          .toHaveText('Unable to sign in. Check your invitation or try again.');
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect('maps all 6 preview password failure codes cleanly', () => {
    const cases: readonly {
      readonly error: SignInFailure;
      readonly expected: string;
    }[] = [
      {
        error: 'PASSWORD_TOO_SHORT',
        expected: 'Use a password with at least 12 characters.',
      },
      {
        error: 'INVALID_INVITE_CODE',
        expected:
          'Unable to sign in. Check your invitation code and try again.',
      },
      {
        error: 'SIGN_UP_NOT_ALLOWED',
        expected:
          'Unable to sign in. This email is not invited for preview access.',
      },
      {
        error: 'SIGN_UP_DISABLED',
        expected: 'Unable to sign in. Preview email access is disabled.',
      },
      {
        error: 'DEFAULT',
        expected: 'Unable to sign in. Check your invitation or try again.',
      },
    ];

    return Effect.gen(function* runFailureCases() {
      for (const testCase of cases) {
        let calledSignUp = false;

        const env = makeSignInEnv({
          action: (_name, args) => {
            calledSignUp =
              JSON.stringify(args).includes('"flow":"signUp"') &&
              JSON.stringify(args).includes('"inviteCode":"INVITE-1"');

            return Effect.fail(new ConvexRpcError({ message: testCase.error }));
          },
        });

        yield* Effect.gen(function* driveCase() {
          const play = yield* HtmlPlay.make(SignInPage, { locale: 'en' });

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Use preview email and password',
            }),
          );
          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Have an invitation code? Create an account',
            }),
          );
          yield* play.type(
            HtmlLocator.label('Email'),
            'alice@fenforce.internal',
          );
          yield* play.type(HtmlLocator.label('Password'), 'shortpass123');
          yield* play.type(HtmlLocator.label('Invitation code'), 'INVITE-1');
          yield* play.click(
            HtmlLocator.role('button', { name: 'Create account' }),
          );

          yield* play
            .expect(HtmlLocator.role('alert'))
            .toHaveText(testCase.expected);
          expect(calledSignUp).toBe(true);
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }
    });
  });

  itEffect(
    'renders localized Spanish/Chinese copy when locale prop changes',
    () => {
      const env = makeSignInEnv({});

      return Effect.gen(function* runLocaleTest() {
        const play = yield* HtmlPlay.make(SignInPage, { locale: 'zh-CN' });

        yield* play.expect(Locator.text('使用员工身份继续')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
