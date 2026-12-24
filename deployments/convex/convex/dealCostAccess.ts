import { ConvexError } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { requireWorkspaceAdmin } from './authorization';
import type { DealTerms } from './dealCostContract';
import { evaluateQuote, rankEvaluations } from './dealCostEvaluation';

export const MAXIMUM_QUOTES_PER_DEAL = 50;

export const requireCosting = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  costingId: Id<'dealCostings'>,
) => {
  const member = await requireWorkspaceAdmin(context, workspaceId);
  const costing = await context.db.get(costingId);
  if (costing === null || costing.workspaceId !== workspaceId)
    throw new ConvexError('COSTING_NOT_FOUND');
  return { member, costing };
};

export const requireOpenRevision = (
  costing: Doc<'dealCostings'>,
  expectedRevision: number,
) => {
  if (costing.status !== 'open') throw new ConvexError('COSTING_ORDERED');
  if (costing.revision !== expectedRevision)
    throw new ConvexError('COSTING_CHANGED');
};

export const saveTerms = (
  context: MutationCtx,
  costing: Doc<'dealCostings'>,
  terms: DealTerms,
  memberId: Id<'workspaceMembers'>,
) =>
  context.db.patch(costing._id, {
    terms,
    revision: costing.revision + 1,
    updatedBy: memberId,
    updatedAt: Date.now(),
  });

// A costing opened last week is priced as if ordered today, so lead times stay honest.
export const termsOrderedOn = (terms: DealTerms, today: string): DealTerms => ({
  ...terms,
  orderDate: today > terms.orderDate ? today : terms.orderDate,
});

export const rankedOffers = async (
  context: QueryCtx,
  costing: Doc<'dealCostings'>,
  today: string,
) => {
  const quotes = await context.db
    .query('supplierQuotes')
    .withIndex('by_costingId', (index) => index.eq('costingId', costing._id))
    .order('desc')
    .take(MAXIMUM_QUOTES_PER_DEAL);
  // Newest first, so the first quote met for a supplier is its current one.
  const current = quotes.filter(
    (quote, index) =>
      quotes.findIndex((other) => other.supplierId === quote.supplierId) ===
      index,
  );
  const terms = termsOrderedOn(costing.terms, today);
  return rankEvaluations(
    current.map((quote) => ({
      quote,
      evaluation: evaluateQuote(terms, quote.terms),
    })),
  );
};
