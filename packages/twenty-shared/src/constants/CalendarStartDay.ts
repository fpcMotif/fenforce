export const CalendarStartDay = {
  SYSTEM: 7,
  SUNDAY: 0,
  MONDAY: 1,
  SATURDAY: 6,
} as const;

export type CalendarStartDay =
  (typeof CalendarStartDay)[keyof typeof CalendarStartDay];
