export const ContextStorePageType = {
  Index: 'INDEX_PAGE',
  Record: 'RECORD_PAGE',
  Standalone: 'STANDALONE_PAGE',
  Settings: 'SETTINGS_PAGE',
} as const;

export type ContextStorePageType =
  (typeof ContextStorePageType)[keyof typeof ContextStorePageType];
