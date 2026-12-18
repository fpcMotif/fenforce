/* @license Enterprise */

export const BillingPriceType = {
  ONE_TIME: 'ONE_TIME',
  RECURRING: 'RECURRING',
} as const;

export type BillingPriceType =
  (typeof BillingPriceType)[keyof typeof BillingPriceType];
