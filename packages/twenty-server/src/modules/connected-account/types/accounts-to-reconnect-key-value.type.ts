export const AccountsToReconnectKeys = {
  ACCOUNTS_TO_RECONNECT_INSUFFICIENT_PERMISSIONS:
    'ACCOUNTS_TO_RECONNECT_INSUFFICIENT_PERMISSIONS',
  ACCOUNTS_TO_RECONNECT_EMAIL_ALIASES: 'ACCOUNTS_TO_RECONNECT_EMAIL_ALIASES',
} as const;

export type AccountsToReconnectKeys =
  (typeof AccountsToReconnectKeys)[keyof typeof AccountsToReconnectKeys];

export type AccountsToReconnectKeyValueType = {
  [AccountsToReconnectKeys.ACCOUNTS_TO_RECONNECT_INSUFFICIENT_PERMISSIONS]: string[];
  [AccountsToReconnectKeys.ACCOUNTS_TO_RECONNECT_EMAIL_ALIASES]: string[];
};
