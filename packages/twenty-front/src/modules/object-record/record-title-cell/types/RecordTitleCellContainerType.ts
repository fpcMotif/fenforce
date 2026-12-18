export const RecordTitleCellContainerType = {
  PageHeader: 'page-header',
  ShowPage: 'show-page',
} as const;

export type RecordTitleCellContainerType =
  (typeof RecordTitleCellContainerType)[keyof typeof RecordTitleCellContainerType];
