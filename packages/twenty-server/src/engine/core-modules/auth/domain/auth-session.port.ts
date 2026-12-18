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

export type PasswordAuthEligibilityInput = {
  isPasswordAuthEnabled: boolean;
  canBypassAuthProvider: boolean;
  hasPasswordHash: boolean;
  isPasswordValid: boolean;
};

export type PasswordAuthEligibilityResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'PASSWORD_AUTH_DISABLED'
        | 'INCORRECT_LOGIN_METHOD'
        | 'WRONG_PASSWORD';
    };

export type AuthSessionPort = {
  evaluateSession(input: AuthSessionSnapshot): AuthSessionEvaluationResult;
  evaluateWorkspaceMember(
    session: AuthSessionSnapshot,
    membership: WorkspaceMemberSnapshot | null,
    expectedWorkspaceId: string,
  ): WorkspaceAccessEvaluationResult;
  evaluateWorkspaceAdmin(
    session: AuthSessionSnapshot,
    membership: WorkspaceMemberSnapshot | null,
    expectedWorkspaceId: string,
  ): WorkspaceAccessEvaluationResult;
};

export type AuthPersistencePort<
  TUser = Record<string, unknown>,
  TWorkspace = Record<string, unknown>,
> = {
  findUserByEmail(email: string): Promise<TUser | null>;
  findWorkspaceById(workspaceId: string): Promise<TWorkspace | null>;
};
