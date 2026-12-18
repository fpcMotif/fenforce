export const SidePanelSubPages = {
  PageLayoutGraphFilter: 'page-layout-graph-filter',
  PageLayoutFieldsLayout: 'page-layout-fields-layout',
  PageLayoutRecordTableFilter: 'page-layout-record-table-filter',
  PageLayoutRecordTableSort: 'page-layout-record-table-sort',
  PageLayoutFieldRelationTableFields: 'page-layout-field-relation-table-fields',
} as const;

export type SidePanelSubPages =
  (typeof SidePanelSubPages)[keyof typeof SidePanelSubPages];
