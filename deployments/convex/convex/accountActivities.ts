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
import { canAccessAccount, requireSalesMember } from './accountPolicy';
import { validateAccountPageSize } from './accountQueryContract';
import { memberDisplayName } from './memberDisplayName';

export const accountActivityValidator = v.object({
  _id: v.id('accountActivities'),
  _creationTime: v.number(),
  workspaceId: v.id('workspaces'),
  companyId: v.id('workspaceCompanies'),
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

const requireAccessibleAccount = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  companyId: Id<'workspaceCompanies'>,
  requireActive: boolean,
) => {
  const company = await context.db.get(companyId);

  if (company === null || !canAccessAccount(member, company)) {
    throw new ConvexError('COMPANY_NOT_FOUND');
  }

  if (requireActive && company.deletedAt !== null) {
    throw new ConvexError('COMPANY_NOT_FOUND');
  }

  return company;
};

const projectActivity = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  entry: Doc<'accountActivities'>,
) => ({
  _id: entry._id,
  _creationTime: entry._creationTime,
  workspaceId: entry.workspaceId,
  companyId: entry.companyId,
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
    companyId: v.id('workspaceCompanies'),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(accountActivityValidator),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    validateAccountPageSize(args.paginationOpts.numItems);
    const company = await requireAccessibleAccount(
      context,
      member,
      args.companyId,
      false,
    );
    const result = await context.db
      .query('accountActivities')
      .withIndex('by_companyId_and_createdAt', (index) =>
        index.eq('companyId', company._id),
      )
      .order('desc')
      .paginate(args.paginationOpts);

    return {
      ...result,
      page: await Promise.all(
        result.page.map((entry) =>
          projectActivity(context, args.workspaceId, entry),
        ),
      ),
    };
  },
});

export const createTask = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    companyId: v.id('workspaceCompanies'),
    title: v.string(),
    dueDate: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.id('accountActivities'),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const company = await requireAccessibleAccount(
      context,
      member,
      args.companyId,
      true,
    );
    const now = Date.now();

    return await context.db.insert('accountActivities', {
      workspaceId: args.workspaceId,
      companyId: company._id,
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
    activityId: v.id('accountActivities'),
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

    await requireAccessibleAccount(context, member, entry.companyId, true);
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
    companyId: v.id('workspaceCompanies'),
    body: v.string(),
  },
  returns: v.id('accountActivities'),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const company = await requireAccessibleAccount(
      context,
      member,
      args.companyId,
      true,
    );
    const now = Date.now();

    return await context.db.insert('accountActivities', {
      workspaceId: args.workspaceId,
      companyId: company._id,
      kind: 'note',
      dueDate: null,
      body: normalizeNoteBody(args.body),
      createdBy: member._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});
