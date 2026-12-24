import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import { decodeContactActivityPage } from './contact-activity.ts';

describe('Contact activity domain', () => {
  it('decodes paginated contact activity feeds from Convex payloads', () => {
    const page = decodeContactActivityPage({
      page: [
        {
          _id: 'cact-1',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          kind: 'task',
          title: 'Follow up',
          dueDate: '2026-12-01',
          status: 'open',
          body: null,
          createdBy: 'member-1',
          createdByName: 'Seller A',
          createdAt: 100,
          updatedAt: 100,
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });

    expect(Option.isSome(page)).toBe(true);
    expect(Option.isNone(decodeContactActivityPage(null))).toBe(true);
  });
});
