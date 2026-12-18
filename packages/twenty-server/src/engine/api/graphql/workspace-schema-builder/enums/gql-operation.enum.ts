export const GqlOperation = {
  Query: 'Query',
  Mutation: 'Mutation',
  Subscription: 'Subscription',
} as const;

export type GqlOperation = (typeof GqlOperation)[keyof typeof GqlOperation];
