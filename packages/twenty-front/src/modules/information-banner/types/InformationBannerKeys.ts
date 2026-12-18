export const InformationBannerKeys = {
  ACCOUNTS_TO_RECONNECT_INSUFFICIENT_PERMISSIONS:
    'ACCOUNTS_TO_RECONNECT_INSUFFICIENT_PERMISSIONS',
  ACCOUNTS_TO_RECONNECT_EMAIL_ALIASES: 'ACCOUNTS_TO_RECONNECT_EMAIL_ALIASES',
} as const;

export type InformationBannerKeys =
  (typeof InformationBannerKeys)[keyof typeof InformationBannerKeys];
