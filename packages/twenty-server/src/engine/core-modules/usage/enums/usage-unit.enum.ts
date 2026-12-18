/* @license Enterprise */

export const UsageUnit = {
  CREDIT: 'CREDIT',
  TOKEN: 'TOKEN',
  INVOCATION: 'INVOCATION',
  MINUTE: 'MINUTE',
  MILLISECOND: 'MILLISECOND',
  BYTE: 'BYTE',
  REQUEST: 'REQUEST',
  SEAT: 'SEAT',
  RECORD: 'RECORD',
  COMPLEXITY: 'COMPLEXITY',
} as const;

export type UsageUnit = (typeof UsageUnit)[keyof typeof UsageUnit];
