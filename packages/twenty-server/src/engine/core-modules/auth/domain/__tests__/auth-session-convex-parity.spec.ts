import {
  evaluateSessionSnapshot as evaluateLegacySession,
  evaluateWorkspaceAdminAccess as evaluateLegacyWorkspaceAdmin,
  evaluateWorkspaceMemberAccess as evaluateLegacyWorkspaceMember,
} from 'src/engine/core-modules/auth/domain/auth-session.domain';
import {
  type AuthSessionSnapshot,
  type WorkspaceMemberSnapshot,
} from 'src/engine/core-modules/auth/domain/auth-session.port';

// Parity harness verifies the legacy server auth domain contract against the
// Convex authorization domain contract across identical M1 fixtures.
const loadConvexAuthorizationDomain = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../../../../../../../deployments/convex/convex/authorizationDomain') as {
    evaluateSessionSnapshot: typeof evaluateLegacySession;
    evaluateWorkspaceMemberAccess: typeof evaluateLegacyWorkspaceMember;
    evaluateWorkspaceAdminAccess: typeof evaluateLegacyWorkspaceAdmin;
  };

describe('M1 auth/authorization parity: legacy domain vs Convex domain', () => {
  const convexDomain = loadConvexAuthorizationDomain();

  const sessionFixtures: Array<{ name: string; session: AuthSessionSnapshot }> =
    [
      {
        name: 'valid active session',
        session: {
          hasIdentity: true,
          userId: 'user-1',
          sessionUserId: 'user-1',
          sessionExists: true,
          expirationTimeMs: 10_000,
          nowMs: 5_000,
        },
      },
      {
        name: 'missing identity',
        session: {
          hasIdentity: false,
          userId: 'user-1',
          sessionUserId: 'user-1',
          sessionExists: true,
          expirationTimeMs: 10_000,
          nowMs: 5_000,
        },
      },
      {
        name: 'revoked/missing stored session',
        session: {
          hasIdentity: true,
          userId: 'user-1',
          sessionUserId: null,
          sessionExists: false,
          expirationTimeMs: null,
          nowMs: 5_000,
        },
      },
      {
        name: 'expired session at exact boundary',
        session: {
          hasIdentity: true,
          userId: 'user-1',
          sessionUserId: 'user-1',
          sessionExists: true,
          expirationTimeMs: 5_000,
          nowMs: 5_000,
        },
      },
      {
        name: 'session user mismatch',
        session: {
          hasIdentity: true,
          userId: 'user-1',
          sessionUserId: 'user-2',
          sessionExists: true,
          expirationTimeMs: 10_000,
          nowMs: 5_000,
        },
      },
    ];

  const membershipFixtures: Array<{
    name: string;
    membership: WorkspaceMemberSnapshot | null;
    expectedWorkspaceId: string;
  }> = [
    { name: 'no membership', membership: null, expectedWorkspaceId: 'ws-1' },
    {
      name: 'foreign workspace membership',
      membership: { workspaceId: 'ws-2', userId: 'user-1', role: 'admin' },
      expectedWorkspaceId: 'ws-1',
    },
    {
      name: 'different user membership',
      membership: { workspaceId: 'ws-1', userId: 'user-2', role: 'admin' },
      expectedWorkspaceId: 'ws-1',
    },
    {
      name: 'standard member',
      membership: { workspaceId: 'ws-1', userId: 'user-1', role: 'member' },
      expectedWorkspaceId: 'ws-1',
    },
    {
      name: 'workspace admin',
      membership: { workspaceId: 'ws-1', userId: 'user-1', role: 'admin' },
      expectedWorkspaceId: 'ws-1',
    },
  ];

  it('produces identical session evaluation outcomes across all fixtures', () => {
    for (const fixture of sessionFixtures) {
      expect(evaluateLegacySession(fixture.session)).toEqual(
        convexDomain.evaluateSessionSnapshot(fixture.session),
      );
    }
  });

  it('produces identical workspace member and admin outcomes across all combinations', () => {
    for (const sessionFixture of sessionFixtures) {
      for (const memberFixture of membershipFixtures) {
        expect(
          evaluateLegacyWorkspaceMember(
            sessionFixture.session,
            memberFixture.membership,
            memberFixture.expectedWorkspaceId,
          ),
        ).toEqual(
          convexDomain.evaluateWorkspaceMemberAccess(
            sessionFixture.session,
            memberFixture.membership,
            memberFixture.expectedWorkspaceId,
          ),
        );

        expect(
          evaluateLegacyWorkspaceAdmin(
            sessionFixture.session,
            memberFixture.membership,
            memberFixture.expectedWorkspaceId,
          ),
        ).toEqual(
          convexDomain.evaluateWorkspaceAdminAccess(
            sessionFixture.session,
            memberFixture.membership,
            memberFixture.expectedWorkspaceId,
          ),
        );
      }
    }
  });
});
