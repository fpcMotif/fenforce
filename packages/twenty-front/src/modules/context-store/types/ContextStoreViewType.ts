export const ContextStoreViewType = {
  Table: 'table',
  Kanban: 'kanban',
  Calendar: 'calendar',
} as const;

export type ContextStoreViewType =
  (typeof ContextStoreViewType)[keyof typeof ContextStoreViewType];
