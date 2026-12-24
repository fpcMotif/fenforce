// traits-ignore-file represent-missing-lookups-explicitly: Query and saved-view schemas decode Convex and URL null wire values directly.
// traits-ignore-file tag-each-failure-reason: AccountViewError carries typed AccountViewFailureCode literals with diagnostic reason text.
import { isNonEmptyString, isNull, isUndefined } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Data, Option, Schema } from 'effect';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import { ACCOUNT_NAME_MAX_LENGTH, AccountIndustrySchema } from './account.ts';
import { decodeConvexPage } from './convex-page.ts';

export const NO_INDUSTRY_SEARCH_VALUE = 'none';

export const ACCOUNT_VIEW_PAGE_SIZE = 25;

export const ACCOUNT_VIEW_NAME_MAX_LENGTH = 100;

export const ACCOUNT_VIEW_COLUMNS = [
  'account.name',
  'account.industry',
  'account.owner',
] as const;

export const AccountSortDirectionSchema = Schema.Literals(['asc', 'desc']);

export type AccountSortDirection = typeof AccountSortDirectionSchema.Type;

export const AccountIndustrySearchSchema = Schema.Literals([
  'services',
  'manufacturing',
  'none',
]);

export type AccountIndustrySearch = typeof AccountIndustrySearchSchema.Type;

export const AccountIndustryFilterSchema = Schema.Literals([
  'all',
  'services',
  'manufacturing',
  'none',
]);

export type AccountIndustryFilter = typeof AccountIndustryFilterSchema.Type;

export const COMPANIES_SEARCH_FIELDS = {
  workspace: Schema.optional(Schema.String),
  q: Schema.optional(Schema.String),
  industry: Schema.optional(AccountIndustrySearchSchema),
  owner: Schema.optional(Schema.String),
  sort: Schema.optional(AccountSortDirectionSchema),
  view: Schema.optional(Schema.String),
};

export const CompaniesRouteSearchSchema = Schema.Struct(
  COMPANIES_SEARCH_FIELDS,
);

export type CompaniesRouteSearch = typeof CompaniesRouteSearchSchema.Type;

export const AccountListQuerySchema = Schema.Struct({
  search: Schema.String,
  industry: AccountIndustryFilterSchema,
  ownerId: Schema.NullOr(Schema.String),
  sortDirection: AccountSortDirectionSchema,
});

export type AccountListQuery = typeof AccountListQuerySchema.Type;

export const DEFAULT_ACCOUNT_LIST_QUERY: AccountListQuery = {
  search: '',
  industry: 'all',
  ownerId: null,
  sortDirection: 'asc',
};

export const AccountViewScopeSchema = Schema.Literals(['private', 'workspace']);

export type AccountViewScope = typeof AccountViewScopeSchema.Type;

export const AccountViewColumnSchema = Schema.Literals([
  'account.name',
  'account.owner',
  'account.industry',
]);

export const AccountViewConfigurationSchema = Schema.Struct({
  columns: Schema.Array(AccountViewColumnSchema),
  search: Schema.String,
  filters: Schema.Struct({
    industry: Schema.optional(Schema.NullOr(AccountIndustrySchema)),
    ownerId: Schema.optional(Schema.String),
  }),
  sort: Schema.Struct({
    field: Schema.Literal('account.name'),
    direction: AccountSortDirectionSchema,
  }),
});

export type AccountViewConfiguration =
  typeof AccountViewConfigurationSchema.Type;

export const AccountViewRecordSchema = Schema.Struct({
  _id: Schema.String,
  name: Schema.String,
  scope: AccountViewScopeSchema,
  revision: Schema.Finite,
  configuration: AccountViewConfigurationSchema,
});

export type AccountViewRecord = typeof AccountViewRecordSchema.Type;

