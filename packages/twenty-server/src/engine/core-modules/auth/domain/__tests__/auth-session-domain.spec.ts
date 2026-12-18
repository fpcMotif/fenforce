import {
  createAuthSessionDomain,
  evaluatePasswordAuthEligibility,
  evaluateSessionSnapshot,
  evaluateWorkspaceAdminAccess,
  evaluateWorkspaceMemberAccess,
  isEmailVerificationBlocked,
  normalizeAuthEmail,
} from 'src/engine/core-modules/auth/domain/auth-session.domain';

describe('auth pure domain core', () => {
  const activeSession = {
    hasIdentity: true,
    userId: 'user-1',
    sessionUserId: 'user-1',
    sessionExists: true,
    expirationTimeMs: 2_000,
    nowMs: 1_000,
  };

  it('rejects unauthenticated, mismatched, or expired sessions', () => {
    expect(
      evaluateSessionSnapshot({ ...activeSession, hasIdentity: false }),
    ).toEqual({ ok: false, code: 'UNAUTHENTICATED' });

    expect(
      evaluateSessionSnapshot({ ...activeSession, sessionExists: false }),
    ).toEqual({ ok: false, code: 'UNAUTHENTICATED' });

    expect(
      evaluateSessionSnapshot({ ...activeSession, sessionUserId: 'user-2' }),
    ).toEqual({ ok: false, code: 'UNAUTHENTICATED' });

    expect(
      evaluateSessionSnapshot({ ...activeSession, expirationTimeMs: 1_000 }),
    ).toEqual({ ok: false, code: 'UNAUTHENTICATED' });

    expect(evaluateSessionSnapshot(activeSession)).toEqual({
      ok: true,
      userId: 'user-1',
    });
  });

  it('enforces tenant-scoped workspace membership and admin roles', () => {
    const adminMembership = {
      workspaceId: 'ws-1',
      userId: 'user-1',
      role: 'admin' as const,
    };
    const memberMembership = {
      workspaceId: 'ws-1',
      userId: 'user-1',
      role: 'member' as const,
    };

    expect(evaluateWorkspaceMemberAccess(activeSession, null, 'ws-1')).toEqual({
      ok: false,
      code: 'FORBIDDEN',
    });

    expect(
      evaluateWorkspaceMemberAccess(activeSession, memberMembership, 'ws-2'),
    ).toEqual({ ok: false, code: 'FORBIDDEN' });

    expect(
      evaluateWorkspaceMemberAccess(activeSession, memberMembership, 'ws-1'),
    ).toEqual({ ok: true, membership: memberMembership });

    expect(
      evaluateWorkspaceAdminAccess(activeSession, memberMembership, 'ws-1'),
    ).toEqual({ ok: false, code: 'FORBIDDEN' });

    expect(
      evaluateWorkspaceAdminAccess(activeSession, adminMembership, 'ws-1'),
    ).toEqual({ ok: true, membership: adminMembership });
  });

  it('evaluates email normalization, verification gate, and password eligibility', () => {
    expect(normalizeAuthEmail('  User@Example.COM ')).toBe('user@example.com');
    expect(normalizeAuthEmail('   ')).toBeNull();

    expect(
      isEmailVerificationBlocked({
        isEmailVerificationRequired: true,
        isEmailVerified: false,
      }),
    ).toBe(true);
    expect(
      isEmailVerificationBlocked({
        isEmailVerificationRequired: true,
        isEmailVerified: true,
      }),
    ).toBe(false);

    expect(
      evaluatePasswordAuthEligibility({
        isPasswordAuthEnabled: false,
        canBypassAuthProvider: false,
        hasPasswordHash: true,
        isPasswordValid: true,
      }),
    ).toEqual({ ok: false, code: 'PASSWORD_AUTH_DISABLED' });

    expect(
      evaluatePasswordAuthEligibility({
        isPasswordAuthEnabled: false,
        canBypassAuthProvider: true,
        hasPasswordHash: true,
        isPasswordValid: true,
      }),
    ).toEqual({ ok: true });

    const port = createAuthSessionDomain();

    expect(port.evaluateSession(activeSession)).toEqual({
      ok: true,
      userId: 'user-1',
    });
  });
});
