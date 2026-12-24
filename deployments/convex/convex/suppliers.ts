import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { requireWorkspaceAdmin } from './authorization';
import { requiredText } from './dealCostValidation';

const supplierValidator = v.object({
  _id: v.id('suppliers'),
  _creationTime: v.number(),
  workspaceId: v.id('workspaces'),
  name: v.string(),
  createdBy: v.id('workspaceMembers'),
  createdAt: v.number(),
});

export const create = mutation({
  args: { workspaceId: v.id('workspaces'), name: v.string() },
  returns: v.id('suppliers'),
  handler: async (context, args) => {
    const member = await requireWorkspaceAdmin(context, args.workspaceId);
    return context.db.insert('suppliers', {
      workspaceId: args.workspaceId,
      name: requiredText(args.name, 'INVALID_SUPPLIER_NAME'),
      createdBy: member._id,
      createdAt: Date.now(),
    });
  },
});

export const list = query({
  args: {
    workspaceId: v.id('workspaces'),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(supplierValidator),
  handler: async (context, args) => {
    await requireWorkspaceAdmin(context, args.workspaceId);
    return context.db
      .query('suppliers')
      .withIndex('by_workspaceId_and_name', (index) =>
        index.eq('workspaceId', args.workspaceId),
      )
      .paginate(args.paginationOpts);
  },
});