export const AccountViewListPageSchema = Schema.Struct({
  items: Schema.Array(AccountViewRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type AccountViewListPage = typeof AccountViewListPageSchema.Type;

export const AccountViewFailureCodeSchema = Schema.Literals([
  'INVALID_VIEW_NAME',
  'REVISION_CONFLICT',
  'FORBIDDEN',
  'VIEW_NOT_FOUND',
  'INVALID_VIEW_PAGE',
  'INVALID_VIEW_ID',
  'UNKNOWN',
]);

export type AccountViewFailureCode = typeof AccountViewFailureCodeSchema.Type;

export class AccountViewActionError extends Data.TaggedError(
  'AccountViewActionError',
)<{
  readonly code: AccountViewFailureCode;
  readonly reason: string;
}> {}

export const validateAccountSearch = (
  raw: string,
  maxLength = ACCOUNT_NAME_MAX_LENGTH,
): Option.Option<string> => {
  const trimmed = raw.trim();

  if (trimmed.length > maxLength) {
    return Option.none();
  }

  return Option.some(trimmed);
};

export const validateAccountViewName = (raw: string): Option.Option<string> => {
  const trimmed = raw.trim();

  if (
    !isNonEmptyString(trimmed) ||
    trimmed.length > ACCOUNT_VIEW_NAME_MAX_LENGTH
  ) {
    return Option.none();
  }

  return Option.some(trimmed);
};

const readIndustryFilter = (
  industry: AccountIndustrySearch | undefined,
): AccountIndustryFilter => industry ?? 'all';

export const readAccountListQuery = (
  search: CompaniesRouteSearch,
  canFilterOwner: boolean,
): AccountListQuery => ({
  search: (search.q ?? '').slice(0, ACCOUNT_NAME_MAX_LENGTH),
  industry: readIndustryFilter(search.industry),
  ownerId:
    canFilterOwner && isNonEmptyString(search.owner) ? search.owner : null,
  sortDirection: search.sort === 'desc' ? 'desc' : 'asc',
});

type MutableCompaniesRouteSearch = {
  workspace?: string;
  q?: string;
  industry?: AccountIndustrySearch;
  owner?: string;
  sort?: AccountSortDirection;
  view?: string;
};

type MutableAccountFilters = {
  industry?: AccountViewConfiguration['filters']['industry'];
  ownerId?: string;
};

type MutableConvexListArgs = {
  workspaceId: string;
  paginationOpts: { numItems: number; cursor: string | null };
  sortDirection: AccountSortDirection;
  search?: string;
  filters?: MutableAccountFilters;
};

export const toAccountListSearchParams = (
  workspaceId: string,
  query: AccountListQuery,
  viewId: string | null,
): CompaniesRouteSearch => {
  const search: MutableCompaniesRouteSearch = { workspace: workspaceId };

  if (isNonEmptyString(query.search)) {
    search.q = query.search;
  }

  if (query.industry !== 'all') {
    search.industry = query.industry;
  }

  if (isNonEmptyString(query.ownerId)) {
    search.owner = query.ownerId;
  }

  if (query.sortDirection === 'desc') {
    search.sort = 'desc';
  }

  if (isNonEmptyString(viewId)) {
    search.view = viewId;
  }

  return search;
};

const toConvexAccountFilters = (query: AccountListQuery) => {
  const filters: MutableAccountFilters = {};

  if (query.industry !== 'all') {
    filters.industry =
      query.industry === NO_INDUSTRY_SEARCH_VALUE ? null : query.industry;
  }

  if (isNonEmptyString(query.ownerId)) {
    filters.ownerId = query.ownerId;
  }

  return filters;
};

export const toConvexAccountListArgs = (
  workspaceId: string,
  query: AccountListQuery,
  cursor: string | null,
  numItems: number,
): ConvexArgs => {
  const filters = toConvexAccountFilters(query);

  const args: MutableConvexListArgs = {
    workspaceId,
    paginationOpts: { numItems, cursor },
    sortDirection: query.sortDirection,
  };

  if (isNonEmptyString(query.search)) {
    args.search = query.search;
  }

  if (Object.keys(filters).length > 0) {
    args.filters = filters;
  }

  return args;
};

export const isFilteredAccountListQuery = (query: AccountListQuery): boolean =>
  isNonEmptyString(query.search) ||
  query.industry !== 'all' ||
  isNonEmptyString(query.ownerId);

export const isDefaultAccountListQuery = (query: AccountListQuery): boolean =>
  !isFilteredAccountListQuery(query) && query.sortDirection === 'asc';

export const toAccountViewConfiguration = (
  query: AccountListQuery,
): AccountViewConfiguration => ({
  columns: [...ACCOUNT_VIEW_COLUMNS],
  search: query.search,
  filters: toConvexAccountFilters(query),
  sort: { field: 'account.name', direction: query.sortDirection },
});

const industryFromConfig = (
  industry: AccountViewConfiguration['filters']['industry'],
): AccountIndustryFilter => {
  if (isNull(industry)) {
    return NO_INDUSTRY_SEARCH_VALUE;
  }

  if (isUndefined(industry)) {
    return 'all';
  }

  return industry;
};

export const fromAccountViewConfiguration = (
  configuration: AccountViewConfiguration,
  canFilterOwner: boolean,
): AccountListQuery => ({
  search: configuration.search,
  industry: industryFromConfig(configuration.filters.industry),
  ownerId:
    canFilterOwner && isNonEmptyString(configuration.filters.ownerId)
      ? configuration.filters.ownerId
      : null,
  sortDirection: configuration.sort.direction,
});

export const decodeAccountViewListPage = (
  raw: Value | null | undefined,
): Option.Option<AccountViewListPage> =>
  decodeConvexPage(AccountViewRecordSchema, raw);
