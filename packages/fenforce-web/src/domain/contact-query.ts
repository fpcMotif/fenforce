// traits-ignore-file represent-missing-lookups-explicitly: Contact list query schema decodes nullable account filter and URL params.
import { isNonEmptyString } from '@sniptt/guards';
import { Schema } from 'effect';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import { CONTACT_LAST_NAME_MAX_LENGTH } from './contact.ts';

export const PEOPLE_SEARCH_FIELDS = {
  workspace: Schema.optional(Schema.String),
  q: Schema.optional(Schema.String),
  account: Schema.optional(Schema.String),
};

export const PeopleRouteSearchSchema = Schema.Struct(PEOPLE_SEARCH_FIELDS);

export type PeopleRouteSearch = typeof PeopleRouteSearchSchema.Type;

export const ContactListQuerySchema = Schema.Struct({
  search: Schema.String,
  accountId: Schema.NullOr(Schema.String),
});

export type ContactListQuery = typeof ContactListQuerySchema.Type;

export const DEFAULT_CONTACT_LIST_QUERY: ContactListQuery = {
  search: '',
  accountId: null,
};

export const readContactListQuery = (
  search: PeopleRouteSearch,
): ContactListQuery => ({
  search: (search.q ?? '').slice(0, CONTACT_LAST_NAME_MAX_LENGTH),
  accountId: isNonEmptyString(search.account) ? search.account : null,
});

type MutablePeopleRouteSearch = {
  workspace?: string;
  q?: string;
  account?: string;
};

export const toPeopleRouteSearch = (
  workspaceId: string,
  query: ContactListQuery,
): PeopleRouteSearch => {
  const next: MutablePeopleRouteSearch = { workspace: workspaceId };

  if (isNonEmptyString(query.search)) {
    next.q = query.search;
  }

  if (isNonEmptyString(query.accountId)) {
    next.account = query.accountId;
  }

  return next;
};

type MutableConvexContactListArgs = {
  workspaceId: string;
  paginationOpts: { numItems: number; cursor: string | null };
  search?: string;
  accountId?: string;
};

export const toContactListArgs = (
  workspaceId: string,
  query: ContactListQuery,
  cursor: string | null,
  numItems: number,
): ConvexArgs => {
  const args: MutableConvexContactListArgs = {
    workspaceId,
    paginationOpts: { numItems, cursor },
  };

  if (isNonEmptyString(query.search)) {
    args.search = query.search;
  }

  if (isNonEmptyString(query.accountId)) {
    args.accountId = query.accountId;
  }

  return args;
};
