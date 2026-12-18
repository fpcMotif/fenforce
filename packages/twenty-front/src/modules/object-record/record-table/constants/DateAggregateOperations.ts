export const DateAggregateOperations = {
  EARLIEST: 'EARLIEST',
  LATEST: 'LATEST',
} as const;

export type DateAggregateOperations =
  (typeof DateAggregateOperations)[keyof typeof DateAggregateOperations];
