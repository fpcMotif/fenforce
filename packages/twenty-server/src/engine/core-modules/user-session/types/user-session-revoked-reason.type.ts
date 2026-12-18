export const UserSessionRevokedReason = {
  UserSignOut: 'USER_SIGN_OUT',
  UserRevoked: 'USER_REVOKED',
  Superseded: 'SUPERSEDED',
  PasswordChanged: 'PASSWORD_CHANGED',
  ImpersonationEnded: 'IMPERSONATION_ENDED',
} as const;

export type UserSessionRevokedReason =
  (typeof UserSessionRevokedReason)[keyof typeof UserSessionRevokedReason];
