import { Option, Schema } from 'effect';
import { describe, expect, it } from 'bun:test';
import {
  AuthState,
  classifySignInFailure,
  decodeSessionRecord,
  EMPLOYEE_SIGN_IN_ATTEMPT_WINDOW_MS,
  isRecentSignInAttempt,
  SESSION_HEARTBEAT_INTERVAL_MS,
  SESSION_VERIFICATION_TIMEOUT_MS,
  SIGN_IN_TIMEOUT_MS,
} from './auth.ts';

describe('Auth domain', () => {
  it('fixes the sign-in and session verification timing constants', () => {
    expect(SIGN_IN_TIMEOUT_MS).toBe(10_000);
    expect(SESSION_HEARTBEAT_INTERVAL_MS).toBe(2000);
    expect(SESSION_VERIFICATION_TIMEOUT_MS).toBe(4000);
    expect(EMPLOYEE_SIGN_IN_ATTEMPT_WINDOW_MS).toBe(300_000);
  });

  it('classifies all six Convex sign-in failure states', () => {
    expect(classifySignInFailure('Error: PASSWORD_TOO_SHORT')).toBe(
      'PASSWORD_TOO_SHORT',
    );
    expect(classifySignInFailure('ConvexError: INVALID_INVITE_CODE')).toBe(
      'INVALID_INVITE_CODE',
    );
    expect(classifySignInFailure('SIGN_UP_NOT_ALLOWED')).toBe(
      'SIGN_UP_NOT_ALLOWED',
    );
    expect(classifySignInFailure('SIGN_UP_DISABLED')).toBe('SIGN_UP_DISABLED');
    expect(classifySignInFailure('CONNECTION_TIMEOUT')).toBe(
      'CONNECTION_TIMEOUT',
    );
    expect(classifySignInFailure('Provider unavailable')).toBe('DEFAULT');
  });

  it('detects recent OIDC attempts inside the five-minute window only', () => {
    const now = 1_000_000;

    expect(isRecentSignInAttempt(String(now - 1000), now)).toBe(true);
    expect(isRecentSignInAttempt(String(now - 300_000), now)).toBe(false);
    expect(isRecentSignInAttempt(String(now + 1000), now)).toBe(false);
    expect(isRecentSignInAttempt('not-a-number', now)).toBe(false);
    expect(isRecentSignInAttempt(null, now)).toBe(false);
  });

  it('decodes valid session records and rejects malformed or null payloads', () => {
    expect(
      decodeSessionRecord({ userId: 'user-1', expiresAt: 1_700_000_000_000 }),
    ).toEqual(Option.some({ userId: 'user-1', expiresAt: 1_700_000_000_000 }));
    expect(decodeSessionRecord(null)).toEqual(Option.none());
    expect(decodeSessionRecord({ userId: '', expiresAt: 123 })).toEqual(
      Option.none(),
    );
  });

  it('encodes and decodes AuthState tagged variants', () => {
    const state = AuthState.Authenticated({ token: 'jwt-123' });

    const decoded = Schema.decodeSync(AuthState)(state);

    expect(decoded).toEqual(state);
  });
});
