import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import {
  ACCOUNT_VIEW_NAME_MAX_LENGTH,
  decodeAccountViewListPage,
  DEFAULT_ACCOUNT_LIST_QUERY,
  fromAccountViewConfiguration,
  isDefaultAccountListQuery,
  isFilteredAccountListQuery,
  readAccountListQuery,
  toAccountListSearchParams,
  toAccountViewConfiguration,
  toConvexAccountListArgs,
  validateAccountSearch,
  validateAccountViewName,
} from './account-query.ts';

describe('Account query and view domain', () => {
  it('validates search strings and saved view names against backend limits', () => {
    expect(validateAccountSearch('  acme  ')).toEqual(Option.some('acme'));
    expect(validateAccountSearch('a'.repeat(201))).toEqual(Option.none());

    expect(validateAccountViewName('  Key Accounts  ')).toEqual(
      Option.some('Key Accounts'),
    );
    expect(validateAccountViewName('   ')).toEqual(Option.none());
    expect(
      validateAccountViewName('v'.repeat(ACCOUNT_VIEW_NAME_MAX_LENGTH + 1)),
    ).toEqual(Option.none());
  });

  it('round-trips URL search params and strips owner filter for sellers', () => {
    const managerQuery = readAccountListQuery(
      {
        workspace: 'ws-1',
        q: 'acme',
        industry: 'none',
        owner: 'owner-1',
        sort: 'desc',
        view: 'view-1',
      },
      true,
    );

    expect(managerQuery).toEqual({
      search: 'acme',
      industry: 'none',
      ownerId: 'owner-1',
      sortDirection: 'desc',
    });
    expect(isFilteredAccountListQuery(managerQuery)).toBe(true);
    expect(isDefaultAccountListQuery(managerQuery)).toBe(false);

    expect(toAccountListSearchParams('ws-1', managerQuery, 'view-1')).toEqual({
      workspace: 'ws-1',
      q: 'acme',
      industry: 'none',
      owner: 'owner-1',
      sort: 'desc',
      view: 'view-1',
    });

    const sellerQuery = readAccountListQuery(
      { workspace: 'ws-1', owner: 'owner-1' },
      false,
    );

    expect(sellerQuery).toEqual(DEFAULT_ACCOUNT_LIST_QUERY);
    expect(isFilteredAccountListQuery(sellerQuery)).toBe(false);
    expect(isDefaultAccountListQuery(sellerQuery)).toBe(true);
    expect(toAccountListSearchParams('ws-1', sellerQuery, null)).toEqual({
      workspace: 'ws-1',
    });
  });

  it('maps queries to Convex list arguments and saved view configurations', () => {
    const query = {
      search: 'acme',
      industry: 'none' as const,
      ownerId: 'owner-2',
      sortDirection: 'desc' as const,
    };

    expect(toConvexAccountListArgs('ws-1', query, null, 25)).toEqual({
      workspaceId: 'ws-1',
      paginationOpts: { numItems: 25, cursor: null },
      search: 'acme',
      filters: { industry: null, ownerId: 'owner-2' },
      sortDirection: 'desc',
    });

    expect(
      toConvexAccountListArgs('ws-1', DEFAULT_ACCOUNT_LIST_QUERY, 'c-2', 25),
    ).toEqual({
      workspaceId: 'ws-1',
      paginationOpts: { numItems: 25, cursor: 'c-2' },
      sortDirection: 'asc',
    });

    const config = toAccountViewConfiguration(query);

    expect(config).toEqual({
      columns: ['account.name', 'account.industry', 'account.owner'],
      search: 'acme',
      filters: { industry: null, ownerId: 'owner-2' },
      sort: { field: 'account.name', direction: 'desc' },
    });

    expect(fromAccountViewConfiguration(config, true)).toEqual(query);
    expect(fromAccountViewConfiguration(config, false)).toEqual({
      ...query,
      ownerId: null,
    });
  });

  it('decodes paginated saved view pages at the Convex boundary', () => {
    const decoded = decodeAccountViewListPage({
      page: [
        {
          _id: 'view-1',
          _creationTime: 10,
          workspaceId: 'ws-1',
          createdByMemberId: 'member-1',
          name: 'Team services',
          scope: 'workspace',
          revision: 2,
          updatedAt: 10,
          configuration: {
            columns: ['account.name'],
            search: '',
            filters: { industry: 'services' },
            sort: { field: 'account.name', direction: 'asc' },
          },
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });

    expect(Option.isSome(decoded)).toBe(true);

    if (Option.isSome(decoded)) {
      expect(decoded.value.items).toHaveLength(1);
      expect(decoded.value.items[0]?.scope).toBe('workspace');
      expect(decoded.value.items[0]?.revision).toBe(2);
    }

    expect(decodeAccountViewListPage(null)).toEqual(Option.none());
  });
});
