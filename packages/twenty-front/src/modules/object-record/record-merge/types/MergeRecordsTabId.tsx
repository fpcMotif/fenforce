export type MergeRecordsTabIdType = 'merge-preview' | 'settings';

export const MergeRecordsTabId = {
  MERGE_PREVIEW: 'merge-preview',
  SETTINGS: 'settings',
} as const;

export type MergeRecordsTabId =
  (typeof MergeRecordsTabId)[keyof typeof MergeRecordsTabId];
