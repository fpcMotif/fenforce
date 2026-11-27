import { Command, UiSchema } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';
import type { SignInError } from '../domain/auth.ts';
import { PasswordFlowSchema, SignInFailureSchema } from '../domain/auth.ts';
import { AuthSessionService } from '../services/auth-session-service.ts';

export const SignInOutcome = UiSchema.TaggedEnum({
  SucceededSignIn: {},
  FailedSignIn: { code: SignInFailureSchema },
});

type SignInOutcomeValue = typeof SignInOutcome.Type;

const toSignInOutcome = (
  eff: Effect.Effect<void, SignInError>,
): Effect.Effect<SignInOutcomeValue> =>
  eff.pipe(
    Effect.match({
      onSuccess: () => SignInOutcome.SucceededSignIn(),
      onFailure: (failure) =>
        SignInOutcome.FailedSignIn({ code: failure.code }),
    }),
  );

export class SignInOidcCommand extends Command.Service<SignInOidcCommand>()(
  'fenforce-web/SignInOidc',
  {
    args: { redirectTo: Schema.String },
    success: SignInOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildOidcLayer() {
      const auth = yield* AuthSessionService;

      return ({ redirectTo }) =>
        toSignInOutcome(auth.signInEmployeeOidc(redirectTo));
    }),
  );
}

export class SignInPasswordCommand extends Command.Service<SignInPasswordCommand>()(
  'fenforce-web/SignInPassword',
  {
    args: {
      flow: PasswordFlowSchema,
      email: Schema.String,
      password: Schema.Redacted(Schema.String),
      inviteCode: Schema.String,
    },
    success: SignInOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildPasswordLayer() {
      const auth = yield* AuthSessionService;

      return (credentials) =>
        toSignInOutcome(auth.signInPreviewPassword(credentials));
    }),
  );
}

export const AuthCommandsLayer = Layer.mergeAll(
  SignInOidcCommand.layer,
  SignInPasswordCommand.layer,
);
