import { isNonEmptyString, isNull, isUndefined } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Data, Option, Schema } from 'effect';
import { decodeConvexPage } from './convex-page.ts';

export const TASK_TITLE_MAX_LENGTH = 200;
export const NOTE_BODY_MAX_LENGTH = 10_000;
export const ACCOUNT_ACTIVITIES_PAGE_SIZE = 20;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/u;

const AccountActivityKindSchema = Schema.Literals(['task', 'note']);

export const AccountTaskStatusSchema = Schema.Literals(['open', 'done']);

export type AccountTaskStatus = typeof AccountTaskStatusSchema.Type;

export const ACTIVITY_COMMON_FIELDS = {
  _id: Schema.String,
  workspaceId: Schema.String,
  kind: AccountActivityKindSchema,
  title: Schema.NullOr(Schema.String),
  dueDate: Schema.NullOr(Schema.String),
  status: Schema.NullOr(AccountTaskStatusSchema),
  body: Schema.NullOr(Schema.String),
  createdBy: Schema.String,
  createdByName: Schema.String,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
};

export const AccountActivitySchema = Schema.Struct({
  ...ACTIVITY_COMMON_FIELDS,
  companyId: Schema.String,
});

const AccountActivityPageSchema = Schema.Struct({
  items: Schema.Array(AccountActivitySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type AccountActivityPage = typeof AccountActivityPageSchema.Type;

export const AccountActivityFailureCodeSchema = Schema.Literals([
  'INVALID_TASK_TITLE',
  'INVALID_NOTE_BODY',
  'INVALID_DUE_DATE',
  'COMPANY_NOT_FOUND',
  'ACTIVITY_NOT_FOUND',
  'INVALID_ACTIVITY_PAGE',
  'FORBIDDEN',
  'UNKNOWN',
]);

export type AccountActivityFailureCode =
  typeof AccountActivityFailureCodeSchema.Type;

export const WatchAccountActivitiesUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    page: AccountActivityPageSchema,
  }),
  Schema.TaggedStruct('Failed', {
    code: AccountActivityFailureCodeSchema,
  }),
]);

export type WatchAccountActivitiesUpdate =
  typeof WatchAccountActivitiesUpdateSchema.Type;

export class AccountActivityError extends Data.TaggedError(
  'AccountActivityError',
)<{
  readonly code: AccountActivityFailureCode;
  readonly reason: string;
}> {}

export const validateTaskTitle = (rawTitle: string): Option.Option<string> => {
  const trimmed = rawTitle.trim();

  if (!isNonEmptyString(trimmed) || trimmed.length > TASK_TITLE_MAX_LENGTH) {
    return Option.none();
  }

  return Option.some(trimmed);
};

export const validateNoteBody = (rawBody: string): Option.Option<string> => {
  const trimmed = rawBody.trim();

  if (!isNonEmptyString(trimmed) || trimmed.length > NOTE_BODY_MAX_LENGTH) {
    return Option.none();
  }

  return Option.some(trimmed);
};

const isValidIsoCalendarDate = (dateText: string): boolean => {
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

export const validateDueDate = (
  rawDate: string | null | undefined,
): Option.Option<string | null> => {
  if (isNull(rawDate) || isUndefined(rawDate)) {
    return Option.some(null);
  }

  const trimmed = rawDate.trim();

  if (!isNonEmptyString(trimmed)) {
    return Option.some(null);
  }

  return isValidIsoCalendarDate(trimmed) ? Option.some(trimmed) : Option.none();
};

export const decodeAccountActivityPage = (
  raw: Value | null | undefined,
): Option.Option<AccountActivityPage> =>
  decodeConvexPage(AccountActivitySchema, raw);
