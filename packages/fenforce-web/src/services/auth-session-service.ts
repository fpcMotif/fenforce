// traits-ignore-file tag-each-failure-reason: Wraps external Convex auth RPC failures into typed SignInError codes and AuthSessionError handled as one reason.
import { isNonEmptyString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import {
  Context,
  Effect,
  Layer,
  Option,
  PubSub,
  Redacted,
  Schema,
  Stream,
} from 'effect';
import type {
  AuthSnapshot,
  PasswordFlow,
  SessionRecord,
} from '../domain/auth.ts';
import {
  AuthSessionError,
  AuthState,
  classifySignInFailure,
  decodeSessionRecord,
  SIGN_IN_TIMEOUT_MS,
  SignInError,
} from '../domain/auth.ts';
import type { AttemptStorageOperations } from './attempt-storage.ts';
import { AttemptStorage } from './attempt-storage.ts';
import type { ConvexArgs, ConvexOperations } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

type PreviewPasswordCredentials = {
  readonly flow: PasswordFlow;
  readonly email: string;
  readonly password: Redacted.Redacted;
  readonly inviteCode: string;
};

type AuthSessionOperations = {
  readonly currentState: Effect.Effect<AuthSnapshot>;
  readonly stateChanges: Stream.Stream<AuthSnapshot>;
  readonly signInEmployeeOidc: (
    redirectTo: string,
  ) => Effect.Effect<void, SignInError>;
  readonly signInPreviewPassword: (
    credentials: PreviewPasswordCredentials,
  ) => Effect.Effect<void, SignInError>;
  readonly checkSession: (
    workspaceId?: string,
  ) => Effect.Effect<Option.Option<SessionRecord>, AuthSessionError>;
  readonly signOut: Effect.Effect<void, AuthSessionError>;
};

const SignInResultSchema = Schema.Struct({
  signingIn: Schema.optional(Schema.Boolean),
  redirect: Schema.optional(Schema.String),
  tokens: Schema.optional(
    Schema.Struct({
      token: Schema.String,
    }),
  ),
});

const extractAuthToken = (raw: Value): Option.Option<string> => {
  const decoded = Schema.decodeUnknownOption(SignInResultSchema)(raw);

  if (Option.isNone(decoded) || decoded.value.tokens === undefined) {
    return Option.none();
  }

  return isNonEmptyString(decoded.value.tokens.token)
    ? Option.some(decoded.value.tokens.token)
    : Option.none();
};

const extractRedirectUrl = (raw: Value): Option.Option<string> => {
  const decoded = Schema.decodeUnknownOption(SignInResultSchema)(raw);

  if (Option.isNone(decoded) || decoded.value.redirect === undefined) {
    return Option.none();
  }

  return isNonEmptyString(decoded.value.redirect)
    ? Option.some(decoded.value.redirect)
    : Option.none();
};

const runWithSignInTimeout = <TOutput>(
  effect: Effect.Effect<TOutput, SignInError>,
): Effect.Effect<TOutput, SignInError> =>
  effect.pipe(
    Effect.timeoutOption(SIGN_IN_TIMEOUT_MS),
    Effect.flatMap((maybeResult) =>
      Effect.fromOption(maybeResult).pipe(
        Effect.mapError(() => new SignInError({ code: 'CONNECTION_TIMEOUT' })),
      ),
    ),
  );

const buildPasswordParams = (
  credentials: PreviewPasswordCredentials,
): ConvexArgs => {
  const email = credentials.email.trim();
  const password = Redacted.value(credentials.password);

  if (credentials.flow === 'signUp') {
    return {
      flow: 'signUp',
      email,
      password,
      inviteCode: credentials.inviteCode.trim(),
    };
  }

  return {
    flow: 'signIn',
    email,
    password,
  };
};

const applySuccessfulToken = (
  client: ConvexOperations,
  options: {
    readonly publish: (next: AuthSnapshot) => Effect.Effect<void>;
    readonly raw: Value;
  },
) =>
  Effect.gen(function* persistToken() {
    const token = extractAuthToken(options.raw);

    if (Option.isSome(token)) {
      yield* client.setAuthToken(token);
      yield* options.publish(AuthState.Authenticated({ token: token.value }));
    }
  });

const performEmployeeOidc = (
  client: ConvexOperations,
  options: {
    readonly storage: AttemptStorageOperations;
    readonly publish: (next: AuthSnapshot) => Effect.Effect<void>;
    readonly redirectTo: string;
    readonly onRedirect: (url: string) => void;
  },
): Effect.Effect<void, SignInError> =>
  Effect.gen(function* runEmployeeOidc() {
    const { storage, publish, redirectTo, onRedirect } = options;

    yield* storage.recordAttempt;

    const actionEffect = client
      .action('auth:signIn', {
        provider: 'employee-oidc',
        params: { redirectTo },
      })
      .pipe(
        Effect.mapError(
          (failure) =>
            new SignInError({ code: classifySignInFailure(failure.message) }),
        ),
      );

    const outcome = yield* runWithSignInTimeout(actionEffect).pipe(
      Effect.tapError(() => storage.clearAttempt),
    );

    const token = extractAuthToken(outcome);

    if (Option.isSome(token)) {
      yield* applySuccessfulToken(client, { publish, raw: outcome });
      yield* storage.clearAttempt;

      return;
    }

    const redirectUrl = extractRedirectUrl(outcome);

    if (Option.isSome(redirectUrl)) {
      onRedirect(redirectUrl.value);
    }
  });

const performPreviewPassword = (
  client: ConvexOperations,
  options: {
    readonly publish: (next: AuthSnapshot) => Effect.Effect<void>;
    readonly credentials: PreviewPasswordCredentials;
  },
): Effect.Effect<void, SignInError> =>
  Effect.gen(function* runPreviewPassword() {
    const actionEffect = client
      .action('auth:signIn', {
        provider: 'preview-password',
        params: buildPasswordParams(options.credentials),
      })
      .pipe(
        Effect.mapError(
          (failure) =>
            new SignInError({ code: classifySignInFailure(failure.message) }),
        ),
      );

    const outcome = yield* runWithSignInTimeout(actionEffect);

    yield* applySuccessfulToken(client, {
      publish: options.publish,
      raw: outcome,
    });
  });

const navigateBrowserRedirect = (url: string): void => {
  if (globalThis.location?.assign !== undefined) {
    globalThis.location.assign(url);
  }
};

export class AuthSessionService extends Context.Service<
  AuthSessionService,
  AuthSessionOperations
>()('fenforce-web/AuthSessionService') {
  static readonly makeLayer = (
    initialState: AuthSnapshot = AuthState.Unauthenticated(),
    onRedirect: (url: string) => void = navigateBrowserRedirect,
  ): Layer.Layer<
    AuthSessionService,
    never,
    ConvexClientService | AttemptStorage
  > =>
    Layer.effect(
      AuthSessionService,
      Effect.gen(function* buildAuthSessionService() {
        const client = yield* ConvexClientService;
        const storage = yield* AttemptStorage;
        const pubsub = yield* PubSub.unbounded<AuthSnapshot>();

        let state = initialState;

        const publish = (next: AuthSnapshot): Effect.Effect<void> =>
          Effect.gen(function* updateAndPublish() {
            state = next;
            yield* PubSub.publish(pubsub, next);
          });

        return {
          currentState: Effect.sync(() => state),
          stateChanges: Stream.fromPubSub(pubsub),
          signInEmployeeOidc: (redirectTo) =>
            performEmployeeOidc(client, {
              storage,
              publish,
              redirectTo,
              onRedirect,
            }),
          signInPreviewPassword: (credentials) =>
            performPreviewPassword(client, { publish, credentials }),
          checkSession: (workspaceId) =>
            client
              .query(
                'employeeIdentity:session',
                workspaceId === undefined ? {} : { workspaceId },
              )
              .pipe(
                Effect.map((raw) => decodeSessionRecord(raw)),
                Effect.mapError(
                  (failure) =>
                    new AuthSessionError({
                      operation: 'sessionCheck',
                      reason: failure.message,
                    }),
                ),
              ),
          signOut: Effect.gen(function* runSignOut() {
            yield* client.clearCache;
            yield* client.setAuthToken(Option.none());
            yield* client.action('auth:signOut', {}).pipe(
              Effect.mapError(
                (failure) =>
                  new AuthSessionError({
                    operation: 'signOut',
                    reason: failure.message,
                  }),
              ),
            );
            yield* publish(AuthState.Unauthenticated());
          }),
        };
      }),
    );

  static readonly layerLive: Layer.Layer<
    AuthSessionService,
    never,
    ConvexClientService | AttemptStorage
  > = AuthSessionService.makeLayer();
}
