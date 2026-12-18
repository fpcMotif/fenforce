export const TooltipDelay = {
  noDelay: 0,
  shortDelay: 300,
  mediumDelay: 500,
  longDelay: 1000,
} as const;

export type TooltipDelay = (typeof TooltipDelay)[keyof typeof TooltipDelay];
