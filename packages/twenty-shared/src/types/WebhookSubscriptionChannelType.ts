export const WebhookSubscriptionChannelType = {
  MESSAGING: 'messaging',
  CALENDAR: 'calendar',
} as const;

export type WebhookSubscriptionChannelType =
  (typeof WebhookSubscriptionChannelType)[keyof typeof WebhookSubscriptionChannelType];
