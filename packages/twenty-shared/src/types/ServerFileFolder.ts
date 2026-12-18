export const ServerFileFolder = {
  ApplicationRegistration: 'application-registration',
} as const;

export type ServerFileFolder =
  (typeof ServerFileFolder)[keyof typeof ServerFileFolder];
