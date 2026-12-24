import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { canAccessBuyer } from './access';

export const MAX_ALLOCATIONS = 50;
const MAX_OPEN_ORDERS = 200;

export const requireText = (value: string, maximumLength: number) => {
  const text = value.trim();

  if (text.length === 0 || text.length > maximumLength) {
    throw new ConvexError('INVALID_TEXT');
  }

  return text;
};

const accessibleBuyer = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  order: Doc<'paymentOrders'>,
) => {
  const company = await context.db.get(order.companyId);

  return company !== null && canAccessBuyer(member, company) ? company : null;
};

export const requireOrder = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  orderId: Id<'paymentOrders'>,
) => {
  const order = await context.db.get(orderId);

  if (order === null || order.workspaceId !== member.workspaceId) {
    throw new ConvexError('ORDER_NOT_FOUND');
  }

  const buyer = await accessibleBuyer(context, member, order);

  if (buyer === null) {
    throw new ConvexError('ORDER_NOT_FOUND');
  }

  return { order, buyerName: buyer.name };
};

export const requireEditableOrder = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  orderId: Id<'paymentOrders'>,
  expectedRevision: number,
) => {
  const found = await requireOrder(context, member, orderId);
  const { order } = found;

  if (order.status === 'cancelled') {
    throw new ConvexError('ORDER_CANCELLED');
  }

  if (order.revision !== expectedRevision) {
    throw new ConvexError('ORDER_CHANGED');
  }

  return found;
};

export const listOpenOrders = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
) => {
  const found = await context.db
    .query('paymentOrders')
    .withIndex('by_workspaceId_and_status_and_isSettled', (index) =>
      index
        .eq('workspaceId', member.workspaceId)
        .eq('status', 'open')
        .eq('isSettled', false),
    )
    .take(MAX_OPEN_ORDERS + 1);
  const orders = await Promise.all(
    found.slice(0, MAX_OPEN_ORDERS).map(async (order) => {
      const buyer = await accessibleBuyer(context, member, order);

      return buyer === null ? null : { order, buyerName: buyer.name };
    }),
  );

  return {
    openOrders: orders.filter((order) => order !== null),
    isComplete: found.length <= MAX_OPEN_ORDERS,
  };
};

export const requireReceipt = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  receiptId: Id<'paymentReceipts'>,
) => {
  const receipt = await context.db.get(receiptId);

  if (receipt === null || receipt.workspaceId !== workspaceId) {
    throw new ConvexError('RECEIPT_NOT_FOUND');
  }

  if (receipt.status === 'voided') {
    throw new ConvexError('RECEIPT_VOIDED');
  }

  return receipt;
};

export const activeAllocations = (
  context: QueryCtx,
  orderId: Id<'paymentOrders'>,
) =>
  context.db
    .query('paymentAllocations')
    .withIndex('by_orderId_and_isReversed', (index) =>
      index.eq('orderId', orderId).eq('isReversed', false),
    )
    .take(MAX_ALLOCATIONS);

// Under a letter of credit the money comes from the bank, not from the buyer.
export const expectedPayersOf = (
  order: Doc<'paymentOrders'>,
  buyerName: string,
) =>
  order.letterOfCredit === null
    ? [buyerName]
    : [buyerName, order.letterOfCredit.payingBank];

export const recordEvent = (
  context: MutationCtx,
  event: Pick<
    Doc<'paymentEvents'>,
    'workspaceId' | 'orderId' | 'receiptId' | 'actorId' | 'kind'
  > & { detail: Record<string, unknown> },
) =>
  context.db.insert('paymentEvents', {
    ...event,
    detail: JSON.stringify(event.detail),
    occurredAt: Date.now(),
  });
