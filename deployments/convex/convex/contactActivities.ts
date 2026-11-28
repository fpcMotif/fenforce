import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import {
  activityKindValidator,
  normalizeDueDate,
  normalizeNoteBody,
  normalizeTaskTitle,
  taskStatusValidator,
} from './accountActivityContract';
import { requireSalesMember } from './accountPolicy';
import { validateAccountPageSize } from './accountQueryContract';
import { assertContactActive, requireAccessibleContact } from './contactPolicy';
import { memberDisplayName } from './memberDisplayName';

export const contactActivityValidator = v.object({
  _id: v.id('contactActivities'),
  _creationTime: v.number(),
  workspaceId: v.id('workspaces'),
  contactId: v.id('workspaceContacts'),
  kind: activityKindValidator,
  title: v.union(v.string(), v.null()),
  dueDate: v.union(v.string(), v.null()),
  status: v.union(taskStatusValidator, v.null()),
  body: v.union(v.string(), v.null()),
  createdBy: v.id('workspaceMembers'),
  createdByName: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

const projectContactActivity = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  entry: Doc<'contactActivities'>,
) => ({
  _id: entry._id,
  _creationTime: entry._creationTime,
  workspaceId: entry.workspaceId,
  contactId: entry.contactId,
  kind: entry.kind,
  title: entry.title ?? null,
  dueDate: entry.dueDate,
  status: entry.status ?? null,
  body: entry.body ?? null,
  createdBy: entry.createdBy,
  createdByName: await memberDisplayName(context, workspaceId, entry.createdBy),
  createdAt: entry.createdAt,
  updatedAt: entry.updatedAt,
});

export const list = query({
  args: {
    workspaceId: v.id('workspaces'),
    contactId: v.id('workspaceContacts'),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(contactActivityValidator),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    validateAccountPageSize(args.paginationOpts.numItems);
    const accessible = await requireAccessibleContact(
      context,
      member,
      args.contactId,
    );

    if (accessible.account.deletedAt !== null) {
      throw new ConvexError('CONTACT_NOT_FOUND');
    }

    const result = await context.db
      .query('contactActivities')
      .withIndex('by_contactId_and_createdAt', (index) =>
        index.eq('contactId', accessible.contact._id),
      )
      .order('desc')
      .paginate(args.paginationOpts);

    return {
      ...result,
      page: await Promise.all(
        result.page.map((entry) =>
          projectContactActivity(context, args.workspaceId, entry),
        ),
      ),
    };
  },
});

export const createTask = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    contactId: v.id('workspaceContacts'),
    title: v.string(),
    dueDate: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.id('contactActivities'),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const accessible = await requireAccessibleContact(
      context,
      member,
      args.contactId,
    );
    assertContactActive(accessible, false);
    const now = Date.now();

    return await context.db.insert('contactActivities', {
      workspaceId: args.workspaceId,
      contactId: accessible.contact._id,
      kind: 'task',
      title: normalizeTaskTitle(args.title),
      dueDate: normalizeDueDate(args.dueDate),
      status: 'open',
      createdBy: member._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const toggleTaskStatus = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    activityId: v.id('contactActivities'),
    status: taskStatusValidator,
  },
  returns: v.object({ status: taskStatusValidator }),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const entry = await context.db.get(args.activityId);

    if (
      entry === null ||
      entry.workspaceId !== args.workspaceId ||
      entry.kind !== 'task'
    ) {
      throw new ConvexError('ACTIVITY_NOT_FOUND');
    }

    const accessible = await requireAccessibleContact(
      context,
      member,
      entry.contactId,
    );
    assertContactActive(accessible, false);
    await context.db.patch(entry._id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    return { status: args.status };
  },
});

export const createNote = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    contactId: v.id('workspaceContacts'),
    body: v.string(),
  },
  returns: v.id('contactActivities'),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const accessible = await requireAccessibleContact(
      context,
      member,
      args.contactId,
    );
    assertContactActive(accessible, false);
    const now = Date.now();

    return await context.db.insert('contactActivities', {
      workspaceId: args.workspaceId,
      contactId: accessible.contact._id,
      kind: 'note',
      dueDate: null,
      body: normalizeNoteBody(args.body),
      createdBy: member._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});
