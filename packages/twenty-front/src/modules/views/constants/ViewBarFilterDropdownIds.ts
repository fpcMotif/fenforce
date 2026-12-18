export const ViewBarFilterDropdownIds = {
  MAIN: 'view-bar-main-filter-dropdown-id',
  ADVANCED: 'view-bar-advanced-filter-dropdown-id',
  // We also have editable chip dropdown, in this case use the getEditableChipDropdownId
} as const;

export type ViewBarFilterDropdownIds =
  (typeof ViewBarFilterDropdownIds)[keyof typeof ViewBarFilterDropdownIds];
