import { describe, expect, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import { Effect, Layer } from 'effect';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import {
  CreateContactNoteCommand,
  CreateContactTaskCommand,
} from '../pages/objects/contact-activity-commands.ts';
import { ToggleContactTaskCommand } from '../pages/objects/contact-activity-toggle-command.ts';
import { ContactActivityService } from '../services/contact-activity-service.ts';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { ContactActivities } from './contact-activities.ts';

type StoredContactActivity = {
  readonly _id: string;
  readonly workspaceId: string;
  readonly contactId: string;
  readonly kind: 'task' | 'note';
  readonly title: string | null;
  readonly dueDate: string | null;
  status: 'open' | 'done' | null;
  readonly body: string | null;
  readonly createdBy: string;
  readonly createdByName: string;
  readonly createdAt: number;
  readonly updatedAt: number;
};

const FIXED_TIMESTAMP_MILLISECONDS = Date.parse('2026-11-25T10:00:00Z');

const createContactTaskRow = (
  args: ConvexArgs,
  rows: StoredContactActivity[],
): string => {
  const id = `cact-${String(rows.length + 1)}`;

  rows.unshift({
    _id: id,
    workspaceId: 'ws-1',
    contactId: 'contact-1',
    kind: 'task',
    title: isString(args.title) ? args.title : '',
    dueDate: isString(args.dueDate) ? args.dueDate : null,
    status: 'open',
    body: null,
    createdBy: 'seller-1',
    createdByName: 'Jane Seller',
    createdAt: FIXED_TIMESTAMP_MILLISECONDS,
    updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
  });

  return id;
};

const createContactNoteRow = (
  args: ConvexArgs,
  rows: StoredContactActivity[],
): string => {
  const id = `cact-${String(rows.length + 1)}`;

  rows.unshift({
    _id: id,
    workspaceId: 'ws-1',
    contactId: 'contact-1',
    kind: 'note',
    title: null,
    dueDate: null,
    status: null,
    body: isString(args.body) ? args.body : '',
    createdBy: 'seller-1',
    createdByName: 'Jane Seller',
    createdAt: FIXED_TIMESTAMP_MILLISECONDS,
    updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
  });

  return id;
};

const toggleContactTaskRow = (
  args: ConvexArgs,
  rows: StoredContactActivity[],
) => {
  const target = rows.find((item) => item._id === args.activityId);
  const status = args.status === 'done' ? 'done' : 'open';

  if (target !== undefined) {
    target.status = status;
  }

  return { status };
};

const applyContactActivityMutation = (
  name: string,
  args: ConvexArgs,
  rows: StoredContactActivity[],
) => {
  if (name === 'contactActivities:createTask') {
    return Effect.succeed(createContactTaskRow(args, rows));
  }

  if (name === 'contactActivities:createNote') {
    return Effect.succeed(createContactNoteRow(args, rows));
  }

  if (name === 'contactActivities:toggleTaskStatus') {
    return Effect.succeed(toggleContactTaskRow(args, rows));
  }

  return Effect.succeed(null);
};

describe('ContactActivities', () => {
  itEffect(
    'creates tasks and notes, validates inputs, toggles tasks, and updates live from Convex',
    () => {
      const rows: StoredContactActivity[] = [];

      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: rows,
            isDone: true,
            continueCursor: 'done',
          }),
        mutation: (name, args) =>
          applyContactActivityMutation(name, args, rows),
      });

      const layer = Layer.mergeAll(
        CreateContactTaskCommand.layer,
        CreateContactNoteCommand.layer,
        ToggleContactTaskCommand.layer,
      ).pipe(
        Layer.provideMerge(ContactActivityService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
        Layer.provideMerge(NoopHtmlHost),
      );

      return Effect.gen(function* runContactActivityFlow() {
        const play = yield* HtmlPlay.make(ContactActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          canWrite: true,
          connected: true,
        });

        yield* play.expect(Locator.text('No tasks or notes yet.')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Add task' }));
        yield* play
          .expect(
            Locator.text('Enter a task title between 1 and 200 characters.'),
          )
          .toExist();

        yield* play.type(HtmlLocator.label('Task title'), 'Call back');
        yield* play.type(HtmlLocator.label('Due date'), '2026-12-03');
        yield* play.click(HtmlLocator.role('button', { name: 'Add task' }));

        yield* play.expect(Locator.text('Call back')).toExist();
        yield* play.expect(Locator.text('Due: 2026-12-03')).toExist();
        yield* play.expect(Locator.text('Open')).toExist();

        yield* play.click(HtmlLocator.role('checkbox', { name: 'Call back' }));
        yield* play.expect(Locator.text('Done')).toExist();

        yield* play.type(HtmlLocator.label('Note'), 'Left voicemail');
        yield* play.click(HtmlLocator.role('button', { name: 'Add note' }));
        yield* play.expect(Locator.text('Left voicemail')).toExist();

        rows.unshift({
          _id: 'cact-live',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          kind: 'note',
          title: null,
          dueDate: null,
          status: null,
          body: 'Live teammate follow-up',
          createdBy: 'seller-2',
          createdByName: 'Alex Closer',
          createdAt: FIXED_TIMESTAMP_MILLISECONDS,
          updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
        });

        yield* convex.notifyQueries();

        yield* play.expect(Locator.text('Live teammate follow-up')).toExist();

        expect(rows).toHaveLength(3);

        yield* play.type(HtmlLocator.label('Due date'), '2026-02-31');
        yield* play.click(HtmlLocator.role('button', { name: 'Add task' }));
        yield* play
          .expect(Locator.text('Enter a due date as YYYY-MM-DD.'))
          .toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Add note' }));
        yield* play
          .expect(Locator.text('Enter a note between 1 and 10,000 characters.'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  itEffect(
    'enforces read-only mode when canWrite is false and re-enables task checkboxes on toggle failure',
    () => {
      const rows: StoredContactActivity[] = [
        {
          _id: 'cact-task-1',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          kind: 'task',
          title: 'Send agreement',
          dueDate: null,
          status: 'open',
          body: null,
          createdBy: 'seller-1',
          createdByName: 'Jane Seller',
          createdAt: FIXED_TIMESTAMP_MILLISECONDS,
          updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
        },
      ];

      let toggleAttempts = 0;

      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: rows,
            isDone: true,
            continueCursor: 'done',
          }),
        mutation: () => {
          toggleAttempts += 1;

          return Effect.fail(
            new ConvexRpcError({
              message: 'ACTIVITY_NOT_FOUND',
              code: 'ACTIVITY_NOT_FOUND',
            }),
          );
        },
      });

      const layer = Layer.mergeAll(
        CreateContactTaskCommand.layer,
        CreateContactNoteCommand.layer,
        ToggleContactTaskCommand.layer,
      ).pipe(
        Layer.provideMerge(ContactActivityService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
        Layer.provideMerge(NoopHtmlHost),
      );

      return Effect.gen(function* runReadOnlyAndToggleFailure() {
        const readOnlyPlay = yield* HtmlPlay.make(ContactActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          canWrite: false,
          connected: true,
        });

        yield* readOnlyPlay
          .expect(HtmlLocator.role('button', { name: 'Add task' }))
          .toBeAbsent();
        yield* readOnlyPlay
          .expect(HtmlLocator.role('button', { name: 'Add note' }))
          .toBeAbsent();
        yield* readOnlyPlay
          .expect(HtmlLocator.role('checkbox', { name: 'Send agreement' }))
          .toHaveAttribute('disabled', '');

        const writablePlay = yield* HtmlPlay.make(ContactActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          canWrite: true,
          connected: true,
        });

        yield* writablePlay.click(
          HtmlLocator.role('checkbox', { name: 'Send agreement' }),
        );
        yield* writablePlay
          .expect(Locator.text('Unable to update this task. Try again.'))
          .toExist();
        yield* writablePlay.click(
          HtmlLocator.role('checkbox', { name: 'Send agreement' }),
        );

        expect(toggleAttempts).toBe(2);
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
