import { type RecordReference } from 'src/engine/core-modules/tool/types/record-reference.type';

export type AffectedRecords = {
  count: number;
  records: RecordReference[];
};
