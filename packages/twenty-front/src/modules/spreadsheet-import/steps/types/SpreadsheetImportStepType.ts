export const SpreadsheetImportStepType = {
  upload: 'upload',
  selectSheet: 'selectSheet',
  selectHeader: 'selectHeader',
  matchColumns: 'matchColumns',
  validateData: 'validateData',
  importData: 'importData',
  loading: 'loading',
} as const;

export type SpreadsheetImportStepType =
  (typeof SpreadsheetImportStepType)[keyof typeof SpreadsheetImportStepType];
