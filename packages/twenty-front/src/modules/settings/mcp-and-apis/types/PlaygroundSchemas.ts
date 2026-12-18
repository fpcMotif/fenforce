export const PlaygroundSchemas = {
  METADATA: 'metadata',
  CORE: 'core',
} as const;

export type PlaygroundSchemas =
  (typeof PlaygroundSchemas)[keyof typeof PlaygroundSchemas];
