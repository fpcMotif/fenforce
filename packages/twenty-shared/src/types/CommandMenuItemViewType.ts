export const CommandMenuItemViewType = {
  GLOBAL: 'GLOBAL',
  INDEX_PAGE_BULK_SELECTION: 'INDEX_PAGE_BULK_SELECTION',
  INDEX_PAGE_SINGLE_RECORD_SELECTION: 'INDEX_PAGE_SINGLE_RECORD_SELECTION',
  INDEX_PAGE_NO_SELECTION: 'INDEX_PAGE_NO_SELECTION',
  SHOW_PAGE: 'SHOW_PAGE',
  PAGE_EDIT_MODE: 'PAGE_EDIT_MODE',
} as const;

export type CommandMenuItemViewType =
  (typeof CommandMenuItemViewType)[keyof typeof CommandMenuItemViewType];
