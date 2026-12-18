export const TwoFactorAuthenticationStrategy = {
  TOTP: 'TOTP',
} as const;

export type TwoFactorAuthenticationStrategy =
  (typeof TwoFactorAuthenticationStrategy)[keyof typeof TwoFactorAuthenticationStrategy];
