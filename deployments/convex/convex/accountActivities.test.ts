import { describe, expect, it } from 'vitest';

import { salesWorkspace } from '../testing/accountFixtures';
import { api } from './_generated/api';

const paginationOpts = { numItems: 20, cursor: null };

describe('account activities', () => {
  it('logs tasks and notes, toggles task status, and isolates access per account owner', async () => {
    const { workspaceId, seller, other, manager } = await salesWorkspace();
    const companyId = await seller.session.mutation(
      api.workspaceCompanies.create,
      { workspaceId, name: 'Acme Corp' },
    );

    const taskId = await seller.session.mutation(
      api.accountActivities.createTask,
      {
        workspaceId,
        companyId,
        title: '  Call back  ',
        dueDate: '2026-12-01',
      },
    );

    const toggled = await seller.session.mutation(
      api.accountActivities.toggleTaskStatus,
      {
        workspaceId,
        activityId: taskId,
        status: 'done',
      },
    );
    expect(toggled).toEqual({ status: 'done' });

    const noteId = await manager.session.mutation(
      api.accountActivities.createNote,
      {
        workspaceId,
        companyId,
        body: '  Synthetic call  ',
      },
    );
    expect(noteId).toBeTruthy();

    const feed = await seller.session.query(api.accountActivities.list, {
      workspaceId,
      companyId,
      paginationOpts,
    });
    expect(feed.page).toHaveLength(2);
    expect(feed.page[0]).toMatchObject({
      _id: noteId,
      kind: 'note',
      body: 'Synthetic call',
      createdByName: 'Manager',
      dueDate: null,
      title: null,
      status: null,
    });
    expect(feed.page[1]).toMatchObject({
      _id: taskId,
      kind: 'task',
      title: 'Call back',
      dueDate: '2026-12-01',
      status: 'done',
      createdByName: 'Seller A',
      body: null,
    });

    await expect(
      other.session.query(api.accountActivities.list, {
        workspaceId,
        companyId,
        paginationOpts,
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');

    await expect(
      other.session.mutation(api.accountActivities.createNote, {
        workspaceId,
        companyId,
        body: 'Unauthorized',
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');

    await expect(
      other.session.mutation(api.accountActivities.toggleTaskStatus, {
        workspaceId,
        activityId: taskId,
        status: 'open',
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');
  });

  it('validates task titles, note bodies, due dates, and trashed account writes', async () => {
    const { workspaceId, seller } = await salesWorkspace();
    const companyId = await seller.session.mutation(
      api.workspaceCompanies.create,
      { workspaceId, name: 'Northwind' },
    );

    await expect(
      seller.session.mutation(api.accountActivities.createTask, {
        workspaceId,
        companyId,
        title: '   ',
      }),
    ).rejects.toThrow('INVALID_TASK_TITLE');

    await expect(
      seller.session.mutation(api.accountActivities.createTask, {
        workspaceId,
        companyId,
        title: 'x'.repeat(201),
      }),
    ).rejects.toThrow('INVALID_TASK_TITLE');

    await expect(
      seller.session.mutation(api.accountActivities.createTask, {
        workspaceId,
        companyId,
        title: 'Follow up',
        dueDate: '2026-02-31',
      }),
    ).rejects.toThrow('INVALID_DUE_DATE');

    await expect(
      seller.session.mutation(api.accountActivities.createNote, {
        workspaceId,
        companyId,
        body: '   ',
      }),
    ).rejects.toThrow('INVALID_NOTE_BODY');

    const taskId = await seller.session.mutation(
      api.accountActivities.createTask,
      {
        workspaceId,
        companyId,
        title: 'Initial follow-up',
      },
    );

    await seller.session.mutation(api.accountLifecycle.trash, {
      workspaceId,
      companyId,
      expectedRevision: 1,
    });

    await expect(
      seller.session.mutation(api.accountActivities.createTask, {
        workspaceId,
        companyId,
        title: 'Blocked',
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');

    await expect(
      seller.session.mutation(api.accountActivities.createNote, {
        workspaceId,
        companyId,
        body: 'Blocked note',
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');

    await expect(
      seller.session.mutation(api.accountActivities.toggleTaskStatus, {
        workspaceId,
        activityId: taskId,
        status: 'done',
      }),
    ).rejects.toThrow('COMPANY_NOT_FOUND');

    const historicalFeed = await seller.session.query(
      api.accountActivities.list,
      {
        workspaceId,
        companyId,
        paginationOpts,
      },
    );
    expect(historicalFeed.page).toHaveLength(1);
    expect(historicalFeed.page[0]).toMatchObject({
      _id: taskId,
      title: 'Initial follow-up',
    });
  });

  it('rejects unauthenticated callers, non-sales admins, and toggling non-task entries', async () => {
    const { test, admin, workspaceId, seller } = await salesWorkspace();
    const companyId = await seller.session.mutation(
      api.workspaceCompanies.create,
      { workspaceId, name: 'Gate Co' },
    );

    const noteId = await seller.session.mutation(
      api.accountActivities.createNote,
      {
        workspaceId,
        companyId,
        body: 'Note entry',
      },
    );

    await expect(
      test.query(api.accountActivities.list, {
        workspaceId,
        companyId,
        paginationOpts,
      }),
    ).rejects.toThrow('UNAUTHENTICATED');

    await expect(
      admin.query(api.accountActivities.list, {
        workspaceId,
        companyId,
        paginationOpts,
      }),
    ).rejects.toThrow('FORBIDDEN');

    await expect(
      seller.session.mutation(api.accountActivities.toggleTaskStatus, {
        workspaceId,
        activityId: noteId,
        status: 'done',
      }),
    ).rejects.toThrow('ACTIVITY_NOT_FOUND');
  });
});
