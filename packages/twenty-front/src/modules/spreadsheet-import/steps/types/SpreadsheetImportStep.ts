import { type SpreadsheetImportStepType } from '@/spreadsheet-import/steps/types/SpreadsheetImportStepType';
import { type ImportedRow } from '@/spreadsheet-import/types';
import { type SpreadsheetColumns } from '@/spreadsheet-import/types/SpreadsheetColumns';
import { type WorkBook } from 'xlsx-ugnis';

export type SpreadsheetImportStep =
  | {
      type: typeof SpreadsheetImportStepType.upload;
    }
  | {
      type: typeof SpreadsheetImportStepType.selectSheet;
      workbook: WorkBook;
    }
  | {
      type: typeof SpreadsheetImportStepType.selectHeader;
      data: ImportedRow[];
    }
  | {
      type: typeof SpreadsheetImportStepType.matchColumns;
      data: ImportedRow[];
      headerValues: ImportedRow;
    }
  | {
      type: typeof SpreadsheetImportStepType.validateData;
      data: any[];
      importedColumns: SpreadsheetColumns;
    }
  | {
      type: typeof SpreadsheetImportStepType.loading;
    }
  | {
      type: typeof SpreadsheetImportStepType.importData;
      recordsToImportCount: number;
    };
