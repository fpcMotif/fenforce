export const RecordShareRowCause = {
  OWNER: 'OWNER',
  MANUAL: 'MANUAL',
  RULE: 'RULE',
  APPLICATION: 'APPLICATION',
} as const;

export type RecordShareRowCause =
  (typeof RecordShareRowCause)[keyof typeof RecordShareRowCause];
