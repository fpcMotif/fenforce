import { Command, UiSchema } from '@effect/ui';
import { Clock, Effect, Layer, Option, Schema } from 'effect';
import { AuthSessionService } from '../services/auth-session-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';

export const VerifyOutcome = UiSchema.TaggedEnum({
  VerifiedActive: { expiresAt: Schema.Finite },
  VerifiedEnded: {},
  VerifiedFailed: {},
});

type VerifyOutcomeValue = typeof VerifyOutcome.Type;

export const SignOutOutcome = UiSchema.TaggedEnum({
  SignedOut: {},
  SignOutFailed: {},
});

type SignOutOutcomeValue = typeof SignOutOutcome.Type;

export const signOutResultFields = (outcome: SignOutOutcomeValue) =>
  SignOutOutcome.match(outcome, {
    SignedOut: () => ({ signingOut: false, signOutFailed: false }),
    SignOutFailed: () => ({ signingOut: false, signOutFailed: true }),
  });

export class VerifySessionCommand extends Command.Service<VerifySessionCommand>()(
  'fenforce-web/VerifySession',
  {
    args: { workspaceId: Schema.NullOr(Schema.String) },
    success: VerifyOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildVerifyLayer() {
      const auth = yield* AuthSessionService;
      const client = yield* ConvexClientService;

      return ({ workspaceId }): Effect.Effect<VerifyOutcomeValue> =>
        auth.checkSession(workspaceId ?? undefined).pipe(
          Effect.flatMap((maybeSession): Effect.Effect<VerifyOutcomeValue> =>
            Effect.gen(function* evaluateSession() {
              const now = yield* Clock.currentTimeMillis;

              if (
                Option.isSome(maybeSession) &&
                maybeSession.value.expiresAt > now
              ) {
                return VerifyOutcome.VerifiedActive({
                  expiresAt: maybeSession.value.expiresAt,
                });
              }

              yield* client.clearCache;

              return VerifyOutcome.VerifiedEnded();
            }),
          ),
          Effect.catch(() =>
            Effect.gen(function* handleVerifyError() {
              const connected = yield* client.isConnected;

              if (connected) {
                yield* client.clearCache;
              }

              return VerifyOutcome.VerifiedFailed();
            }),
          ),
        );
    }),
  );
}

export class SignOutSessionCommand extends Command.Service<SignOutSessionCommand>()(
  'fenforce-web/SignOutSession',
  {
    success: SignOutOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildSignOutLayer() {
      const auth = yield* AuthSessionService;

      return () =>
        auth.signOut.pipe(
          Effect.match({
            onSuccess: () => SignOutOutcome.SignedOut(),
            onFailure: () => SignOutOutcome.SignOutFailed(),
          }),
        );
    }),
  );
}

export const SessionCommandsLayer = Layer.mergeAll(
  VerifySessionCommand.layer,
  SignOutSessionCommand.layer,
);
