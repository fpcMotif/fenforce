/* @license Enterprise */

export const BillingSubscriptionCollectionMethod = {
  CHARGE_AUTOMATICALLY: 'CHARGE_AUTOMATICALLY',
  SEND_INVOICE: 'SEND_INVOICE',
} as const;

export type BillingSubscriptionCollectionMethod =
  (typeof BillingSubscriptionCollectionMethod)[keyof typeof BillingSubscriptionCollectionMethod];
