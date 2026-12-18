export const MessageDirection = {
  INCOMING: 'INCOMING',
  OUTGOING: 'OUTGOING',
} as const;

export type MessageDirection =
  (typeof MessageDirection)[keyof typeof MessageDirection];
