import { describe, expect, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import { Effect, Layer } from 'effect';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import {
  CreateAccountNoteCommand,
  CreateAccountTaskCommand,
} from '../pages/objects/account-activity-commands.ts';
import { ToggleAccountTaskCommand } from '../pages/objects/account-activity-toggle-command.ts';
import { AccountActivityService } from '../services/account-activity-service.ts';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { CompanyActivities } from './company-activities.ts';

type StoredActivity = {
  readonly _id: string;
  readonly _creationTime: number;
  readonly workspaceId: string;
  readonly companyId: string;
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

const createTaskRow = (args: ConvexArgs, rows: StoredActivity[]): string => {
  const id = `act-${String(rows.length + 1)}`;

  rows.unshift({
    _id: id,
    _creationTime: FIXED_TIMESTAMP_MILLISECONDS,
    workspaceId: 'ws-1',
    companyId: 'comp-1',
    kind: 'task',
    title: isString(args.title) ? args.title : '',
    dueDate: isString(args.dueDate) ? args.dueDate : null,
    status: 'open',
    body: null,
    createdBy: 'owner-1',
    createdByName: 'Olivia Owner',
    createdAt: FIXED_TIMESTAMP_MILLISECONDS,
    updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
  });

  return id;
};

const createNoteRow = (args: ConvexArgs, rows: StoredActivity[]): string => {
  const id = `act-${String(rows.length + 1)}`;

  rows.unshift({
    _id: id,
    _creationTime: FIXED_TIMESTAMP_MILLISECONDS,
    workspaceId: 'ws-1',
    companyId: 'comp-1',
    kind: 'note',
    title: null,
    dueDate: null,
    status: null,
    body: isString(args.body) ? args.body : '',
    createdBy: 'owner-1',
    createdByName: 'Olivia Owner',
    createdAt: FIXED_TIMESTAMP_MILLISECONDS,
    updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
  });

  return id;
};

const toggleTaskRow = (args: ConvexArgs, rows: StoredActivity[]) => {
  const target = rows.find((item) => item._id === args.activityId);
  const status = args.status === 'done' ? 'done' : 'open';

  if (target !== undefined) {
    target.status = status;
  }

  return { status };
};

const applyActivityMutation = (
  name: string,
  args: ConvexArgs,
  rows: StoredActivity[],
) => {
  if (name === 'accountActivities:createTask') {
    return Effect.succeed(createTaskRow(args, rows));
  }

  if (name === 'accountActivities:createNote') {
    return Effect.succeed(createNoteRow(args, rows));
  }

  if (name === 'accountActivities:toggleTaskStatus') {
    return Effect.succeed(toggleTaskRow(args, rows));
  }

  return Effect.succeed(null);
};

describe('CompanyActivities', () => {
  itEffect(
    'logs tasks and notes, validates inputs, toggles tasks, and updates live from Convex',
    () => {
      const rows: StoredActivity[] = [];

      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: rows,
            isDone: true,
            continueCursor: 'done',
          }),
        mutation: (name, args) => applyActivityMutation(name, args, rows),
      });

      const layer = Layer.mergeAll(
        CreateAccountTaskCommand.layer,
        CreateAccountNoteCommand.layer,
        ToggleAccountTaskCommand.layer,
      ).pipe(
        Layer.provideMerge(AccountActivityService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
        Layer.provideMerge(NoopHtmlHost),
      );

      return Effect.gen(function* runActivityWorkflow() {
        const play = yield* HtmlPlay.make(CompanyActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          companyId: 'comp-1',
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
        yield* play.type(HtmlLocator.label('Due date'), '2026-12-01');
        yield* play.click(HtmlLocator.role('button', { name: 'Add task' }));

        yield* play.expect(Locator.text('Call back')).toExist();
        yield* play.expect(Locator.text('Due: 2026-12-01')).toExist();
        yield* play.expect(Locator.text('Open')).toExist();

        yield* play.click(HtmlLocator.role('checkbox', { name: 'Call back' }));
        yield* play.expect(Locator.text('Done')).toExist();

        yield* play.type(HtmlLocator.label('Note'), 'Synthetic call note');
        yield* play.click(HtmlLocator.role('button', { name: 'Add note' }));
        yield* play.expect(Locator.text('Synthetic call note')).toExist();

        rows.unshift({
          _id: 'act-external',
          _creationTime: FIXED_TIMESTAMP_MILLISECONDS,
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          kind: 'note',
          title: null,
          dueDate: null,
          status: null,
          body: 'External teammate note',
          createdBy: 'owner-2',
          createdByName: 'Peter Partner',
          createdAt: FIXED_TIMESTAMP_MILLISECONDS,
          updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
        });
        yield* convex.notifyQueries();

        yield* play.expect(Locator.text('External teammate note')).toExist();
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
      const rows: StoredActivity[] = [
        {
          _id: 'act-task-1',
          _creationTime: FIXED_TIMESTAMP_MILLISECONDS,
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          kind: 'task',
          title: 'Follow up contract',
          dueDate: null,
          status: 'open',
          body: null,
          createdBy: 'owner-1',
          createdByName: 'Olivia Owner',
          createdAt: FIXED_TIMESTAMP_MILLISECONDS,
          updatedAt: FIXED_TIMESTAMP_MILLISECONDS,
        },
        {
          _id: 'act-task-2',
          _creationTime: FIXED_TIMESTAMP_MILLISECONDS,
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          kind: 'task',
          title: 'Review proposal',
          dueDate: null,
          status: 'done',
          body: null,
          createdBy: 'owner-1',
          createdByName: 'Olivia Owner',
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
        CreateAccountTaskCommand.layer,
        CreateAccountNoteCommand.layer,
        ToggleAccountTaskCommand.layer,
      ).pipe(
        Layer.provideMerge(AccountActivityService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
        Layer.provideMerge(NoopHtmlHost),
      );

      return Effect.gen(function* runReadOnlyAndToggleFailure() {
        const readOnlyPlay = yield* HtmlPlay.make(CompanyActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          companyId: 'comp-1',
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
          .expect(HtmlLocator.role('checkbox', { name: 'Follow up contract' }))
          .toHaveAttribute('disabled', '');

        const writablePlay = yield* HtmlPlay.make(CompanyActivities, {
          locale: 'en',
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          canWrite: true,
          connected: true,
        });

        yield* writablePlay.click(
          HtmlLocator.role('checkbox', { name: 'Follow up contract' }),
        );
        yield* writablePlay
          .expect(Locator.text('Unable to update this task. Try again.'))
          .toExist();
        yield* writablePlay.click(
          HtmlLocator.role('checkbox', { name: 'Follow up contract' }),
        );
        expect(toggleAttempts).toBe(2);
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
