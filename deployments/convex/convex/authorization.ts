import { getAuthSessionId, getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';

import type { Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import {
  evaluateSessionSnapshot,
  evaluateWorkspaceAdminAccess,
  evaluateWorkspaceMemberAccess,
  type AuthSessionSnapshot,
} from './authorizationDomain';

type DatabaseContext = MutationCtx | QueryCtx;

const resolveSessionSnapshot = async (context: DatabaseContext) => {
  const identity = await context.auth.getUserIdentity();
  const userId = await getAuthUserId(context);
  const sessionId = await getAuthSessionId(context);

  const normalizedSessionId = sessionId
    ? context.db.normalizeId('authSessions', sessionId)
    : null;

  const session = normalizedSessionId
    ? await context.db.get(normalizedSessionId)
    : null;

  const snapshot: AuthSessionSnapshot = {
    hasIdentity: identity !== null,
    userId: userId ?? null,
    sessionUserId: session?.userId ?? null,
    sessionExists: session !== null,
    expirationTimeMs: session?.expirationTime ?? null,
    nowMs: Date.now(),
  };

  return { identity, session, snapshot };
};

// A Convex Auth token stays cryptographically valid after sign-out, so the
// stored session is the authority on whether the caller is still signed in.
export const requireSession = async (context: DatabaseContext) => {
  const { identity, session, snapshot } = await resolveSessionSnapshot(context);
  const evaluation = evaluateSessionSnapshot(snapshot);

  if (!evaluation.ok || identity === null || session === null) {
    throw new ConvexError('UNAUTHENTICATED');
  }

  return { identity, userId: session.userId };
};

export const requireWorkspaceMember = async (
  context: DatabaseContext,
  workspaceId: Id<'workspaces'>,
) => {
  const { session, snapshot } = await resolveSessionSnapshot(context);
  const sessionResult = evaluateSessionSnapshot(snapshot);

  if (!sessionResult.ok || session === null) {
    throw new ConvexError('UNAUTHENTICATED');
  }

  const membership = await context.db
    .query('workspaceMembers')
    .withIndex('by_workspaceId_and_userId', (index) =>
      index.eq('workspaceId', workspaceId).eq('userId', session.userId),
    )
    .unique();

  const memberResult = evaluateWorkspaceMemberAccess(
    snapshot,
    membership
      ? {
          workspaceId: membership.workspaceId,
          userId: membership.userId,
          role: membership.role,
        }
      : null,
    workspaceId,
  );

  if (!memberResult.ok || membership === null) {
    throw new ConvexError(memberResult.ok ? 'FORBIDDEN' : memberResult.code);
  }

  return membership;
};

export const requireWorkspaceAdmin = async (
  context: DatabaseContext,
  workspaceId: Id<'workspaces'>,
) => {
  const { snapshot } = await resolveSessionSnapshot(context);
  const membership = await requireWorkspaceMember(context, workspaceId);

  const adminResult = evaluateWorkspaceAdminAccess(
    snapshot,
    {
      workspaceId: membership.workspaceId,
      userId: membership.userId,
      role: membership.role,
    },
    workspaceId,
  );

  if (!adminResult.ok) {
    throw new ConvexError(adminResult.code);
  }

  return membership;
};
