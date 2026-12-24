import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { mutation, query } from '../_generated/server';
import { requirePaymentManager, requirePaymentMember } from './access';
import { requireDate, requirePastDate } from './calendar';
import { currencyValidator } from './contract';
import {
  parseRate,
  requireNonNegativeMinor,
  requirePositiveMinor,
} from './money';
import { orderPosition } from './orderPosition';
import {
  bankChargeLimitMinor,
  isExpectedPayer,
  matchReceiptToOrder,
} from './receiptMatching';
import {
  activeAllocations,
  expectedPayersOf,
  listOpenOrders,
  MAX_ALLOCATIONS,
  recordEvent,
  requireEditableOrder,
  requireReceipt,
  requireText,
} from './store';

const MAX_WAITING_RECEIPTS = 100;

const receiptArgs = {
  bankReference: v.string(),
  receivedDate: v.string(),
  payerName: v.string(),
  paymentNote: v.string(),
  currency: currencyValidator,
  amountMinor: v.number(),
  bookCurrency: currencyValidator,
  bookRate: v.string(),
};

const isSameReceipt = (
  receipt: Doc<'paymentReceipts'>,
  details: Pick<
    Doc<'paymentReceipts'>,
    | 'receivedDate'
    | 'payerName'
    | 'paymentNote'
    | 'currency'
    | 'amountMinor'
    | 'bookCurrency'
    | 'rateScaled'
  >,
) =>
  receipt.status === 'active' &&
  receipt.receivedDate === details.receivedDate &&
  receipt.payerName === details.payerName &&
  receipt.paymentNote === details.paymentNote &&
  receipt.currency === details.currency &&
  receipt.amountMinor === details.amountMinor &&
  receipt.bookCurrency === details.bookCurrency &&
  receipt.rateScaled === details.rateScaled;

export const record = mutation({
  args: { workspaceId: v.id('workspaces'), ...receiptArgs },
  returns: v.id('paymentReceipts'),
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const bankReference = requireText(args.bankReference, 100).toUpperCase();
    const paymentNote = args.paymentNote.trim();

    if (paymentNote.length > 500) {
      throw new ConvexError('INVALID_TEXT');
    }

    const details = {
      receivedDate: requirePastDate(args.receivedDate, Date.now()),
      payerName: requireText(args.payerName, 200),
      paymentNote,
      currency: args.currency,
      amountMinor: requirePositiveMinor(args.amountMinor),
      bookCurrency: args.bookCurrency,
      rateScaled: parseRate(args.bookRate),
    };
    const existing = await context.db
      .query('paymentReceipts')
      .withIndex('by_workspaceId_and_bankReference', (index) =>
        index
          .eq('workspaceId', args.workspaceId)
          .eq('bankReference', bankReference),
      )
      .order('desc')
      .first();

    if (existing !== null && existing.status === 'active') {
      // A retry of the same bank line must not count the money twice.
      if (isSameReceipt(existing, details)) {
        return existing._id;
      }

      throw new ConvexError('BANK_REFERENCE_ALREADY_RECORDED');
    }

    const receiptId = await context.db.insert('paymentReceipts', {
      workspaceId: args.workspaceId,
      bankReference,
      ...details,
      unallocatedMinor: details.amountMinor,
      status: 'active',
      payerApproval: null,
      recordedBy: member._id,
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: null,
      receiptId,
      actorId: member._id,
      kind: 'receiptRecorded',
      detail: { bankReference, amountMinor: details.amountMinor },
    });

    return receiptId;
  },
});

export const approvePayer = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    receiptId: v.id('paymentReceipts'),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentManager(context, args.workspaceId);
    const receipt = await requireReceipt(
      context,
      args.workspaceId,
      args.receiptId,
    );
    const reason = requireText(args.reason, 500);
    await context.db.patch(receipt._id, {
      payerApproval: { approvedBy: member._id, reason },
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: null,
      receiptId: receipt._id,
      actorId: member._id,
      kind: 'payerApproved',
      detail: { payerName: receipt.payerName, reason },
    });

    return null;
  },
});

