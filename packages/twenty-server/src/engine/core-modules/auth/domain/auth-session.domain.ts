import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';

import {
  type AuthSessionEvaluationResult,
  type AuthSessionPort,
  type AuthSessionSnapshot,
  type PasswordAuthEligibilityInput,
  type PasswordAuthEligibilityResult,
  type WorkspaceAccessEvaluationResult,
  type WorkspaceMemberSnapshot,
} from 'src/engine/core-modules/auth/domain/auth-session.port';

// Stored sessions are the authority on whether a caller is still signed in
// because tokens can remain cryptographically valid after sign-out.
export const evaluateSessionSnapshot = (
  input: AuthSessionSnapshot,
): AuthSessionEvaluationResult => {
  if (
    !input.hasIdentity ||
    !isNonEmptyString(input.userId) ||
    !input.sessionExists ||
    !isNonEmptyString(input.sessionUserId) ||
    input.sessionUserId !== input.userId ||
    !isDefined(input.expirationTimeMs) ||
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
    !isDefined(membership) ||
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

export const normalizeAuthEmail = (email: string): string | null => {
  const normalized = email.trim().toLowerCase();

  return normalized.length > 0 ? normalized : null;
};

export const isEmailVerificationBlocked = ({
  isEmailVerificationRequired,
  isEmailVerified,
}: {
  isEmailVerificationRequired: boolean;
  isEmailVerified: boolean;
}): boolean => isEmailVerificationRequired && !isEmailVerified;

export const evaluatePasswordAuthEligibility = (
  input: PasswordAuthEligibilityInput,
): PasswordAuthEligibilityResult => {
  if (!input.isPasswordAuthEnabled && !input.canBypassAuthProvider) {
    return { ok: false, code: 'PASSWORD_AUTH_DISABLED' };
  }

  if (!input.hasPasswordHash) {
    return { ok: false, code: 'INCORRECT_LOGIN_METHOD' };
  }

  if (!input.isPasswordValid) {
    return { ok: false, code: 'WRONG_PASSWORD' };
  }

  return { ok: true };
};

export const createAuthSessionDomain = (): AuthSessionPort => ({
  evaluateSession: evaluateSessionSnapshot,
  evaluateWorkspaceMember: evaluateWorkspaceMemberAccess,
  evaluateWorkspaceAdmin: evaluateWorkspaceAdminAccess,
});
