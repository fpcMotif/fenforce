export const StandardFolder = {
  INBOX: 'inbox',
  DRAFTS: 'drafts',
  SENT: 'sent',
  TRASH: 'trash',
  JUNK: 'junk',
} as const;

export type StandardFolder =
  (typeof StandardFolder)[keyof typeof StandardFolder];
