import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import { decodeContactSummaryPage } from './contact-summary.ts';

describe('Contact summary domain', () => {
  it('decodes linked contact summary pages from Convex', () => {
    const decoded = decodeContactSummaryPage({
      page: [
        {
          _id: 'contact-1',
          accountId: 'comp-1',
          lastName: 'Synthetic',
          email: null,
          workspaceId: 'ws-1',
        },
      ],
      isDone: false,
      continueCursor: 'next-cursor',
    });

    expect(Option.isSome(decoded)).toBe(true);

    if (Option.isSome(decoded)) {
      expect(decoded.value.items).toEqual([
        {
          _id: 'contact-1',
          accountId: 'comp-1',
          lastName: 'Synthetic',
          email: null,
        },
      ]);
      expect(decoded.value.isDone).toBe(false);
    }

    expect(decodeContactSummaryPage(null)).toEqual(Option.none());
  });
});
