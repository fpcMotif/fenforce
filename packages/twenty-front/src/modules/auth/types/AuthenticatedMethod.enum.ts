export const AuthenticatedMethod = {
  EMAIL: 'EMAIL',
  GOOGLE: 'GOOGLE',
  MICROSOFT: 'MICROSOFT',
  SSO: 'SSO',
} as const;

export type AuthenticatedMethod =
  (typeof AuthenticatedMethod)[keyof typeof AuthenticatedMethod];
