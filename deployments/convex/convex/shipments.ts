import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { ConvexError, v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { canAccessAccount, requireSalesMember } from './accountPolicy';
import { validateAccountPageSize } from './accountQueryContract';
import { memberDisplayName } from './memberDisplayName';
import { operationPayload } from './operationReceipt';
import {
  readShipmentReceipt,
  requireShipment,
  saveShipmentEvent,
} from './shipmentAccess';
import { assessShipment } from './shipmentAssessment';
import { applyShipmentCommand, splitShipment } from './shipmentCommands';
import {
  shipmentAlertValidator,
  shipmentAssessmentValidator,
  shipmentCommandValidator,
  shipmentEventFields,
  shipmentPlanValidator,
} from './shipmentContract';
import { latestLocalDate } from './shipmentDates';
import { insertLot, lotReference, readOrderShipments } from './shippingOrders';
import { salesDate, salesRequire, salesText } from './salesValidation';

const ATTENTION_SCAN_LIMIT = 300;

const commandEnvironment = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  order: Doc<'shippingOrders'>,
  shipment: Doc<'shipments'>,
  now: number,
) => {
  const shipments = await readOrderShipments(context, order._id);
  return {
    order,
    siblings: shipments.filter((sibling) => sibling._id !== shipment._id),
    latestAllowedDate: latestLocalDate(now),
    canWaiveInspection: member.role === 'manager',
  };
};

export const execute = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    operationId: v.string(),
    shipmentId: v.id('shipments'),
    expectedRevision: v.number(),
    command: shipmentCommandValidator,
  },
  returns: v.object({ revision: v.number() }),
  handler: async (context, args) => {
    const { member, shipment, order } = await requireShipment(
      context,
      args.workspaceId,
      args.shipmentId,
    );
    const payload = operationPayload({
      ...args,
      operation: 'execute',
      command: operationPayload(args.command),
    });
    const receipt = await readShipmentReceipt(
      context,
      member,
      args.operationId,
      payload,
    );
    if (receipt !== null) return { revision: receipt.revision };
    salesRequire(
      args.expectedRevision === shipment.revision,
      'SHIPMENT_CHANGED',
    );
    const now = Date.now();
    const next = applyShipmentCommand(
      shipment,
      args.command,
      await commandEnvironment(context, member, order, shipment, now),
    );
    const revision = shipment.revision + 1;
    await context.db.patch(shipment._id, {
      status: next.status,
      milestones: next.milestones,
      production: next.production,
      inspection: next.inspection,
      booking: next.booking,
      delivery: next.delivery,
      revision,
      updatedAt: now,
    });
    await saveShipmentEvent(context, member, {
      shippingOrderId: order._id,
      shipmentId: shipment._id,
      operationId: args.operationId,
      payload,
      revision,
      command: args.command,
    });
    return { revision };
  },
});

export const split = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    operationId: v.string(),
    shipmentId: v.id('shipments'),
    expectedRevision: v.number(),
    quantityMilli: v.number(),
    plan: shipmentPlanValidator,
    reason: v.string(),
  },
  returns: v.id('shipments'),
  handler: async (context, args) => {
    const { member, shipment, order } = await requireShipment(
      context,
      args.workspaceId,
      args.shipmentId,
    );
    const payload = operationPayload({
      ...args,
      operation: 'split',
      plan: operationPayload(args.plan),
    });
    const receipt = await readShipmentReceipt(
      context,
      member,
      args.operationId,
      payload,
    );
    if (receipt?.shipmentId) return receipt.shipmentId;
    salesRequire(
      args.expectedRevision === shipment.revision,
      'SHIPMENT_CHANGED',
    );
    const reason = salesText(args.reason);
    const siblings = await readOrderShipments(context, order._id);
    const { remaining, separated } = splitShipment(
      shipment,
      order,
      args.quantityMilli,
      args.plan,
    );
    const now = Date.now();
    const newShipmentId = await insertLot(context, {
      ...separated,
      workspaceId: order.workspaceId,
      accountId: order.accountId,
      shippingOrderId: order._id,
      reference: lotReference(order.releaseReference, siblings.length),
      splitFromId: shipment._id,
      revision: 1,
      createdBy: member._id,
      updatedAt: now,
    });
    await context.db.patch(shipment._id, {
      quantityMilli: remaining.quantityMilli,
      revision: shipment.revision + 1,
      updatedAt: now,
    });
    const event = {
      shippingOrderId: order._id,
      payload,
      command: {
        type: 'split' as const,
        fromShipmentId: shipment._id,
        toShipmentId: newShipmentId,
        quantityMilli: args.quantityMilli,
        reason,
      },
    };
    await saveShipmentEvent(context, member, {
      ...event,
      shipmentId: newShipmentId,
      operationId: args.operationId,
      revision: 1,
    });
    // One operation id finds one receipt, so the source lot's entry has none.
    await saveShipmentEvent(context, member, {
      ...event,
      shipmentId: shipment._id,
      operationId: null,
      revision: shipment.revision + 1,
    });
    return newShipmentId;
  },
});

