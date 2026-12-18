export const MetadataSideEffectExceptionCode = {
  RESERVED_SYSTEM_UNIVERSAL_IDENTIFIER: 'RESERVED_SYSTEM_UNIVERSAL_IDENTIFIER',
  SIDE_EFFECT_PARENT_METADATA_NOT_FOUND:
    'SIDE_EFFECT_PARENT_METADATA_NOT_FOUND',
} as const;

export type MetadataSideEffectExceptionCode =
  (typeof MetadataSideEffectExceptionCode)[keyof typeof MetadataSideEffectExceptionCode];
