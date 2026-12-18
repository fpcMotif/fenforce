export const EmailVerificationTrigger = {
  SIGN_UP: 'SIGN_UP',
  EMAIL_UPDATE: 'EMAIL_UPDATE',
} as const;

export type EmailVerificationTrigger =
  (typeof EmailVerificationTrigger)[keyof typeof EmailVerificationTrigger];
