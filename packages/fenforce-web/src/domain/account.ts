// traits-ignore-file represent-missing-lookups-explicitly: Account domain schemas mirror Convex nullable record fields and optional cursors.
// traits-ignore-file tag-each-failure-reason: AccountActionError carries typed AccountFailureCode literals with diagnostic reason text.
// traits-ignore-file separate-top-level-definitions: Top-level declarations already have blank-line separation enforced by oxfmt.
import { isNonEmptyString, isNull } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Array, Data, Option, pipe, Schema } from 'effect';
import { decodeConvexPage } from './convex-page.ts';

export const ACCOUNT_PAGE_SIZE = 25;

export const ACCOUNT_HISTORY_PAGE_SIZE = 10;

export const ACCOUNT_OWNERS_PAGE_SIZE = 50;

export const ACCOUNT_NAME_MAX_LENGTH = 200;

export const ACCOUNT_INDUSTRY_OPTIONS = ['services', 'manufacturing'] as const;

export const AccountIndustrySchema = Schema.Literals([
  'services',
  'manufacturing',
]);

export type AccountIndustry = typeof AccountIndustrySchema.Type;

const SecondaryLinkSchema = Schema.Struct({
  url: Schema.String,
  label: Schema.String,
});

export const AccountDomainNameSchema = Schema.Struct({
  primaryLinkUrl: Schema.String,
  primaryLinkLabel: Schema.String,
  secondaryLinks: Schema.Array(SecondaryLinkSchema),
});

export type AccountDomainName = typeof AccountDomainNameSchema.Type;

export const AccountPermissionsSchema = Schema.Struct({
  canUpdate: Schema.Boolean,
  canReassign: Schema.Boolean,
  canTrash: Schema.Boolean,
});

export const AccountRecordSchema = Schema.Struct({
  _id: Schema.String,
  workspaceId: Schema.String,
  revision: Schema.Finite,
  name: Schema.String,
  industry: Schema.NullOr(AccountIndustrySchema),
  domainName: AccountDomainNameSchema,
  accountOwnerId: Schema.NullOr(Schema.String),
  accountOwnerName: Schema.NullOr(Schema.String),
  createdBy: Schema.String,
  createdByName: Schema.String,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
  deletedAt: Schema.NullOr(Schema.Finite),
  permissions: AccountPermissionsSchema,
});

export type AccountRecord = typeof AccountRecordSchema.Type;

