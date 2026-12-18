export const EmailingDomainDriver = {
  AWS_SES: 'AWS_SES',
  RESEND: 'RESEND',
  LOG: 'LOG',
} as const;

export type EmailingDomainDriver =
  (typeof EmailingDomainDriver)[keyof typeof EmailingDomainDriver];