export const preview = query({
  args: {
    workspaceId: v.id('workspaces'),
    shipmentId: v.id('shipments'),
    command: shipmentCommandValidator,
    asOfDate: v.string(),
  },
  returns: v.union(
    v.object({
      accepted: v.literal(true),
      revision: v.number(),
      before: shipmentAssessmentValidator,
      after: shipmentAssessmentValidator,
    }),
    v.object({ accepted: v.literal(false), code: v.string() }),
  ),
  handler: async (context, args) => {
    const { member, shipment, order } = await requireShipment(
      context,
      args.workspaceId,
      args.shipmentId,
    );
    const asOfDate = salesDate(args.asOfDate);
    const environment = await commandEnvironment(
      context,
      member,
      order,
      shipment,
      Date.now(),
    );
    try {
      const next = applyShipmentCommand(shipment, args.command, environment);
      return {
        accepted: true as const,
        revision: shipment.revision,
        before: assessShipment(order, shipment, asOfDate),
        after: assessShipment(order, next, asOfDate),
      };
    } catch (error) {
      if (error instanceof ConvexError && typeof error.data === 'string')
        return { accepted: false as const, code: error.data };
      throw error;
    }
  },
});

const readAccessibleShipment = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  shipment: Doc<'shipments'>,
) => {
  const [account, order] = await Promise.all([
    context.db.get(shipment.accountId),
    context.db.get(shipment.shippingOrderId),
  ]);
  if (
    account === null ||
    order === null ||
    account.deletedAt !== null ||
    !canAccessAccount(member, account)
  )
    return null;
  return { account, order, shipment };
};

export const attention = query({
  args: { workspaceId: v.id('workspaces'), asOfDate: v.string() },
  returns: v.object({
    scannedAll: v.boolean(),
    shipments: v.array(
      v.object({
        shipmentId: v.id('shipments'),
        shippingOrderId: v.id('shippingOrders'),
        accountName: v.string(),
        productName: v.string(),
        reference: v.string(),
        criticalCount: v.number(),
        worstDaysLate: v.number(),
        alerts: v.array(shipmentAlertValidator),
      }),
    ),
  }),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const asOfDate = salesDate(args.asOfDate);
    const active = await context.db
      .query('shipments')
      .withIndex('by_workspaceId_and_status', (index) =>
        index.eq('workspaceId', args.workspaceId).eq('status', 'active'),
      )
      .take(ATTENTION_SCAN_LIMIT + 1);
    const accessible = await Promise.all(
      active
        .slice(0, ATTENTION_SCAN_LIMIT)
        .map((shipment) => readAccessibleShipment(context, member, shipment)),
    );
    const shipments = accessible
      .filter((item) => item !== null)
      .map(({ account, order, shipment }) => {
        const { alerts } = assessShipment(order, shipment, asOfDate);
        return {
          shipmentId: shipment._id,
          shippingOrderId: order._id,
          accountName: account.name,
          productName: order.productName,
          reference: shipment.reference,
          criticalCount: alerts.filter((alert) => alert.severity === 'critical')
            .length,
          worstDaysLate: Math.max(0, ...alerts.map((alert) => alert.daysLate)),
          alerts,
        };
      })
      .filter((item) => item.alerts.length > 0)
      .sort(
        (first, second) =>
          second.criticalCount - first.criticalCount ||
          second.worstDaysLate - first.worstDaysLate,
      );
    return { scannedAll: active.length <= ATTENTION_SCAN_LIMIT, shipments };
  },
});

export const history = query({
  args: {
    workspaceId: v.id('workspaces'),
    shipmentId: v.id('shipments'),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(
    v.object({
      revision: v.number(),
      timestamp: v.number(),
      actorName: v.string(),
      command: shipmentEventFields.command,
    }),
  ),
  handler: async (context, args) => {
    await requireShipment(context, args.workspaceId, args.shipmentId);
    validateAccountPageSize(args.paginationOpts.numItems);
    const result = await context.db
      .query('shipmentEvents')
      .withIndex('by_shipmentId', (index) =>
        index.eq('shipmentId', args.shipmentId),
      )
      .order('desc')
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (event) => ({
        revision: event.revision,
        timestamp: event.timestamp,
        actorName: await memberDisplayName(
          context,
          args.workspaceId,
          event.actorId,
        ),
        command: event.command,
      })),
    );
    return { ...result, page };
  },
});
