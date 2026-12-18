import { Context, Effect, Layer } from 'effect';

import type { AuthErrorCode, AuthStatus, SessionInfo } from './types.ts';

const SIGN_IN_TIMEOUT_MS = 10_000;
const SESSION_VERIFICATION_TIMEOUT_MS = 4_000;

type PasswordSignInInput = {
  readonly flow: 'signIn' | 'signUp';
  readonly email: string;
  readonly password: string;
  readonly inviteCode?: string;
};

type AuthFailure = {
  readonly _tag: 'AuthFailure';
  readonly code: AuthErrorCode;
  readonly message: string;
};

type AuthSessionSnapshot = {
  readonly status: AuthStatus;
  readonly session: SessionInfo | null;
  readonly errorCode: AuthErrorCode | null;
};

export type AuthTransport = {
  readonly signInWithOidc: () => Promise<SessionInfo>;
  readonly signInWithPassword: (
    input: PasswordSignInInput,
  ) => Promise<SessionInfo>;
  readonly verifySession: () => Promise<SessionInfo | null>;
  readonly signOut: () => Promise<void>;
};

type AuthSessionShape = {
  readonly getSnapshot: () => AuthSessionSnapshot;
  readonly subscribe: (
    listener: (snapshot: AuthSessionSnapshot) => void,
  ) => () => void;
  readonly signInWithOidc: () => Effect.Effect<SessionInfo, AuthFailure>;
  readonly signInWithPassword: (
    input: PasswordSignInInput,
  ) => Effect.Effect<SessionInfo, AuthFailure>;
  readonly verifySession: () => Effect.Effect<AuthStatus>;
  readonly signOut: () => Effect.Effect<void>;
};

export class AuthSessionService extends Context.Service<
  AuthSessionService,
  AuthSessionShape
>()('fenforce/AuthSessionService') {}

const ERROR_PATTERNS: ReadonlyArray<readonly [RegExp, AuthErrorCode]> = [
  [/timeout|timed out/i, 'timeout'],
  [/invite|invitation/i, 'invalid_invite'],
  [/rate|too many|429/i, 'rate_limited'],
  [/network|fetch|offline|connection/i, 'network_error'],
  [/credential|password|unauthorized|invalid/i, 'invalid_credentials'],
];

export const mapAuthErrorCode = (cause: unknown): AuthErrorCode => {
  const text = cause instanceof Error ? cause.message : String(cause);
  const match = ERROR_PATTERNS.find(([pattern]) => pattern.test(text));
  return match ? match[1] : 'unknown';
};

const toAuthFailure = (cause: unknown): AuthFailure => ({
  _tag: 'AuthFailure',
  code: mapAuthErrorCode(cause),
  message: cause instanceof Error ? cause.message : String(cause),
});

const withDeadline = <TValue>(
  promiseFactory: () => Promise<TValue>,
  timeoutMs: number,
): Promise<TValue> =>
  new Promise<TValue>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('AUTH_TIMEOUT'));
    }, timeoutMs);

    promiseFactory()
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error);
      });
  });

const evaluateSessionStatus = (
  session: SessionInfo | null,
  now: number,
): AuthStatus => {
  if (session === null || session.expiresAt <= now) {
    return 'ended';
  }
  return 'active';
};

const createAuthSessionStore = (
  transport: AuthTransport,
  initialStatus: AuthStatus = 'loading',
  now: () => number = () => Date.now(),
): AuthSessionShape => {
  let snapshot: AuthSessionSnapshot = {
    status: initialStatus,
    session: null,
    errorCode: null,
  };
  const listeners = new Set<(next: AuthSessionSnapshot) => void>();

  const emit = (next: AuthSessionSnapshot): void => {
    snapshot = next;
    for (const listener of listeners) {
      listener(snapshot);
    }
  };

  const runSignIn = (
    execute: () => Promise<SessionInfo>,
  ): Effect.Effect<SessionInfo, AuthFailure> =>
    Effect.tryPromise({
      try: () => withDeadline(execute, SIGN_IN_TIMEOUT_MS),
      catch: toAuthFailure,
    }).pipe(
      Effect.tap((session) =>
        Effect.sync(() => {
          emit({ status: 'active', session, errorCode: null });
        }),
      ),
      Effect.tapError((failure) =>
        Effect.sync(() => {
          emit({
            status: 'unauthenticated',
            session: null,
            errorCode: failure.code,
          });
        }),
      ),
    );

  const verifySession = (): Effect.Effect<AuthStatus> =>
    Effect.tryPromise({
      try: () =>
        withDeadline(
          () => transport.verifySession(),
          SESSION_VERIFICATION_TIMEOUT_MS,
        ),
      catch: toAuthFailure,
    }).pipe(
      Effect.match({
        onSuccess: (session) => {
          const nextStatus = evaluateSessionStatus(session, now());
          emit({
            status: nextStatus,
            session: nextStatus === 'active' ? session : null,
            errorCode: null,
          });
          return nextStatus;
        },
        onFailure: (failure) => {
          emit({
            status: 'unverified',
            session: null,
            errorCode: failure.code,
          });
          return 'unverified' as const;
        },
      }),
    );

  const signOut = (): Effect.Effect<void> =>
    Effect.promise(() => transport.signOut()).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          emit({ status: 'unauthenticated', session: null, errorCode: null });
        }),
      ),
    );

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    signInWithOidc: () => runSignIn(() => transport.signInWithOidc()),
    signInWithPassword: (input) =>
      runSignIn(() => transport.signInWithPassword(input)),
    verifySession,
    signOut,
  };
};

export const makeAuthSessionLayer = (
  transport: AuthTransport,
  initialStatus: AuthStatus = 'loading',
  now?: () => number,
): Layer.Layer<AuthSessionService> =>
  Layer.succeed(
    AuthSessionService,
    createAuthSessionStore(transport, initialStatus, now),
  );
