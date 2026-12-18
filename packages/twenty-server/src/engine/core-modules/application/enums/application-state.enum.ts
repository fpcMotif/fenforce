export const ApplicationState = {
  INSTALLING: 'INSTALLING',
  INSTALLED: 'INSTALLED',
  UPGRADING: 'UPGRADING',
  UNINSTALLING: 'UNINSTALLING',
} as const;

export type ApplicationState =
  (typeof ApplicationState)[keyof typeof ApplicationState];
