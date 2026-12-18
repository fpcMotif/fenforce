export const MessageFolderName = {
  INBOX: 'inbox',
  SENT_ITEMS: 'sentItems',
} as const;

export type MessageFolderName =
  (typeof MessageFolderName)[keyof typeof MessageFolderName];
