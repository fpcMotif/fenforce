export const AuthProviderEnum = {
  Google: 'google',
  Microsoft: 'microsoft',
  Password: 'password',
  SSO: 'sso',
  Impersonation: 'impersonation',
} as const;

export type AuthProviderEnum =
  (typeof AuthProviderEnum)[keyof typeof AuthProviderEnum];
