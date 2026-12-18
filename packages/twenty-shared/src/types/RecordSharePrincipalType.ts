export const RecordSharePrincipalType = {
  EVERYONE: 'EVERYONE',
  WORKSPACE_MEMBER: 'WORKSPACE_MEMBER',
  ROLE: 'ROLE',
} as const;

export type RecordSharePrincipalType =
  (typeof RecordSharePrincipalType)[keyof typeof RecordSharePrincipalType];
