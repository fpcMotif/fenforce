export const EmailDriver = {
  LOGGER: 'LOGGER',
  SMTP: 'SMTP',
} as const;

export type EmailDriver = (typeof EmailDriver)[keyof typeof EmailDriver];
