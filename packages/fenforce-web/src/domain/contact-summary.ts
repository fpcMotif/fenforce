import type { Value } from 'convex/values';
import type { Option } from 'effect';
import { Schema } from 'effect';
import { decodeConvexPage } from './convex-page.ts';

export const LINKED_CONTACTS_PAGE_SIZE = 10;

export const ContactSummarySchema = Schema.Struct({
  _id: Schema.String,
  accountId: Schema.String,
  lastName: Schema.String,
  email: Schema.NullOr(Schema.String),
});

export type ContactSummary = typeof ContactSummarySchema.Type;

export const ContactSummaryPageSchema = Schema.Struct({
  items: Schema.Array(ContactSummarySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type ContactSummaryPage = typeof ContactSummaryPageSchema.Type;

export const decodeContactSummaryPage = (
  raw: Value | null | undefined,
): Option.Option<ContactSummaryPage> =>
  decodeConvexPage(ContactSummarySchema, raw);
