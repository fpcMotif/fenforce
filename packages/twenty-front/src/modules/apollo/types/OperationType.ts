export const OperationType = {
  Query: 'query',
  Mutation: 'mutation',
  Subscription: 'subscription',
  Error: 'error',
} as const;

export type OperationType = (typeof OperationType)[keyof typeof OperationType];
