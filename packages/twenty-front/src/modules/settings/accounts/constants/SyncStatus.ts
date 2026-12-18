export const SyncStatus = {
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
  NOT_SYNCED: 'NOT_SYNCED',
  IMPORTING: 'IMPORTING',
  PENDING_CONFIGURATION: 'PENDING_CONFIGURATION',
} as const;

export type SyncStatus = (typeof SyncStatus)[keyof typeof SyncStatus];
