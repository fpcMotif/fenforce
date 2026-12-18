export const DateFormat = {
  SYSTEM: 'SYSTEM',
  MONTH_FIRST: 'MMM d, yyyy', // US
  DAY_FIRST: 'd MMM, yyyy', // UK
  YEAR_FIRST: 'yyyy MMM d',
} as const;

export type DateFormat = (typeof DateFormat)[keyof typeof DateFormat];
