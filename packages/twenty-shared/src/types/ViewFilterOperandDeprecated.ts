export const ViewFilterOperandDeprecated = {
  Is: 'is',
  IsNotNull: 'isNotNull',
  IsNot: 'isNot',
  LessThanOrEqual: 'lessThan',
  GreaterThanOrEqual: 'greaterThan',
  IsBefore: 'isBefore',
  IsAfter: 'isAfter',
  Contains: 'contains',
  DoesNotContain: 'doesNotContain',
  IsEmpty: 'isEmpty',
  IsNotEmpty: 'isNotEmpty',
  IsRelative: 'isRelative',
  IsInPast: 'isInPast',
  IsInFuture: 'isInFuture',
  IsToday: 'isToday',
} as const;

export type ViewFilterOperandDeprecated =
  (typeof ViewFilterOperandDeprecated)[keyof typeof ViewFilterOperandDeprecated];
