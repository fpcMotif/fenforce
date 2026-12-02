// traits-ignore-file represent-missing-lookups-explicitly: Test vectors assert nullable query wire normalization.
import { describe, expect, it } from 'bun:test';
import {
  readContactListQuery,
  toContactListArgs,
  toPeopleRouteSearch,
} from './contact-query.ts';

describe('Contact query domain', () => {
  it('round-trips search and account filters and builds Convex list args', () => {
    const query = readContactListQuery({
      workspace: 'ws-1',
      q: 'Lin',
      account: 'acc-1',
    });

    expect(query).toEqual({ search: 'Lin', accountId: 'acc-1' });
    expect(toPeopleRouteSearch('ws-1', query)).toEqual({
      workspace: 'ws-1',
      q: 'Lin',
      account: 'acc-1',
    });

    expect(toContactListArgs('ws-1', query, 'cur-1', 25)).toEqual({
      workspaceId: 'ws-1',
      paginationOpts: { numItems: 25, cursor: 'cur-1' },
      search: 'Lin',
      accountId: 'acc-1',
    });

    expect(
      readContactListQuery({
        workspace: 'ws-1',
        q: 'a'.repeat(120),
        account: '',
      }),
    ).toEqual({
      search: 'a'.repeat(100),
      accountId: null,
    });

    expect(
      toContactListArgs('ws-1', { search: '', accountId: null }, null, 25),
    ).toEqual({
      workspaceId: 'ws-1',
      paginationOpts: { numItems: 25, cursor: null },
    });
  });
});
