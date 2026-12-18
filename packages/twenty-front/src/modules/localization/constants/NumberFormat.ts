export const NumberFormat = {
  SYSTEM: 'SYSTEM',
  COMMAS_AND_DOT: 'COMMAS_AND_DOT',
  SPACES_AND_COMMA: 'SPACES_AND_COMMA',
  DOTS_AND_COMMA: 'DOTS_AND_COMMA',
  APOSTROPHE_AND_DOT: 'APOSTROPHE_AND_DOT',
} as const;

export type NumberFormat = (typeof NumberFormat)[keyof typeof NumberFormat];
