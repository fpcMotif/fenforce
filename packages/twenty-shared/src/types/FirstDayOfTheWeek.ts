export const FirstDayOfTheWeek = {
  MONDAY: 'MONDAY',
  SUNDAY: 'SUNDAY',
  SATURDAY: 'SATURDAY',
} as const;

export type FirstDayOfTheWeek =
  (typeof FirstDayOfTheWeek)[keyof typeof FirstDayOfTheWeek];
