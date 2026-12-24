import { salesDate, salesRequire } from './salesValidation';

const DAY_IN_MILLISECONDS = 86_400_000;
// The date line's far side: a date can already be today there while UTC lags.
const FURTHEST_AHEAD_OFFSET_IN_MILLISECONDS = 14 * 3_600_000;

const toTimestamp = (date: string) => Date.parse(`${date}T00:00:00.000Z`);

const toDate = (timestamp: number) =>
  new Date(timestamp).toISOString().slice(0, 10);

export const addDays = (date: string, days: number) =>
  toDate(toTimestamp(date) + days * DAY_IN_MILLISECONDS);

export const daysBetween = (from: string, to: string) =>
  Math.round((toTimestamp(to) - toTimestamp(from)) / DAY_IN_MILLISECONDS);

export const latestDate = (dates: string[]) =>
  dates.reduce((latest, date) => (date > latest ? date : latest));

export const latestLocalDate = (now: number) =>
  toDate(now + FURTHEST_AHEAD_OFFSET_IN_MILLISECONDS);

export const requirePastDate = (date: string, latestAllowedDate: string) => {
  salesDate(date);
  salesRequire(date <= latestAllowedDate, 'SHIPMENT_DATE_IN_FUTURE');
};
