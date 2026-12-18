export const GenericDropdownContentWidth = {
  Narrow: 160,
  Medium: 200,
  Large: 240,
  ExtraLarge: 320,
} as const;

export type GenericDropdownContentWidth =
  (typeof GenericDropdownContentWidth)[keyof typeof GenericDropdownContentWidth];