export const AccountListPageSchema = Schema.Struct({
  items: Schema.Array(AccountRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type AccountListPage = typeof AccountListPageSchema.Type;

const AccountSnapshotSchema = Schema.Struct({
  name: Schema.String,
  industry: Schema.NullOr(AccountIndustrySchema),
  accountOwnerId: Schema.NullOr(Schema.String),
  domainName: AccountDomainNameSchema,
  revision: Schema.Finite,
  deletedAt: Schema.NullOr(Schema.Finite),
});

export type AccountSnapshot = typeof AccountSnapshotSchema.Type;

export const AccountHistoryEntrySchema = Schema.Struct({
  _id: Schema.String,
  actorId: Schema.String,
  actorName: Schema.String,
  beforeOwnerName: Schema.NullOr(Schema.String),
  afterOwnerName: Schema.NullOr(Schema.String),
  timestamp: Schema.Finite,
  before: Schema.NullOr(AccountSnapshotSchema),
  after: AccountSnapshotSchema,
});

export type AccountHistoryEntry = typeof AccountHistoryEntrySchema.Type;

export const AccountHistoryPageSchema = Schema.Struct({
  items: Schema.Array(AccountHistoryEntrySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type AccountHistoryPage = typeof AccountHistoryPageSchema.Type;

export const AccountLifecycleResultSchema = Schema.Struct({
  revision: Schema.Finite,
  changed: Schema.Boolean,
});

export type AccountLifecycleResult = typeof AccountLifecycleResultSchema.Type;

export const EligibleOwnerSchema = Schema.Struct({
  memberId: Schema.String,
  displayName: Schema.String,
});

export type EligibleOwner = typeof EligibleOwnerSchema.Type;

export const EligibleOwnerListPageSchema = Schema.Struct({
  items: Schema.Array(EligibleOwnerSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type EligibleOwnerListPage = typeof EligibleOwnerListPageSchema.Type;

export const SelectedAccountSchema = Schema.Struct({
  accountId: Schema.String,
  accountName: Schema.NullOr(Schema.String),
});

export type SelectedAccount = typeof SelectedAccountSchema.Type;

export const AccountFailureCodeSchema = Schema.Literals([
  'OWNER_FILTER_UNAVAILABLE',
  'INVALID_COMPANY_NAME',
  'INVALID_DOMAIN_NAME',
  'INVALID_ACCOUNT_OWNER',
  'COMPANY_CHANGED',
  'COMPANY_NOT_FOUND',
  'FORBIDDEN',
  'INVALID_ACCOUNT_PAGE',
  'INVALID_ACCOUNT_ID',
  'UNKNOWN',
]);

export type AccountFailureCode = typeof AccountFailureCodeSchema.Type;

export const WatchAccountUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    account: Schema.NullOr(AccountRecordSchema),
  }),
  Schema.TaggedStruct('Failed', {
    code: AccountFailureCodeSchema,
  }),
]).pipe(Schema.toTaggedUnion('_tag'));

export type WatchAccountUpdate = typeof WatchAccountUpdateSchema.Type;

export const WatchTrashUpdateSchema = Schema.Union([
  Schema.TaggedStruct('Loaded', {
    page: AccountListPageSchema,
  }),
  Schema.TaggedStruct('Failed', {
    code: AccountFailureCodeSchema,
  }),
]).pipe(Schema.toTaggedUnion('_tag'));

export type WatchTrashUpdate = typeof WatchTrashUpdateSchema.Type;

export class AccountActionError extends Data.TaggedError('AccountActionError')<{
  readonly code: AccountFailureCode;
  readonly reason: string;
}> {}

const SCHEME_PREFIX_REGEX = /^[a-z][a-z0-9+.-]*:\/\//iu;
const SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:/iu;
const PATH_SEPARATOR_REGEX = /[/\\?#]/u;
const USER_INFO_PREFIX_REGEX = /^.*@/u;
const PORT_SUFFIX_REGEX = /:\d+$/u;

const HOSTNAME_REGEX =
  /^(?:(?:(?!-))(?:xn--|_)?[a-z0-9-]{0,61}[a-z0-9]\.){1,10}(?:xn--)?(?:[a-z0-9][a-z0-9-]{0,60}|[a-z0-9-]{1,30}\.[a-z]{2,})$/u;

const IPV4_ADDRESS_REGEX = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/u;
const NUMERIC_HOST_REGEX = /^\d+(?:\/[a-zA-Z]*)?$/u;
const HTTP_PREFIXES = ['http://', 'https://', 'HTTP://', 'HTTPS://'] as const;

export const isAccountIndustry = (value: string): value is AccountIndustry =>
  value === 'services' || value === 'manufacturing';

export const validateAccountName = (rawName: string): Option.Option<string> => {
  const trimmed = rawName.trim();

  if (!isNonEmptyString(trimmed) || trimmed.length > ACCOUNT_NAME_MAX_LENGTH) {
    return Option.none();
  }

  return Option.some(trimmed);
};

const stripWwwAndDots = (host: string): string => {
  const labels = host.split('.');

  while (Array.isArrayNonEmpty(labels) && labels.at(-1) === '') {
    labels.pop();
  }

  while (labels[0] === 'www') {
    labels.shift();
  }

  return labels.join('.');
};

const toPunycodeHost = (host: string): string => {
  try {
    return new URL(`https://${host}`).hostname;
  } catch {
    return host;
  }
};

const normalizeDomainHost = (value: string): string => {
  const withoutScheme = value.trim().replace(SCHEME_PREFIX_REGEX, '');
  const [rawHost = ''] = withoutScheme.split(PATH_SEPARATOR_REGEX);

  const cleaned = rawHost
    .replace(USER_INFO_PREFIX_REGEX, '')
    .replace(PORT_SUFFIX_REGEX, '')
    .toLowerCase();

  return toPunycodeHost(stripWwwAndDots(cleaned));
};

const isValidRawLink = (value: string): boolean => {
  const input = value.trim();

  const hasHttpPrefix = pipe(
    HTTP_PREFIXES,
    Array.some((prefix) => input.startsWith(prefix)),
  );

  const absoluteUrl = hasHttpPrefix ? input : `https://${input}`;

  const withoutProtocol = absoluteUrl
    .replace('https://', '')
    .replace('http://', '')
    .replace('HTTPS://', '')
    .replace('HTTP://', '');

  if (NUMERIC_HOST_REGEX.test(withoutProtocol)) {
    return false;
  }

  try {
    const { hostname } = new URL(absoluteUrl);

    return (
      HOSTNAME_REGEX.test(hostname) ||
      IPV4_ADDRESS_REGEX.test(hostname) ||
      hostname === 'localhost'
    );
  } catch {
    return false;
  }
};

export const toSafeDomainHref = (rawUrl: string): string | null => {
  const trimmed = rawUrl.trim();

  if (!isNonEmptyString(trimmed)) {
    return null;
  }

  const candidate = SCHEME_REGEX.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);

    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.href
      : null;
  } catch {
    return null;
  }
};

export const validateAccountDomain = (
  rawDomain: string,
): Option.Option<string> => {
  const trimmed = rawDomain.trim();

  if (!isNonEmptyString(trimmed)) {
    return Option.some('');
  }

  const domain = normalizeDomainHost(trimmed);

  if (
    !HOSTNAME_REGEX.test(domain) ||
    IPV4_ADDRESS_REGEX.test(domain) ||
    !isValidRawLink(trimmed)
  ) {
    return Option.none();
  }

  return Option.some(domain);
};

export const validateSelectedAccount = (
  value: SelectedAccount | null,
  required: boolean,
): boolean => {
  if (isNull(value)) {
    return !required;
  }

  return isNonEmptyString(value.accountId);
};

export const isUnavailableOwnerFilterError = (error: {
  readonly code?: string | undefined;
  readonly message: string;
}): boolean =>
  error.code === 'FORBIDDEN' ||
  (error.message.includes('ArgumentValidationError') &&
    error.message.includes('ownerId'));

export const decodeAccountRecord = (
  raw: Value | null | undefined,
): Option.Option<AccountRecord | null> => {
  if (isNull(raw)) {
    return Option.some(null);
  }

  return Schema.decodeUnknownOption(AccountRecordSchema)(raw);
};

export const decodeAccountListPage = (
  raw: Value | null | undefined,
): Option.Option<AccountListPage> => decodeConvexPage(AccountRecordSchema, raw);

export const decodeAccountHistoryPage = (
  raw: Value | null | undefined,
): Option.Option<AccountHistoryPage> =>
  decodeConvexPage(AccountHistoryEntrySchema, raw);

export const decodeEligibleOwnerListPage = (
  raw: Value | null | undefined,
): Option.Option<EligibleOwnerListPage> =>
  decodeConvexPage(EligibleOwnerSchema, raw);

export const decodeAccountLifecycleResult = (
  raw: Value | null | undefined,
): Option.Option<AccountLifecycleResult> =>
  Schema.decodeUnknownOption(AccountLifecycleResultSchema)(raw);
