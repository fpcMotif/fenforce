export const NodeEnvironment = {
  TEST: 'test',
  DEVELOPMENT: 'development',
  PRODUCTION: 'production',
} as const;

export type NodeEnvironment =
  (typeof NodeEnvironment)[keyof typeof NodeEnvironment];
