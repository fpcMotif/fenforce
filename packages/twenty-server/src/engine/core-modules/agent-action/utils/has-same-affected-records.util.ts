import { type AffectedRecords } from 'src/engine/core-modules/agent-action/types/affected-records.type';

export const hasSameAffectedRecords = (
  approved: AffectedRecords | null,
  current: AffectedRecords | null,
): boolean => {
  if (approved === null || current === null) {
    return approved === current;
  }

  const currentRecordIds = new Set(
    current.records.map(({ recordId }) => recordId),
  );

  return (
    approved.count === current.count &&
    approved.records.length === current.records.length &&
    approved.records.every(({ recordId }) => currentRecordIds.has(recordId))
  );
};
