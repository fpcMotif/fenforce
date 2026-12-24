import { ConvexError, v } from 'convex/values';

import type { Doc } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { mutation, query } from '../_generated/server';
import {
  canAccessBuyer,
  requirePaymentManager,
  requirePaymentMember,
} from './access';
import { daysBetween, requireDate, requirePastDate } from './calendar';
import {
  currencyValidator,
  type Gate,
  letterOfCreditValidator,
  type Milestone,
  type MilestoneDates,
  milestoneValidator,
  paymentTermsPresetValidator,
  paymentTermValidator,
} from './contract';
import { requireLetterOfCredit } from './letterOfCredit';
import { parseRate, requirePositiveMinor } from './money';
import {
  type GateBlocker,
  orderPosition,
  type OrderPosition,
} from './orderPosition';
import { PAYMENT_TERMS_PRESETS, requirePaymentTerms } from './paymentTerms';
import {
  activeAllocations,
  listOpenOrders,
  recordEvent,
  requireEditableOrder,
  requireOrder,
  requireText,
} from './store';

const MAX_EVENTS = 200;

const MILESTONE_ORDER: Milestone[] = [
  'contractSigned',
  'productionStarted',
  'goodsReady',
  'shipped',
];

const GATE_OF_MILESTONE: Partial<Record<Milestone, Gate>> = {
  productionStarted: 'startProduction',
  shipped: 'shipGoods',
  documentsReleased: 'releaseDocuments',
};

const positionOf = async (
  context: QueryCtx,
  order: Doc<'paymentOrders'>,
  asOfDate: string,
) =>
  orderPosition(
    order,
    await activeAllocations(context, order._id),
    requireDate(asOfDate),
  );

export const create = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    companyId: v.id('workspaceCompanies'),
    reference: v.string(),
    currency: currencyValidator,
    totalMinor: v.number(),
    bookCurrency: currencyValidator,
    contractRate: v.string(),
    plannedShipmentDate: v.string(),
    paymentTerms: v.union(
      paymentTermsPresetValidator,
      v.array(paymentTermValidator),
    ),
  },
  returns: v.id('paymentOrders'),
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const company = await context.db.get(args.companyId);

    if (
      company === null ||
      !canAccessBuyer(member, company) ||
      company.deletedAt !== null
    ) {
      throw new ConvexError('BUYER_NOT_FOUND');
    }

    const reference = requireText(args.reference, 60);
    const sameReference = await context.db
      .query('paymentOrders')
      .withIndex('by_workspaceId_and_reference', (index) =>
        index.eq('workspaceId', args.workspaceId).eq('reference', reference),
      )
      .first();

    if (sameReference !== null) {
      throw new ConvexError('ORDER_REFERENCE_TAKEN');
    }

    const orderId = await context.db.insert('paymentOrders', {
      workspaceId: args.workspaceId,
      companyId: args.companyId,
      revision: 1,
      reference,
      status: 'open',
      currency: args.currency,
      totalMinor: requirePositiveMinor(args.totalMinor),
      bookCurrency: args.bookCurrency,
      contractRateScaled: parseRate(args.contractRate),
      plannedShipmentDate: requireDate(args.plannedShipmentDate),
      paymentTerms: requirePaymentTerms(
        typeof args.paymentTerms === 'string'
          ? PAYMENT_TERMS_PRESETS[args.paymentTerms]
          : args.paymentTerms,
      ),
      milestones: {
        contractSigned: null,
        productionStarted: null,
        goodsReady: null,
        shipped: null,
        documentsPresented: null,
        documentsReleased: null,
      },
      letterOfCredit: null,
      isSettled: false,
      createdBy: member._id,
      updatedAt: Date.now(),
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId,
      receiptId: null,
      actorId: member._id,
      kind: 'orderCreated',
      detail: { reference, totalMinor: args.totalMinor },
    });

    return orderId;
  },
});

export const recordLetterOfCredit = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    orderId: v.id('paymentOrders'),
    expectedRevision: v.number(),
    letterOfCredit: letterOfCreditValidator,
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const { order } = await requireEditableOrder(
      context,
      member,
      args.orderId,
      args.expectedRevision,
    );

    if (!order.paymentTerms.some((term) => term.method === 'letterOfCredit')) {
      throw new ConvexError('ORDER_HAS_NO_LETTER_OF_CREDIT_TERM');
    }

    const letterOfCredit = requireLetterOfCredit(args.letterOfCredit);
    await context.db.patch(order._id, {
      letterOfCredit,
      revision: order.revision + 1,
      updatedAt: Date.now(),
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: order._id,
      receiptId: null,
      actorId: member._id,
      kind: 'letterOfCreditRecorded',
      detail: { before: order.letterOfCredit, after: letterOfCredit },
    });

    return null;
  },
});

const hasMilestonesInOrder = (milestones: MilestoneDates) => {
  const mainDates = MILESTONE_ORDER.map(
    (milestone) => milestones[milestone],
  ).filter((date) => date !== null);
  const isMainInOrder = mainDates.every(
    (date, index) => index === 0 || (mainDates[index - 1] ?? date) <= date,
  );
  const { shipped } = milestones;
  const areDocumentsAfterShipment = [
    milestones.documentsPresented,
    milestones.documentsReleased,
  ].every((date) => date === null || (shipped !== null && shipped <= date));

  return (
    milestones.contractSigned !== null &&
    isMainInOrder &&
    areDocumentsAfterShipment
  );
};

const blockersOfMilestone = (position: OrderPosition, milestone: Milestone) => {
  const gate = GATE_OF_MILESTONE[milestone];

  return gate === undefined ? [] : position.gates[gate];
};

