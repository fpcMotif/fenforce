export const RecordFilterGroupLogicalOperator = {
  AND: 'AND',
  OR: 'OR',
} as const;

export type RecordFilterGroupLogicalOperator =
  (typeof RecordFilterGroupLogicalOperator)[keyof typeof RecordFilterGroupLogicalOperator];
