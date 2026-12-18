export const FieldMetadataSettingsOnClickAction = {
  COPY: 'COPY',
  OPEN_LINK: 'OPEN_LINK',
  OPEN_IN_APP: 'OPEN_IN_APP',
} as const;

export type FieldMetadataSettingsOnClickAction =
  (typeof FieldMetadataSettingsOnClickAction)[keyof typeof FieldMetadataSettingsOnClickAction];

export type FieldMetadataMultiItemSettings = {
  maxNumberOfValues?: number;
  clickAction?: FieldMetadataSettingsOnClickAction;
};