const requireOverrideReason = (
  reason: string | undefined,
  previousDate: string | null,
  blockers: GateBlocker[],
) => {
  if (reason === undefined) {
    throw new ConvexError(
      previousDate === null
        ? { code: 'PAYMENT_GATE_CLOSED', blockers }
        : { code: 'MILESTONE_ALREADY_RECORDED', previousDate },
    );
  }

  return requireText(reason, 500);
};

export const recordMilestone = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    orderId: v.id('paymentOrders'),
    expectedRevision: v.number(),
    milestone: milestoneValidator,
    date: v.string(),
    overrideReason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const { order } = await requireEditableOrder(
      context,
      member,
      args.orderId,
      args.expectedRevision,
    );
    const date = requirePastDate(args.date, Date.now());
    const milestones = { ...order.milestones, [args.milestone]: date };

    if (!hasMilestonesInOrder(milestones)) {
      throw new ConvexError('MILESTONE_OUT_OF_ORDER');
    }

    const previousDate = order.milestones[args.milestone];
    const blockers = blockersOfMilestone(
      await positionOf(context, order, date),
      args.milestone,
    );
    const isOverride = previousDate !== null || blockers.length > 0;
    const reason = isOverride
      ? requireOverrideReason(args.overrideReason, previousDate, blockers)
      : null;

    if (isOverride) {
      await requirePaymentManager(context, args.workspaceId);
    }

    await context.db.patch(order._id, {
      milestones,
      revision: order.revision + 1,
      updatedAt: Date.now(),
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: order._id,
      receiptId: null,
      actorId: member._id,
      kind: isOverride ? 'milestoneOverridden' : 'milestoneRecorded',
      detail: {
        milestone: args.milestone,
        date,
        previousDate,
        blockers,
        reason,
      },
    });

    return null;
  },
});

export const cancel = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    orderId: v.id('paymentOrders'),
    expectedRevision: v.number(),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentManager(context, args.workspaceId);
    const { order } = await requireEditableOrder(
      context,
      member,
      args.orderId,
      args.expectedRevision,
    );
    const reason = requireText(args.reason, 500);

    if ((await activeAllocations(context, order._id)).length > 0) {
      throw new ConvexError('ORDER_STILL_HOLDS_MONEY');
    }

    await context.db.patch(order._id, {
      status: 'cancelled',
      revision: order.revision + 1,
      updatedAt: Date.now(),
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: order._id,
      receiptId: null,
      actorId: member._id,
      kind: 'orderCancelled',
      detail: { reason },
    });

    return null;
  },
});

export const get = query({
  args: {
    workspaceId: v.id('workspaces'),
    orderId: v.id('paymentOrders'),
    asOfDate: v.string(),
  },
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const { order, buyerName } = await requireOrder(
      context,
      member,
      args.orderId,
    );

    return {
      order,
      buyerName,
      position: await positionOf(context, order, args.asOfDate),
      events: await context.db
        .query('paymentEvents')
        .withIndex('by_orderId', (index) => index.eq('orderId', order._id))
        .order('desc')
        .take(MAX_EVENTS),
    };
  },
});

type CurrencyTotals = {
  outstandingMinor: number;
  overdueMinor: number;
  dueWithin7DaysMinor: number;
  dueWithin30DaysMinor: number;
  dueLaterMinor: number;
  noDueDateYetMinor: number;
};

const forecastBucket = (
  dueDate: string | null,
  asOfDate: string,
): Exclude<keyof CurrencyTotals, 'outstandingMinor'> => {
  if (dueDate === null) {
    return 'noDueDateYetMinor';
  }

  const daysLeft = daysBetween(asOfDate, dueDate);

  if (daysLeft < 0) {
    return 'overdueMinor';
  }

  if (daysLeft <= 7) {
    return 'dueWithin7DaysMinor';
  }

  return daysLeft <= 30 ? 'dueWithin30DaysMinor' : 'dueLaterMinor';
};

const addToTotals = (
  totals: Record<string, CurrencyTotals>,
  currency: string,
  position: OrderPosition,
  asOfDate: string,
) => {
  const current = totals[currency] ?? {
    outstandingMinor: 0,
    overdueMinor: 0,
    dueWithin7DaysMinor: 0,
    dueWithin30DaysMinor: 0,
    dueLaterMinor: 0,
    noDueDateYetMinor: 0,
  };
  current.outstandingMinor += position.outstandingMinor;

  for (const stage of position.stages) {
    current[forecastBucket(stage.dueDate, asOfDate)] += stage.outstandingMinor;
  }

  totals[currency] = current;
};

export const listOpen = query({
  args: { workspaceId: v.id('workspaces'), asOfDate: v.string() },
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const { openOrders, isComplete } = await listOpenOrders(context, member);
    const orders = await Promise.all(
      openOrders.map(async ({ order, buyerName }) => ({
        orderId: order._id,
        revision: order.revision,
        reference: order.reference,
        currency: order.currency,
        buyerName,
        position: await positionOf(context, order, args.asOfDate),
      })),
    );
    const totalsByCurrency: Record<string, CurrencyTotals> = {};

    for (const { currency, position } of orders) {
      addToTotals(totalsByCurrency, currency, position, args.asOfDate);
    }

    return {
      orders: [...orders].sort(
        (first, second) =>
          Math.max(
            ...second.position.stages.map(({ daysOverdue }) => daysOverdue),
          ) -
          Math.max(
            ...first.position.stages.map(({ daysOverdue }) => daysOverdue),
          ),
      ),
      totalsByCurrency,
      isComplete,
    };
  },
});
