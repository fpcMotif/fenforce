export const GqlInputTypeDefinitionKind = {
  Create: 'Create',
  Update: 'Update',
  Filter: 'Filter',
  OrderBy: 'OrderBy',
  GroupBy: 'GroupBy',
  OrderByWithGroupBy: 'OrderByWithGroupBy',
} as const;

export type GqlInputTypeDefinitionKind =
  (typeof GqlInputTypeDefinitionKind)[keyof typeof GqlInputTypeDefinitionKind];
