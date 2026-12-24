import { describe, expect, it } from 'vitest';

import { salesWorkspace } from '../testing/accountFixtures';
import { m1Fixture } from '../testing/contactFixtures';
import { api } from './_generated/api';

const PAGINATION_OPTS = { numItems: 20, cursor: null };

describe('contact activities', () => {
  it('logs tasks and notes, toggles task status, and isolates access per account owner', async () => {
    const { workspaceId, seller, other, manager, contactA } = await m1Fixture();

    const taskId = await seller.session.mutation(
      api.contactActivities.createTask,
      {
        workspaceId,
        contactId: contactA,
        title: '  Call back  ',
        dueDate: '2026-12-01',
      },
    );

    const toggled = await seller.session.mutation(
      api.contactActivities.toggleTaskStatus,
      {
        workspaceId,
        activityId: taskId,
        status: 'done',
      },
    );
    expect(toggled).toEqual({ status: 'done' });

    const noteId = await manager.session.mutation(
      api.contactActivities.createNote,
      {
        workspaceId,
        contactId: contactA,
        body: '  Intro call notes  ',
      },
    );
    expect(noteId).toBeTruthy();

    const feed = await seller.session.query(api.contactActivities.list, {
      workspaceId,
      contactId: contactA,
      paginationOpts: PAGINATION_OPTS,
    });
    expect(feed.page).toHaveLength(2);
    expect(feed.page[0]).toMatchObject({
      _id: noteId,
      kind: 'note',
      body: 'Intro call notes',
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
      other.session.query(api.contactActivities.list, {
        workspaceId,
        contactId: contactA,
        paginationOpts: PAGINATION_OPTS,
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');

    await expect(
      other.session.mutation(api.contactActivities.createNote, {
        workspaceId,
        contactId: contactA,
        body: 'Unauthorized',
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');

    await expect(
      other.session.mutation(api.contactActivities.toggleTaskStatus, {
        workspaceId,
        activityId: taskId,
        status: 'open',
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');
  });

  it('validates inputs, blocks trashed-contact writes, and enforces role checks', async () => {
    const { test, admin, workspaceId, seller } = await salesWorkspace();
    const companyId = await seller.session.mutation(
      api.workspaceCompanies.create,
      { workspaceId, name: 'Northwind' },
    );
    const contactId = await seller.session.mutation(
      api.workspaceContacts.create,
      {
        operationId: 'op-contact-act-1',
        workspaceId,
        accountId: companyId,
        lastName: 'Lin',
        email: 'lin@northwind.example',
      },
    );

    await expect(
      seller.session.mutation(api.contactActivities.createTask, {
        workspaceId,
        contactId,
        title: '   ',
      }),
    ).rejects.toThrow('INVALID_TASK_TITLE');

    await expect(
      seller.session.mutation(api.contactActivities.createTask, {
        workspaceId,
        contactId,
        title: 'Follow up',
        dueDate: '2026-02-31',
      }),
    ).rejects.toThrow('INVALID_DUE_DATE');

    await expect(
      seller.session.mutation(api.contactActivities.createNote, {
        workspaceId,
        contactId,
        body: '   ',
      }),
    ).rejects.toThrow('INVALID_NOTE_BODY');

    const taskId = await seller.session.mutation(
      api.contactActivities.createTask,
      {
        workspaceId,
        contactId,
        title: 'Follow up contract',
      },
    );
    const noteId = await seller.session.mutation(
      api.contactActivities.createNote,
      {
        workspaceId,
        contactId,
        body: 'Plain note',
      },
    );

    await expect(
      seller.session.mutation(api.contactActivities.toggleTaskStatus, {
        workspaceId,
        activityId: noteId,
        status: 'done',
      }),
    ).rejects.toThrow('ACTIVITY_NOT_FOUND');

    await expect(
      test.query(api.contactActivities.list, {
        workspaceId,
        contactId,
        paginationOpts: PAGINATION_OPTS,
      }),
    ).rejects.toThrow('UNAUTHENTICATED');

    await expect(
      admin.query(api.contactActivities.list, {
        workspaceId,
        contactId,
        paginationOpts: PAGINATION_OPTS,
      }),
    ).rejects.toThrow('FORBIDDEN');

    await seller.session.mutation(api.contactLifecycle.trash, {
      operationId: 'op-trash-act-1',
      workspaceId,
      contactId,
      expectedRevision: 1,
    });

    await expect(
      seller.session.mutation(api.contactActivities.createTask, {
        workspaceId,
        contactId,
        title: 'Blocked',
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');

    await expect(
      seller.session.mutation(api.contactActivities.createNote, {
        workspaceId,
        contactId,
        body: 'Blocked note',
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');

    await expect(
      seller.session.mutation(api.contactActivities.toggleTaskStatus, {
        workspaceId,
        activityId: taskId,
        status: 'done',
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');

    const historicalFeed = await seller.session.query(
      api.contactActivities.list,
      {
        workspaceId,
        contactId,
        paginationOpts: PAGINATION_OPTS,
      },
    );
    expect(historicalFeed.page).toHaveLength(2);
    expect(historicalFeed.page[1]).toMatchObject({
      _id: taskId,
      title: 'Follow up contract',
    });

    await seller.session.mutation(api.accountLifecycle.trash, {
      operationId: 'op-trash-company-1',
      workspaceId,
      companyId,
      expectedRevision: 1,
    });

    await expect(
      seller.session.query(api.contactActivities.list, {
        workspaceId,
        contactId,
        paginationOpts: PAGINATION_OPTS,
      }),
    ).rejects.toThrow('CONTACT_NOT_FOUND');
  });
});
