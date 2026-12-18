/* @license Enterprise */

export const BillingMeterStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

export type BillingMeterStatus =
  (typeof BillingMeterStatus)[keyof typeof BillingMeterStatus];
