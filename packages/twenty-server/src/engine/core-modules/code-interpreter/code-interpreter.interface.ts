export const CodeInterpreterDriverType = {
  LOCAL: 'LOCAL',
  E_2_B: 'E_2_B',
  DISABLED: 'DISABLED',
} as const;

export type CodeInterpreterDriverType =
  (typeof CodeInterpreterDriverType)[keyof typeof CodeInterpreterDriverType];
