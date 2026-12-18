export const PlaygroundTypes = {
  GRAPHQL: 'graphql',
  REST: 'rest',
} as const;

export type PlaygroundTypes =
  (typeof PlaygroundTypes)[keyof typeof PlaygroundTypes];
