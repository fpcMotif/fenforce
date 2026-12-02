// traits-ignore-file represent-missing-lookups-explicitly: Contact domain schemas mirror Convex nullable record fields and optional cursors.
// traits-ignore-file tag-each-failure-reason: ContactActionError carries typed ContactFailureCode literals with diagnostic reason text.
import { isNonEmptyString, isNull, isUndefined } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Data, Option, Schema } from 'effect';
import { decodeConvexPage } from './convex-page.ts';

export const CONTACT_LAST_NAME_MAX_LENGTH = 100;
export const CONTACT_EMAIL_MAX_LENGTH = 254;
export const CONTACT_PAGE_SIZE = 25;
export const CONTACT_HISTORY_PAGE_SIZE = 10;

const WHITESPACE_REGEX = /\s/u;

const ContactPermissionsSchema = Schema.Struct({
  canUpdate: Schema.Boolean,
  canTrash: Schema.Boolean,
  canRestore: Schema.Boolean,
});

export const ContactRecordSchema = Schema.Struct({
  _id: Schema.String,
  workspaceId: Schema.String,
  accountId: Schema.String,
  accountName: Schema.String,
  lastName: Schema.String,
  email: Schema.NullOr(Schema.String),
  revision: Schema.Finite,
  createdBy: Schema.String,
  createdByName: Schema.String,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
  deletedAt: Schema.NullOr(Schema.Finite),
  permissions: ContactPermissionsSchema,
});

export type ContactRecord = typeof ContactRecordSchema.Type;

export const ContactListPageSchema = Schema.Struct({
  items: Schema.Array(ContactRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type ContactListPage = typeof ContactListPageSchema.Type;

const ContactHistoryAccountSchema = Schema.Union([
  Schema.Struct({
    restricted: Schema.Literal(false),
    accountId: Schema.String,
    accountName: Schema.String,
  }),
  Schema.Struct({
    restricted: Schema.Literal(true),
  }),
]);

const ContactHistoryValuesSchema = Schema.Struct({
  account: ContactHistoryAccountSchema,
  lastName: Schema.String,
  email: Schema.NullOr(Schema.String),
  revision: Schema.Finite,
  deletedAt: Schema.NullOr(Schema.Finite),
});

export const ContactHistoryEntrySchema = Schema.Struct({
  _id: Schema.String,
  contactId: Schema.String,
  actorId: Schema.String,
  actorName: Schema.String,
  timestamp: Schema.Finite,
  before: Schema.NullOr(ContactHistoryValuesSchema),
  after: ContactHistoryValuesSchema,
});

export type ContactHistoryEntry = typeof ContactHistoryEntrySchema.Type;

export const ContactHistoryPageSchema = Schema.Struct({
  items: Schema.Array(ContactHistoryEntrySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type ContactHistoryPage = typeof ContactHistoryPageSchema.Type;

export const ContactLifecycleResultSchema = Schema.Struct({
  revision: Schema.Finite,
  changed: Schema.Boolean,
});

export type ContactLifecycleResult = typeof ContactLifecycleResultSchema.Type;

export const ContactFailureCodeSchema = Schema.Literals([
  'INVALID_CONTACT_LAST_NAME',
  'INVALID_CONTACT_EMAIL',
  'INVALID_CONTACT_SEARCH',
  'INVALID_CONTACT_CURSOR',
  'CONTACT_CHANGED',
  'CONTACT_NOT_FOUND',
  'COMPANY_NOT_FOUND',
  'ACCOUNT_FILTER_UNAVAILABLE',
  'INVALID_CONTACT_ID',
  'INVALID_CONTACT_PAGE',
  'FORBIDDEN',
  'UNKNOWN',
]);

export type ContactFailureCode = typeof ContactFailureCodeSchema.Type;

export const WatchContactUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    contact: Schema.NullOr(ContactRecordSchema),
  }),
  Schema.TaggedStruct('Failed', {
    code: ContactFailureCodeSchema,
  }),
]).pipe(Schema.toTaggedUnion('_tag'));

export type WatchContactUpdate = typeof WatchContactUpdateSchema.Type;

export const WatchContactTrashUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    page: ContactListPageSchema,
  }),
  Schema.TaggedStruct('Failed', {
    code: ContactFailureCodeSchema,
  }),
]).pipe(Schema.toTaggedUnion('_tag'));

export type WatchContactTrashUpdate = typeof WatchContactTrashUpdateSchema.Type;

export class ContactActionError extends Data.TaggedError('ContactActionError')<{
  readonly code: ContactFailureCode;
  readonly reason: string;
}> {}

export const validateContactLastName = (
  rawLastName: string,
): Option.Option<string> => {
  const trimmed = rawLastName.trim();

  if (
    !isNonEmptyString(trimmed) ||
    trimmed.length > CONTACT_LAST_NAME_MAX_LENGTH
  ) {
    return Option.none();
  }

  return Option.some(trimmed);
};

const isEmailDomain = (domain: string): boolean => {
  const dot = domain.indexOf('.');

  return dot > 0 && domain.lastIndexOf('.') < domain.length - 1;
};

const isValidEmailAddress = (email: string): boolean => {
  if (email.length > CONTACT_EMAIL_MAX_LENGTH || WHITESPACE_REGEX.test(email)) {
    return false;
  }

  const parts = email.split('@');
  const [local = '', domain = ''] = parts;

  return parts.length === 2 && local.length > 0 && isEmailDomain(domain);
};

export const validateContactEmail = (
  rawEmail: string | null | undefined,
): Option.Option<string | null> => {
  if (isNull(rawEmail) || isUndefined(rawEmail)) {
    return Option.some(null);
  }

  const trimmed = rawEmail.trim();

  if (!isNonEmptyString(trimmed)) {
    return Option.some(null);
  }

  return isValidEmailAddress(trimmed) ? Option.some(trimmed) : Option.none();
};

export const validateContactSearch = (
  rawSearch: string,
): Option.Option<string> => {
  const trimmed = rawSearch.trim();

  if (trimmed.length > CONTACT_LAST_NAME_MAX_LENGTH) {
    return Option.none();
  }

  return Option.some(trimmed);
};

export const isMalformedConvexIdError = (error: {
  readonly code?: string | undefined;
  readonly message: string;
}): boolean =>
  error.message.includes('ArgumentValidationError') ||
  error.message.includes('Validator error') ||
  error.message.includes('Unable to decode ID') ||
  error.message.includes('Invalid argument');

export const isUnavailableAccountFilterError = (error: {
  readonly code?: string | undefined;
  readonly message: string;
}): boolean =>
  error.code === 'COMPANY_NOT_FOUND' || isMalformedConvexIdError(error);

export const decodeContactRecord = (
  raw: Value | null | undefined,
): Option.Option<ContactRecord | null> => {
  if (isNull(raw)) {
    return Option.some(null);
  }

  return Schema.decodeUnknownOption(ContactRecordSchema)(raw);
};

export const decodeContactListPage = (
  raw: Value | null | undefined,
): Option.Option<ContactListPage> => decodeConvexPage(ContactRecordSchema, raw);

export const decodeContactHistoryPage = (
  raw: Value | null | undefined,
): Option.Option<ContactHistoryPage> =>
  decodeConvexPage(ContactHistoryEntrySchema, raw);

export const decodeContactLifecycleResult = (
  raw: Value | null | undefined,
): Option.Option<ContactLifecycleResult> =>
  Schema.decodeUnknownOption(ContactLifecycleResultSchema)(raw);
