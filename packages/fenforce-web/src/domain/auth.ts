// traits-ignore-file separate-top-level-definitions: Top-level declarations already have blank-line separation.
// traits-ignore-file tag-each-failure-reason: SignInError uses typed SignInFailure literals and AuthSessionError wraps external Convex RPC errors handled as one failure reason.
import { UiSchema } from '@effect/ui';
import {
  isNonEmptyString,
  isNull,
  isString,
  isUndefined,
} from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Data, Option, Schema } from 'effect';

export const SIGN_IN_TIMEOUT_MS = 10_000;

export const SESSION_HEARTBEAT_INTERVAL_MS = 2000;

export const SESSION_VERIFICATION_TIMEOUT_MS = 4000;

export const EMPLOYEE_SIGN_IN_ATTEMPT_KEY = 'fenforce.employeeSignInAttempt';

export const EMPLOYEE_SIGN_IN_ATTEMPT_WINDOW_MS = 300_000;

export const SignInModeSchema = Schema.Literals(['employee', 'password']);

export type SignInMode = typeof SignInModeSchema.Type;

export const PasswordFlowSchema = Schema.Literals(['signIn', 'signUp']);

export type PasswordFlow = typeof PasswordFlowSchema.Type;

export const SignInFailureSchema = Schema.Literals([
  'PASSWORD_TOO_SHORT',
  'INVALID_INVITE_CODE',
  'SIGN_UP_NOT_ALLOWED',
  'SIGN_UP_DISABLED',
  'CONNECTION_TIMEOUT',
  'DEFAULT',
]);

export type SignInFailure = typeof SignInFailureSchema.Type;

export const SessionGateStatusSchema = Schema.Literals([
  'checking',
  'active',
  'ended',
  'unverified',
]);

export type SessionGateStatus = typeof SessionGateStatusSchema.Type;

const SessionRecordSchema = Schema.Struct({
  userId: Schema.String,
  expiresAt: Schema.Finite,
});

export type SessionRecord = typeof SessionRecordSchema.Type;

export const AuthState = UiSchema.TaggedEnum({
  Loading: {},
  Unauthenticated: {},
  Authenticated: { token: Schema.String },
});

export type AuthSnapshot = typeof AuthState.Type;

export class SignInError extends Data.TaggedError('SignInError')<{
  readonly code: SignInFailure;
}> {}

export class AuthSessionError extends Data.TaggedError('AuthSessionError')<{
  readonly operation: 'signOut' | 'sessionCheck';
  readonly reason: string;
}> {}

const SIGN_IN_FAILURE_CODES = [
  'PASSWORD_TOO_SHORT',
  'INVALID_INVITE_CODE',
  'SIGN_UP_NOT_ALLOWED',
  'SIGN_UP_DISABLED',
  'CONNECTION_TIMEOUT',
] as const;

export const classifySignInFailure = (message: string): SignInFailure => {
  for (const code of SIGN_IN_FAILURE_CODES) {
    if (message.includes(code)) {
      return code;
    }
  }

  return 'DEFAULT';
};

const ErrorMessageSchema = Schema.Struct({
  message: Schema.String,
});

export const extractErrorMessage = (error: Error | string | Value): string => {
  if (error instanceof Error) {
    return error.message;
  }

  if (isString(error)) {
    return error;
  }

  const parsed = Schema.decodeUnknownOption(ErrorMessageSchema)(error);

  return Option.isSome(parsed) ? parsed.value.message : JSON.stringify(error);
};

export const isRecentSignInAttempt = (
  rawTimestamp: string | null,
  nowMs: number,
): boolean => {
  if (!isNonEmptyString(rawTimestamp)) {
    return false;
  }

  const startedAt = Number(rawTimestamp);
  const age = nowMs - startedAt;

  return (
    Number.isFinite(startedAt) &&
    startedAt > 0 &&
    age >= 0 &&
    age < EMPLOYEE_SIGN_IN_ATTEMPT_WINDOW_MS
  );
};

export const decodeSessionRecord = (
  raw: Value | null | undefined,
): Option.Option<SessionRecord> => {
  if (isNull(raw) || isUndefined(raw)) {
    return Option.none();
  }

  const decoded = Schema.decodeUnknownOption(SessionRecordSchema)(raw);

  if (Option.isNone(decoded)) {
    return Option.none();
  }

  const { userId, expiresAt } = decoded.value;

  if (!isNonEmptyString(userId)) {
    return Option.none();
  }

  return Option.some({ userId, expiresAt });
};
