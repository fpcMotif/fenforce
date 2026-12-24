import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query } from './_generated/server';
import { requireWorkspaceAdmin } from './authorization';
import {
  MAXIMUM_QUOTES_PER_DEAL,
  rankedOffers,
  requireCosting,
  requireOpenRevision,
  saveTerms,
} from './dealCostAccess';
import {
  costKindValidator,
  dealTermsValidator,
  quoteEvaluationValidator,
  supplierQuoteTermsValidator,
  tradeCurrencyValidator,
} from './dealCostContract';
import { allocateMinor, lineTotalMinor, toCnyMinor } from './dealCostMoney';
import {
  requireDate,
  requiredText,
  validateDealTerms,
  validateQuoteTerms,
} from './dealCostValidation';

const MAXIMUM_SHARED_DEALS = 20;
const costingValidator = v.object({
  _id: v.id('dealCostings'),
  _creationTime: v.number(),
  workspaceId: v.id('workspaces'),
  companyId: v.union(v.id('workspaceCompanies'), v.null()),
  revision: v.number(),
  status: v.union(v.literal('open'), v.literal('ordered')),
  terms: dealTermsValidator,
  createdBy: v.id('workspaceMembers'),
  updatedBy: v.id('workspaceMembers'),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const create = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    companyId: v.optional(v.id('workspaceCompanies')),
    terms: dealTermsValidator,
  },
  returns: v.id('dealCostings'),
  handler: async (context, args) => {
    const member = await requireWorkspaceAdmin(context, args.workspaceId);
    const companyId = args.companyId ?? null;
    if (companyId !== null) {
      const company = await context.db.get(companyId);
      if (
        company?.workspaceId !== args.workspaceId ||
        company.deletedAt !== null
      )
        throw new ConvexError('COMPANY_NOT_FOUND');
    }
    const now = Date.now();
    return context.db.insert('dealCostings', {
      workspaceId: args.workspaceId,
      companyId,
      revision: 1,
      status: 'open',
      terms: validateDealTerms(args.terms),
      createdBy: member._id,
      updatedBy: member._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const list = query({
  args: {
    workspaceId: v.id('workspaces'),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(costingValidator),
  handler: async (context, args) => {
    await requireWorkspaceAdmin(context, args.workspaceId);
    return context.db
      .query('dealCostings')
      .withIndex('by_workspaceId', (index) =>
        index.eq('workspaceId', args.workspaceId),
      )
      .order('desc')
      .paginate(args.paginationOpts);
  },
});

export const revise = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    expectedRevision: v.number(),
    terms: dealTermsValidator,
  },
  returns: v.null(),
  handler: async (context, args) => {
    const { member, costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    requireOpenRevision(costing, args.expectedRevision);
    await saveTerms(
      context,
      costing,
      validateDealTerms(args.terms),
      member._id,
    );
    return null;
  },
});

export const recordQuote = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    supplierId: v.id('suppliers'),
    reference: v.string(),
    terms: supplierQuoteTermsValidator,
  },
  returns: v.id('supplierQuotes'),
  handler: async (context, args) => {
    const { member, costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    if (costing.status !== 'open') throw new ConvexError('COSTING_ORDERED');
    const supplier = await context.db.get(args.supplierId);
    if (supplier?.workspaceId !== args.workspaceId)
      throw new ConvexError('SUPPLIER_NOT_FOUND');
    validateQuoteTerms(args.terms);
    const quotes = await context.db
      .query('supplierQuotes')
      .withIndex('by_costingId', (index) => index.eq('costingId', costing._id))
      .take(MAXIMUM_QUOTES_PER_DEAL);
    if (quotes.length === MAXIMUM_QUOTES_PER_DEAL)
      throw new ConvexError('QUOTE_LIMIT_REACHED');
    return context.db.insert('supplierQuotes', {
      workspaceId: args.workspaceId,
      costingId: costing._id,
      supplierId: args.supplierId,
      reference: requiredText(args.reference, 'INVALID_REFERENCE'),
      terms: args.terms,
      recordedBy: member._id,
      recordedAt: Date.now(),
    });
  },
});

export const compare = query({
  args: {
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    // Supplied by the caller because a cached query would keep yesterday's date.
    today: v.string(),
  },
  returns: v.object({
    revision: v.number(),
    status: v.union(v.literal('open'), v.literal('ordered')),
    offers: v.array(
      v.object({
        quoteId: v.id('supplierQuotes'),
        supplierId: v.id('suppliers'),
        supplierName: v.string(),
        reference: v.string(),
        evaluation: quoteEvaluationValidator,
      }),
    ),
  }),
  handler: async (context, args) => {
    requireDate(args.today);
    const { costing } = await requireCosting(
      context,
      args.workspaceId,
      args.costingId,
    );
    const offers = await rankedOffers(context, costing, args.today);
    return {
      revision: costing.revision,
      status: costing.status,
      offers: await Promise.all(
        offers.map(async ({ quote, evaluation }) => ({
          quoteId: quote._id,
          supplierId: quote.supplierId,
          supplierName: (await context.db.get(quote.supplierId))?.name ?? '',
          reference: quote.reference,
          evaluation,
        })),
      ),
    };
  },
});

const sharingWeight = (
  costing: Doc<'dealCostings'>,
  basis: 'value' | 'weight' | 'volume',
) => {
  const { terms } = costing;
  if (basis === 'weight') return terms.grossWeightGrams;
  if (basis === 'volume') return terms.volumeCubicCentimetres;
  return toCnyMinor(
    lineTotalMinor(terms.quantityMilli, terms.sellUnitPriceMicros),
    terms.sellCurrency,
    terms.cnyMicrosPerUnit,
  );
};

export const shareCost = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    deals: v.array(
      v.object({
        costingId: v.id('dealCostings'),
        expectedRevision: v.number(),
      }),
    ),
    basis: v.union(
      v.literal('value'),
      v.literal('weight'),
      v.literal('volume'),
    ),
    kind: costKindValidator,
    amountMinor: v.number(),
    currency: tradeCurrencyValidator,
  },
  returns: v.array(v.number()),
  handler: async (context, args) => {
    const ids = new Set<Id<'dealCostings'>>(
      args.deals.map((deal) => deal.costingId),
    );
    if (
      ids.size !== args.deals.length ||
      ids.size < 2 ||
      ids.size > MAXIMUM_SHARED_DEALS
    )
      throw new ConvexError('INVALID_SHARED_DEALS');
    if (!Number.isSafeInteger(args.amountMinor) || args.amountMinor <= 0)
      throw new ConvexError('INVALID_COST');
    const loaded = await Promise.all(
      args.deals.map(async (deal) => {
        const access = await requireCosting(
          context,
          args.workspaceId,
          deal.costingId,
        );
        requireOpenRevision(access.costing, deal.expectedRevision);
        return access;
      }),
    );
    const shares = allocateMinor(
      args.amountMinor,
      loaded.map(({ costing }) => sharingWeight(costing, args.basis)),
    );
    for (const [index, { costing, member }] of loaded.entries())
      await saveTerms(
        context,
        costing,
        validateDealTerms({
          ...costing.terms,
          costs: [
            ...costing.terms.costs,
            {
              kind: args.kind,
              amountMinor: shares[index],
              currency: args.currency,
            },
          ],
        }),
        member._id,
      );
    return shares;
  },
});
