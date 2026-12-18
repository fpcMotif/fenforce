export const EmailOperation = {
  SEND: 'SEND',
  DRAFT: 'DRAFT',
} as const;

export type EmailOperation =
  (typeof EmailOperation)[keyof typeof EmailOperation];
