// traits-ignore-file tag-each-failure-reason: ContactActivityError carries typed ContactActivityFailureCode literals with diagnostic reason text.
import type { Value } from 'convex/values';
import type { Option } from 'effect';
import { Data, Schema } from 'effect';
import { ACTIVITY_COMMON_FIELDS } from './account-activity.ts';
import { decodeConvexPage } from './convex-page.ts';

export const CONTACT_ACTIVITIES_PAGE_SIZE = 20;

export const ContactActivitySchema = Schema.Struct({
  ...ACTIVITY_COMMON_FIELDS,
  contactId: Schema.String,
});

const ContactActivityPageSchema = Schema.Struct({
  items: Schema.Array(ContactActivitySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type ContactActivityPage = typeof ContactActivityPageSchema.Type;

export const ContactActivityFailureCodeSchema = Schema.Literals([
  'INVALID_TASK_TITLE',
  'INVALID_NOTE_BODY',
  'INVALID_DUE_DATE',
  'CONTACT_NOT_FOUND',
  'ACTIVITY_NOT_FOUND',
  'INVALID_ACTIVITY_PAGE',
  'FORBIDDEN',
  'UNKNOWN',
]);

export type ContactActivityFailureCode =
  typeof ContactActivityFailureCodeSchema.Type;

export const WatchContactActivitiesUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    page: ContactActivityPageSchema,
  }),
  Schema.TaggedStruct('Failed', {
    code: ContactActivityFailureCodeSchema,
  }),
]);

export type WatchContactActivitiesUpdate =
  typeof WatchContactActivitiesUpdateSchema.Type;

export class ContactActivityError extends Data.TaggedError(
  'ContactActivityError',
)<{
  readonly code: ContactActivityFailureCode;
  readonly reason: string;
}> {}

export const decodeContactActivityPage = (
  raw: Value | null | undefined,
): Option.Option<ContactActivityPage> =>
  decodeConvexPage(ContactActivitySchema, raw);
