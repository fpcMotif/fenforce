export const RelationOnDeleteAction = {
  CASCADE: 'CASCADE',
  RESTRICT: 'RESTRICT',
  SET_NULL: 'SET_NULL',
  NO_ACTION: 'NO_ACTION',
} as const;

export type RelationOnDeleteAction =
  (typeof RelationOnDeleteAction)[keyof typeof RelationOnDeleteAction];