export const suggestOrders = query({
  args: {
    workspaceId: v.id('workspaces'),
    receiptId: v.id('paymentReceipts'),
    asOfDate: v.string(),
  },
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const asOfDate = requireDate(args.asOfDate);
    const receipt = await requireReceipt(
      context,
      args.workspaceId,
      args.receiptId,
    );
    const { openOrders, isComplete } = await listOpenOrders(context, member);
    const matches = await Promise.all(
      openOrders.map(async ({ order, buyerName }) => {
        const match = matchReceiptToOrder(
          { ...receipt, availableMinor: receipt.unallocatedMinor },
          {
            reference: order.reference,
            expectedPayers: expectedPayersOf(order, buyerName),
            currency: order.currency,
            position: orderPosition(
              order,
              await activeAllocations(context, order._id),
              asOfDate,
            ),
          },
        );

        return match === null || order.bookCurrency !== receipt.bookCurrency
          ? null
          : {
              orderId: order._id,
              revision: order.revision,
              reference: order.reference,
              ...match,
            };
      }),
    );

    return {
      suggestions: matches
        .filter((match) => match !== null)
        .sort((first, second) => {
          const strongFirst =
            Number(second.strength === 'strong') -
            Number(first.strength === 'strong');

          return strongFirst === 0
            ? second.reasons.length - first.reasons.length
            : strongFirst;
        }),
      isComplete,
    };
  },
});

const requirePayerAllowed = (
  receipt: Doc<'paymentReceipts'>,
  expectedPayers: string[],
) => {
  if (
    receipt.payerApproval === null &&
    !isExpectedPayer(receipt.payerName, expectedPayers)
  ) {
    throw new ConvexError({
      code: 'PAYER_NOT_EXPECTED',
      payerName: receipt.payerName,
      expectedPayers,
    });
  }
};

const requireSameCurrencies = (
  order: Doc<'paymentOrders'>,
  receipt: Doc<'paymentReceipts'>,
) => {
  if (
    order.currency !== receipt.currency ||
    order.bookCurrency !== receipt.bookCurrency
  ) {
    throw new ConvexError('CURRENCY_MISMATCH');
  }
};

const settleOrder = async (
  context: MutationCtx,
  order: Doc<'paymentOrders'>,
  settlementMinor: number,
) => {
  const allocations = await activeAllocations(context, order._id);

  if (allocations.length >= MAX_ALLOCATIONS) {
    throw new ConvexError('TOO_MANY_ALLOCATIONS');
  }

  const outstandingMinor = allocations.reduce(
    (remaining, allocation) =>
      remaining - allocation.amountMinor - allocation.bankChargesMinor,
    order.totalMinor,
  );

  if (settlementMinor > outstandingMinor) {
    throw new ConvexError({
      code: 'MORE_THAN_ORDER_OWES',
      outstandingMinor,
    });
  }

  await context.db.patch(order._id, {
    isSettled: settlementMinor === outstandingMinor,
    revision: order.revision + 1,
    updatedAt: Date.now(),
  });
};

