import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import {
  actualKindValidator,
  compareWithActuals,
  profitLineValidator,
} from './dealCostActuals';
import {
  rankedOffers,
  requireCosting,
  requireOpenRevision,
  termsOrderedOn,
} from './dealCostAccess';
import { requiredText } from './dealCostValidation';

const MAXIMUM_ACTUAL_ENTRIES = 200;
const CHINA_OFFSET_IN_MILLISECONDS = 28_800_000;

const todayInChina = () =>
  new Date(Date.now() + CHINA_OFFSET_IN_MILLISECONDS)
    .toISOString()
    .slice(0, 10);

const orderForCosting = (context: QueryCtx, costingId: Id<'dealCostings'>) =>
  context.db
    .query('supplierPurchaseOrders')
    .withIndex('by_costingId', (index) => index.eq('costingId', costingId))
    .unique();

const requireUnusedReference = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  reference: string,
) => {
  const existing = await context.db
    .query('supplierPurchaseOrders')
    .withIndex('by_workspaceId_and_reference', (index) =>
      index.eq('workspaceId', workspaceId).eq('reference', reference),
    )
    .first();
  if (existing !== null) throw new ConvexError('PURCHASE_ORDER_EXISTS');
};

export const place = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    expectedRevision: v.number(),
    quoteId: v.id('supplierQuotes'),
    // The profit the buyer agreed to; a newer quote or a later date changes it and stops the order.
    expectedProfitCnyMinor: v.number(),
    reference: v.string(),
    reason: v.optional(v.string()),
  },
  returns: v.id('supplierPurchaseOrders'),
  handler: async (context, args) => {
    const { member, costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    requireOpenRevision(costing, args.expectedRevision);
    const today = todayInChina();
    const offers = await rankedOffers(context, costing, today);
    const offer = offers.find(({ quote }) => quote._id === args.quoteId);
    if (offer === undefined) throw new ConvexError('QUOTE_NOT_CURRENT');
    if (!offer.evaluation.complete) throw new ConvexError('QUOTE_BLOCKED');
    if (offer.evaluation.profitCnyMinor !== args.expectedProfitCnyMinor)
      throw new ConvexError('PROFIT_CHANGED');
    const reason = args.reason?.trim() ?? '';
    const needsReason =
      offer.evaluation.profitCnyMinor < offers[0].evaluation.profitCnyMinor ||
      offer.evaluation.profitCnyMinor < 0;
    if (needsReason && reason === '') throw new ConvexError('REASON_REQUIRED');
    const reference = requiredText(args.reference, 'INVALID_REFERENCE');
    await requireUnusedReference(context, args.workspaceId, reference);
    const now = Date.now();
    await context.db.patch(costing._id, {
      status: 'ordered',
      revision: costing.revision + 1,
      updatedBy: member._id,
      updatedAt: now,
    });
    return context.db.insert('supplierPurchaseOrders', {
      workspaceId: args.workspaceId,
      costingId: costing._id,
      supplierId: offer.quote.supplierId,
      quoteId: offer.quote._id,
      reference,
      reason,
      dealTerms: termsOrderedOn(costing.terms, today),
      quoteTerms: offer.quote.terms,
      plan: offer.evaluation,
      orderedBy: member._id,
      orderedAt: now,
    });
  },
});

export const recordActual = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    kind: actualKindValidator,
    amountCnyMinor: v.number(),
    settled: v.boolean(),
    documentReference: v.string(),
  },
  returns: v.id('dealActualAmounts'),
  handler: async (context, args) => {
    const { member, costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    if (costing.status !== 'ordered') throw new ConvexError('ORDER_REQUIRED');
    // Negative amounts are allowed because credit notes correct earlier bills.
    if (!Number.isSafeInteger(args.amountCnyMinor))
      throw new ConvexError('INVALID_AMOUNT');
    const documentReference = requiredText(
      args.documentReference,
      'INVALID_REFERENCE',
    );
    const existing = await context.db
      .query('dealActualAmounts')
      .withIndex('by_costingId_and_kind_and_documentReference', (index) =>
        index
          .eq('costingId', costing._id)
          .eq('kind', args.kind)
          .eq('documentReference', documentReference),
      )
      .first();
    if (existing !== null) throw new ConvexError('DOCUMENT_ALREADY_RECORDED');
    const entries = await context.db
      .query('dealActualAmounts')
      .withIndex('by_costingId_and_kind_and_documentReference', (index) =>
        index.eq('costingId', costing._id),
      )
      .take(MAXIMUM_ACTUAL_ENTRIES);
    if (entries.length === MAXIMUM_ACTUAL_ENTRIES)
      throw new ConvexError('ACTUAL_LIMIT_REACHED');
    return context.db.insert('dealActualAmounts', {
      workspaceId: args.workspaceId,
      costingId: costing._id,
      kind: args.kind,
      amountCnyMinor: args.amountCnyMinor,
      settled: args.settled,
      documentReference,
      recordedBy: member._id,
      recordedAt: Date.now(),
    });
  },
});

export const profit = query({
  args: { workspaceId: v.id('workspaces'), costingId: v.id('dealCostings') },
  returns: v.object({
    purchaseOrderReference: v.string(),
    plannedProfitCnyMinor: v.number(),
    profitCnyMinor: v.number(),
    marginBasisPoints: v.union(v.number(), v.null()),
    final: v.boolean(),
    lines: v.array(profitLineValidator),
  }),
  handler: async (context, args) => {
    const { costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    const order = await orderForCosting(context, costing._id);
    if (order === null) throw new ConvexError('ORDER_REQUIRED');
    const entries = await context.db
      .query('dealActualAmounts')
      .withIndex('by_costingId_and_kind_and_documentReference', (index) =>
        index.eq('costingId', costing._id),
      )
      .take(MAXIMUM_ACTUAL_ENTRIES);
    return {
      purchaseOrderReference: order.reference,
      ...compareWithActuals(order.plan, entries),
    };
  },
});
