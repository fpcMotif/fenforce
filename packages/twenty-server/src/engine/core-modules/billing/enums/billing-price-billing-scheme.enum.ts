/* @license Enterprise */

export const BillingPriceBillingScheme = {
  PER_UNIT: 'PER_UNIT',
  TIERED: 'TIERED',
} as const;

export type BillingPriceBillingScheme =
  (typeof BillingPriceBillingScheme)[keyof typeof BillingPriceBillingScheme];
