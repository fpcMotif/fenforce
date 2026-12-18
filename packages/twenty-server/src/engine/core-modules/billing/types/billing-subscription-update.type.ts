import { type BillingPlanKey } from 'src/engine/core-modules/billing/enums/billing-plan-key.enum';
import { type SubscriptionInterval } from 'src/engine/core-modules/billing/enums/billing-subscription-interval.enum';

export const SubscriptionUpdateType = {
  PLAN: 'PLAN',
  RESOURCE_CREDIT_PRICE: 'RESOURCE_CREDIT_PRICE',
  SEATS: 'SEATS',
  INTERVAL: 'INTERVAL',
} as const;

export type SubscriptionUpdateType =
  (typeof SubscriptionUpdateType)[keyof typeof SubscriptionUpdateType];

export type SubscriptionUpdate =
  | {
      type: typeof SubscriptionUpdateType.PLAN;
      newPlan: BillingPlanKey;
    }
  | {
      type: typeof SubscriptionUpdateType.RESOURCE_CREDIT_PRICE;
      newResourceCreditPriceId: string;
    }
  | {
      type: typeof SubscriptionUpdateType.SEATS;
      newSeats: number;
    }
  | {
      type: typeof SubscriptionUpdateType.INTERVAL;
      newInterval: SubscriptionInterval;
    };
