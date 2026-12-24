import { ConvexError } from 'convex/values';

const DAY_IN_MILLISECONDS = 86_400_000;

const toTimestamp = (date: string) => Date.parse(`${date}T00:00:00.000Z`);

const toDate = (timestamp: number) =>
  new Date(timestamp).toISOString().slice(0, 10);

export const requireDate = (date: string) => {
  const timestamp = toTimestamp(date);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(timestamp) ||
    toDate(timestamp) !== date
  ) {
    throw new ConvexError('INVALID_DATE');
  }

  return date;
};

export const addDays = (date: string, days: number) =>
  toDate(toTimestamp(date) + days * DAY_IN_MILLISECONDS);

export const daysBetween = (from: string, to: string) =>
  Math.round((toTimestamp(to) - toTimestamp(from)) / DAY_IN_MILLISECONDS);

export const earliestDate = (first: string, second: string) =>
  first < second ? first : second;

// Offices ahead of UTC can already be on the next calendar day.
export const requirePastDate = (date: string, now: number) => {
  if (requireDate(date) > toDate(now + DAY_IN_MILLISECONDS)) {
    throw new ConvexError('DATE_IN_FUTURE');
  }

  return date;
};
