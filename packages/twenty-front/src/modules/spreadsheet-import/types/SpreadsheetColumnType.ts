export const SpreadsheetColumnType = {
  empty: 0,
  ignored: 1,
  matched: 2,
  matchedCheckbox: 3,
  matchedSelect: 4,
  matchedSelectOptions: 5,
  matchedError: 6,
} as const;

export type SpreadsheetColumnType =
  (typeof SpreadsheetColumnType)[keyof typeof SpreadsheetColumnType];
