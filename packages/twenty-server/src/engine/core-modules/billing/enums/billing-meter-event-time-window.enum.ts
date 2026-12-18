/* @license Enterprise */

export const BillingMeterEventTimeWindow = {
  DAY: 'DAY',
  HOUR: 'HOUR',
} as const;

export type BillingMeterEventTimeWindow =
  (typeof BillingMeterEventTimeWindow)[keyof typeof BillingMeterEventTimeWindow];
