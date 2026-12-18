export const TimeFormat = {
  SYSTEM: 'SYSTEM',
  HOUR_24: 'HH:mm',
  HOUR_12: 'h:mm aa',
} as const;

export type TimeFormat = (typeof TimeFormat)[keyof typeof TimeFormat];
