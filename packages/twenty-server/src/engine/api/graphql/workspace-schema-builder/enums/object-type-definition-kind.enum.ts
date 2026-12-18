export const ObjectTypeDefinitionKind = {
  GroupByConnection: 'GroupByConnection',
  Connection: 'Connection',
  Edge: 'Edge',
  Plain: '',
} as const;

export type ObjectTypeDefinitionKind =
  (typeof ObjectTypeDefinitionKind)[keyof typeof ObjectTypeDefinitionKind];
