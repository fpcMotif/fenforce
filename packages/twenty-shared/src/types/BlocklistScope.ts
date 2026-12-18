export const BlocklistScope = {
  WORKSPACE_MEMBER: 'WORKSPACE_MEMBER',
  WORKSPACE: 'WORKSPACE',
} as const;

export type BlocklistScope =
  (typeof BlocklistScope)[keyof typeof BlocklistScope];
