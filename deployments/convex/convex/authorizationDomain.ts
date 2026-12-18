export type AuthSessionSnapshot = {
  hasIdentity: boolean;
  userId: string | null;
  sessionUserId: string | null;
  sessionExists: boolean;
  expirationTimeMs: number | null;
  nowMs: number;
};

export type AuthSessionEvaluationResult =
  | { ok: true; userId: string }
  | { ok: false; code: 'UNAUTHENTICATED' };

export type WorkspaceMemberRole = 'admin' | 'member';

export type WorkspaceMemberSnapshot = {
  workspaceId: string;
  userId: string;
  role: WorkspaceMemberRole;
};

export type WorkspaceAccessEvaluationResult =
  | { ok: true; membership: WorkspaceMemberSnapshot }
  | { ok: false; code: 'UNAUTHENTICATED' | 'FORBIDDEN' };

const isValidNonEmptyId = (value: string | null): value is string =>
  typeof value === 'string' && value.length > 0;

// Stored sessions are the authority on whether a caller is still signed in
// because tokens can remain cryptographically valid after sign-out.
export const evaluateSessionSnapshot = (
  input: AuthSessionSnapshot,
): AuthSessionEvaluationResult => {
  if (
    !input.hasIdentity ||
    !isValidNonEmptyId(input.userId) ||
    !isValidNonEmptyId(input.sessionUserId) ||
    input.sessionUserId !== input.userId
  ) {
    return { ok: false, code: 'UNAUTHENTICATED' };
  }

  if (
    !input.sessionExists ||
    input.expirationTimeMs === null ||
    input.expirationTimeMs <= input.nowMs
  ) {
    return { ok: false, code: 'UNAUTHENTICATED' };
  }

  return { ok: true, userId: input.sessionUserId };
};

export const evaluateWorkspaceMemberAccess = (
  session: AuthSessionSnapshot,
  membership: WorkspaceMemberSnapshot | null,
  expectedWorkspaceId: string,
): WorkspaceAccessEvaluationResult => {
  const sessionResult = evaluateSessionSnapshot(session);

  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (
    membership === null ||
    membership.workspaceId !== expectedWorkspaceId ||
    membership.userId !== sessionResult.userId
  ) {
    return { ok: false, code: 'FORBIDDEN' };
  }

  return { ok: true, membership };
};

export const evaluateWorkspaceAdminAccess = (
  session: AuthSessionSnapshot,
  membership: WorkspaceMemberSnapshot | null,
  expectedWorkspaceId: string,
): WorkspaceAccessEvaluationResult => {
  const memberResult = evaluateWorkspaceMemberAccess(
    session,
    membership,
    expectedWorkspaceId,
  );

  if (!memberResult.ok) {
    return memberResult;
  }

  if (memberResult.membership.role !== 'admin') {
    return { ok: false, code: 'FORBIDDEN' };
  }

  return memberResult;
};
