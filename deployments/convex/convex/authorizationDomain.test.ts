import { describe, expect, it } from 'vitest';

import {
  evaluateSessionSnapshot,
  evaluateWorkspaceAdminAccess,
  evaluateWorkspaceMemberAccess,
  type AuthSessionSnapshot,
  type WorkspaceMemberSnapshot,
} from './authorizationDomain';

describe('authorizationDomain', () => {
  const activeSession: AuthSessionSnapshot = {
    hasIdentity: true,
    userId: 'user-1',
    sessionUserId: 'user-1',
    sessionExists: true,
    expirationTimeMs: 10_000,
    nowMs: 5_000,
  };

  const member: WorkspaceMemberSnapshot = {
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'member',
  };

  const admin: WorkspaceMemberSnapshot = {
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'admin',
  };

  it('rejects missing, mismatched, or expired sessions', () => {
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
      evaluateSessionSnapshot({ ...activeSession, expirationTimeMs: 5_000 }),
    ).toEqual({ ok: false, code: 'UNAUTHENTICATED' });

    expect(evaluateSessionSnapshot(activeSession)).toEqual({
      ok: true,
      userId: 'user-1',
    });
  });

  it('enforces tenant isolation and admin role boundaries', () => {
    expect(evaluateWorkspaceMemberAccess(activeSession, null, 'ws-1')).toEqual({
      ok: false,
      code: 'FORBIDDEN',
    });

    expect(
      evaluateWorkspaceMemberAccess(activeSession, member, 'ws-foreign'),
    ).toEqual({ ok: false, code: 'FORBIDDEN' });

    expect(
      evaluateWorkspaceMemberAccess(activeSession, member, 'ws-1'),
    ).toEqual({ ok: true, membership: member });

    expect(evaluateWorkspaceAdminAccess(activeSession, member, 'ws-1')).toEqual(
      { ok: false, code: 'FORBIDDEN' },
    );

    expect(evaluateWorkspaceAdminAccess(activeSession, admin, 'ws-1')).toEqual({
      ok: true,
      membership: admin,
    });
  });
});
