export const StorageDriverType = {
  S_3: 'S_3',
  LOCAL: 'LOCAL',
} as const;

export type StorageDriverType =
  (typeof StorageDriverType)[keyof typeof StorageDriverType];
