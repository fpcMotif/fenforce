/* @license Enterprise */

export const BillingPriceTaxBehavior = {
  EXCLUSIVE: 'EXCLUSIVE',
  INCLUSIVE: 'INCLUSIVE',
  UNSPECIFIED: 'UNSPECIFIED',
} as const;

export type BillingPriceTaxBehavior =
  (typeof BillingPriceTaxBehavior)[keyof typeof BillingPriceTaxBehavior];
