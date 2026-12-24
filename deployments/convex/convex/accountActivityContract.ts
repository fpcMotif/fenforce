import { ConvexError, v } from 'convex/values';

export const TASK_TITLE_MAX_LENGTH = 200;
export const NOTE_BODY_MAX_LENGTH = 10000;

export const activityKindValidator = v.union(
  v.literal('task'),
  v.literal('note'),
);

export const taskStatusValidator = v.union(
  v.literal('open'),
  v.literal('done'),
);

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isValidCalendarDate = (dateText: string): boolean => {
  if (!ISO_DATE_REGEX.test(dateText)) {
    return false;
  }

  const [year, month, day] = dateText.split('-').map(Number);

  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

export const normalizeTaskTitle = (value: string): string => {
  const title = value.trim();

  if (title.length === 0 || title.length > TASK_TITLE_MAX_LENGTH) {
    throw new ConvexError('INVALID_TASK_TITLE');
  }

  return title;
};

export const normalizeNoteBody = (value: string): string => {
  const body = value.trim();

  if (body.length === 0 || body.length > NOTE_BODY_MAX_LENGTH) {
    throw new ConvexError('INVALID_NOTE_BODY');
  }

  return body;
};

export const normalizeDueDate = (
  value: string | null | undefined,
): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return null;
  }

  if (!isValidCalendarDate(trimmed)) {
    throw new ConvexError('INVALID_DUE_DATE');
  }

  return trimmed;
};
