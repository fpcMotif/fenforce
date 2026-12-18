export const WebhookFormMode = {
  Create: 'create',
  Edit: 'edit',
} as const;

export type WebhookFormMode =
  (typeof WebhookFormMode)[keyof typeof WebhookFormMode];
