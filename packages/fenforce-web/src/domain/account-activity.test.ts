import { describe, expect, it } from 'bun:test';
import { Option } from 'effect';
import {
  NOTE_BODY_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  decodeAccountActivityPage,
  validateDueDate,
  validateNoteBody,
  validateTaskTitle,
} from './account-activity.ts';

describe('Account activity domain', () => {
  it('validates task titles, note bodies, and calendar due dates', () => {
    expect(validateTaskTitle('  Call back  ')).toEqual(
      Option.some('Call back'),
    );
    expect(validateTaskTitle('   ')).toEqual(Option.none());
    expect(validateTaskTitle('x'.repeat(TASK_TITLE_MAX_LENGTH + 1))).toEqual(
      Option.none(),
    );

    expect(validateNoteBody('  Synthetic call  ')).toEqual(
      Option.some('Synthetic call'),
    );
    expect(validateNoteBody('   ')).toEqual(Option.none());
    expect(validateNoteBody('n'.repeat(NOTE_BODY_MAX_LENGTH + 1))).toEqual(
      Option.none(),
    );

    expect(validateDueDate(null)).toEqual(Option.some(null));
    expect(validateDueDate('   ')).toEqual(Option.some(null));
    expect(validateDueDate('2026-12-05')).toEqual(Option.some('2026-12-05'));
    expect(validateDueDate('2026-02-30')).toEqual(Option.none());
    expect(validateDueDate('12/05/2026')).toEqual(Option.none());
  });

  it('decodes paginated activity feeds from Convex payloads', () => {
    const decoded = decodeAccountActivityPage({
      page: [
        {
          _id: 'act-1',
          _creationTime: 100,
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          kind: 'task',
          title: 'Call back',
          dueDate: '2026-12-01',
          status: 'open',
          body: null,
          createdBy: 'member-1',
          createdByName: 'Olivia Owner',
          createdAt: 100,
          updatedAt: 100,
        },
        {
          _id: 'act-2',
          _creationTime: 120,
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          kind: 'note',
          title: null,
          dueDate: null,
          status: null,
          body: 'Left voicemail',
          createdBy: 'member-1',
          createdByName: 'Olivia Owner',
          createdAt: 120,
          updatedAt: 120,
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });

    expect(Option.isSome(decoded)).toBe(true);

    if (Option.isSome(decoded)) {
      expect(decoded.value.items).toHaveLength(2);
      expect(decoded.value.items[0]?.title).toBe('Call back');
      expect(decoded.value.items[1]?.body).toBe('Left voicemail');
    }

    expect(decodeAccountActivityPage(null)).toEqual(Option.none());
  });
});
