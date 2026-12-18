export const CacheStorageType = {
  Memory: 'memory',
  Redis: 'redis',
} as const;

export type CacheStorageType =
  (typeof CacheStorageType)[keyof typeof CacheStorageType];