export const allocate = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    receiptId: v.id('paymentReceipts'),
    orderId: v.id('paymentOrders'),
    expectedRevision: v.number(),
    amountMinor: v.number(),
    bankChargesMinor: v.number(),
  },
  returns: v.id('paymentAllocations'),
  handler: async (context, args) => {
    const member = await requirePaymentMember(context, args.workspaceId);
    const receipt = await requireReceipt(
      context,
      args.workspaceId,
      args.receiptId,
    );
    const { order, buyerName } = await requireEditableOrder(
      context,
      member,
      args.orderId,
      args.expectedRevision,
    );
    const amountMinor = requirePositiveMinor(args.amountMinor);
    const bankChargesMinor = requireNonNegativeMinor(args.bankChargesMinor);
    requireSameCurrencies(order, receipt);

    if (amountMinor > receipt.unallocatedMinor) {
      throw new ConvexError('MORE_THAN_RECEIVED');
    }

    if (bankChargesMinor > bankChargeLimitMinor(order.currency)) {
      throw new ConvexError('BANK_CHARGES_TOO_HIGH');
    }

    requirePayerAllowed(receipt, expectedPayersOf(order, buyerName));
    await settleOrder(context, order, amountMinor + bankChargesMinor);
    await context.db.patch(receipt._id, {
      unallocatedMinor: receipt.unallocatedMinor - amountMinor,
    });
    const allocationId = await context.db.insert('paymentAllocations', {
      receiptId: receipt._id,
      orderId: order._id,
      amountMinor,
      bankChargesMinor,
      receiptRateScaled: receipt.rateScaled,
      isReversed: false,
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: order._id,
      receiptId: receipt._id,
      actorId: member._id,
      kind: 'moneyAllocated',
      detail: { allocationId, amountMinor, bankChargesMinor },
    });

    return allocationId;
  },
});

const requireActiveAllocation = async (
  context: QueryCtx,
  allocationId: Id<'paymentAllocations'>,
) => {
  const allocation = await context.db.get(allocationId);

  if (allocation === null || allocation.isReversed) {
    throw new ConvexError('ALLOCATION_NOT_FOUND');
  }

  return allocation;
};

export const reverseAllocation = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    allocationId: v.id('paymentAllocations'),
    expectedRevision: v.number(),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentManager(context, args.workspaceId);
    const allocation = await requireActiveAllocation(
      context,
      args.allocationId,
    );
    const { order } = await requireEditableOrder(
      context,
      member,
      allocation.orderId,
      args.expectedRevision,
    );
    const receipt = await requireReceipt(
      context,
      args.workspaceId,
      allocation.receiptId,
    );
    const reason = requireText(args.reason, 500);
    await context.db.patch(allocation._id, { isReversed: true });
    await context.db.patch(receipt._id, {
      unallocatedMinor: receipt.unallocatedMinor + allocation.amountMinor,
    });
    await context.db.patch(order._id, {
      isSettled: false,
      revision: order.revision + 1,
      updatedAt: Date.now(),
    });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: order._id,
      receiptId: receipt._id,
      actorId: member._id,
      kind: 'allocationReversed',
      detail: { allocationId: allocation._id, reason },
    });

    return null;
  },
});

export const voidReceipt = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    receiptId: v.id('paymentReceipts'),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (context, args) => {
    const member = await requirePaymentManager(context, args.workspaceId);
    const receipt = await requireReceipt(
      context,
      args.workspaceId,
      args.receiptId,
    );
    const reason = requireText(args.reason, 500);

    if (receipt.unallocatedMinor !== receipt.amountMinor) {
      throw new ConvexError('RECEIPT_STILL_ALLOCATED');
    }

    await context.db.patch(receipt._id, { status: 'voided' });
    await recordEvent(context, {
      workspaceId: args.workspaceId,
      orderId: null,
      receiptId: receipt._id,
      actorId: member._id,
      kind: 'receiptVoided',
      detail: { reason },
    });

    return null;
  },
});

export const listUnallocated = query({
  args: { workspaceId: v.id('workspaces') },
  handler: async (context, args) => {
    await requirePaymentMember(context, args.workspaceId);
    const receipts = await context.db
      .query('paymentReceipts')
      .withIndex('by_workspaceId_and_status_and_unallocatedMinor', (index) =>
        index
          .eq('workspaceId', args.workspaceId)
          .eq('status', 'active')
          .gt('unallocatedMinor', 0),
      )
      .take(MAX_WAITING_RECEIPTS + 1);

    return {
      receipts: receipts.slice(0, MAX_WAITING_RECEIPTS),
      isComplete: receipts.length <= MAX_WAITING_RECEIPTS,
    };
  },
});
