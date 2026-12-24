import { v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { requireSalesMember } from './accountPolicy';
import { operationPayload } from './operationReceipt';
import {
  readShipmentReceipt,
  requireShippingOrder,
  saveShipmentEvent,
} from './shipmentAccess';
import { assessShipment } from './shipmentAssessment';
import { planShipment } from './shipmentCommands';
import {
  incotermValidator,
  shipmentAssessmentValidator,
  shipmentFields,
  shipmentPlanValidator,
  shippingOrderFields,
  shippingTermsFields,
  transportModeValidator,
  type Incoterm,
} from './shipmentContract';
import { shippingProgress } from './shipmentQuantity';
import { salesRequireProject } from './salesPolicy';
import {
  salesCurrentQuote,
  salesDate,
  salesRequire,
  salesText,
} from './salesValidation';

export const SHIPMENTS_PER_ORDER_LIMIT = 50;
const MAXIMUM_TOLERANCE_BASIS_POINTS = 1000;

const isIncoterm = (value: string): value is Incoterm =>
  incotermValidator.members.some((member) => member.value === value);

export const readOrderShipments = (
  context: QueryCtx,
  shippingOrderId: Id<'shippingOrders'>,
) =>
  context.db
    .query('shipments')
    .withIndex('by_shippingOrderId', (index) =>
      index.eq('shippingOrderId', shippingOrderId),
    )
    .take(SHIPMENTS_PER_ORDER_LIMIT);

const requireUnusedRelease = async (
  context: MutationCtx,
  projectId: Id<'salesProjects'>,
  releaseReference: string,
) => {
  const existing = await context.db
    .query('shippingOrders')
    .withIndex('by_projectId_and_releaseReference', (index) =>
      index.eq('projectId', projectId).eq('releaseReference', releaseReference),
    )
    .unique();
  salesRequire(existing === null, 'SHIPPING_ORDER_EXISTS');
};

export const open = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    operationId: v.string(),
    projectId: v.id('salesProjects'),
    releaseReference: v.string(),
    ...shippingTermsFields,
  },
  returns: v.id('shippingOrders'),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    const { project, account } = await salesRequireProject(
      context,
      member,
      args.projectId,
    );
    const payload = operationPayload({ ...args, operation: 'open' });
    const receipt = await readShipmentReceipt(
      context,
      member,
      args.operationId,
      payload,
    );
    if (receipt !== null) return receipt.shippingOrderId;
    salesRequire(project.stage === 'confirmed', 'SALES_CONFIRMATION_REQUIRED');
    const release = project.releases.find(
      (candidate) => candidate.reference === args.releaseReference,
    );
    salesRequire(release !== undefined, 'SALES_RELEASE_NOT_FOUND');
    await requireUnusedRelease(context, project._id, release.reference);
    const quote = salesCurrentQuote(project);
    salesRequire(isIncoterm(quote.incoterm), 'SALES_INVALID_INCOTERM');
    salesRequire(
      Number.isInteger(args.toleranceBasisPoints) &&
        args.toleranceBasisPoints >= 0 &&
        args.toleranceBasisPoints <= MAXIMUM_TOLERANCE_BASIS_POINTS,
      'SHIPPING_INVALID_TOLERANCE',
    );
    if (args.latestShipmentDate !== null) salesDate(args.latestShipmentDate);
    const shippingOrderId = await context.db.insert('shippingOrders', {
      workspaceId: args.workspaceId,
      accountId: account._id,
      projectId: project._id,
      releaseReference: release.reference,
      productName: project.productName,
      unit: project.unit,
      quantityMilli: release.quantityMilli,
      incoterm: quote.incoterm,
      namedPlace: salesText(quote.namedPlace),
      requiredDeliveryDate: release.deliveryDate,
      toleranceBasisPoints: args.toleranceBasisPoints,
      partialShipmentsAllowed: args.partialShipmentsAllowed,
      inspectionRequired: args.inspectionRequired,
      latestShipmentDate: args.latestShipmentDate,
      createdBy: member._id,
      createdAt: Date.now(),
    });
    await saveShipmentEvent(context, member, {
      shippingOrderId,
      shipmentId: null,
      operationId: args.operationId,
      payload,
      revision: 1,
      command: { type: 'openOrder' },
    });
    return shippingOrderId;
  },
});

export const planLot = mutation({
  args: {
    workspaceId: v.id('workspaces'),
    operationId: v.string(),
    shippingOrderId: v.id('shippingOrders'),
    quantityMilli: v.number(),
    transportMode: transportModeValidator,
    plan: shipmentPlanValidator,
  },
  returns: v.id('shipments'),
  handler: async (context, args) => {
    const { member, order } = await requireShippingOrder(
      context,
      args.workspaceId,
      args.shippingOrderId,
    );
    const payload = operationPayload({
      ...args,
      operation: 'planLot',
      plan: operationPayload(args.plan),
    });
    const receipt = await readShipmentReceipt(
      context,
      member,
      args.operationId,
      payload,
    );
    if (receipt?.shipmentId) return receipt.shipmentId;
    const siblings = await readOrderShipments(context, order._id);
    const state = planShipment(order, siblings, args);
    const shipmentId = await insertLot(context, {
      ...state,
      workspaceId: order.workspaceId,
      accountId: order.accountId,
      shippingOrderId: order._id,
      reference: lotReference(order.releaseReference, siblings.length),
      splitFromId: null,
      revision: 1,
      createdBy: member._id,
      updatedAt: Date.now(),
    });
    await saveShipmentEvent(context, member, {
      shippingOrderId: order._id,
      shipmentId,
      operationId: args.operationId,
      payload,
      revision: 1,
      command: { type: 'plan' },
    });
    return shipmentId;
  },
});

export const lotReference = (
  releaseReference: string,
  existingCount: number,
) => {
  salesRequire(
    existingCount < SHIPMENTS_PER_ORDER_LIMIT,
    'SHIPMENT_LIMIT_REACHED',
  );
  return `${releaseReference}/${existingCount + 1}`;
};

export const insertLot = (
  context: MutationCtx,
  lot: Parameters<typeof context.db.insert<'shipments'>>[1],
) => context.db.insert('shipments', lot);

const orderViewValidator = v.object({
  ...shippingOrderFields,
  _id: v.id('shippingOrders'),
  _creationTime: v.number(),
  progress: v.object({
    orderedMilli: v.number(),
    plannedMilli: v.number(),
    shippedMilli: v.number(),
    receivedMilli: v.number(),
    unplannedMilli: v.number(),
    underPlanned: v.boolean(),
    complete: v.boolean(),
  }),
  shipments: v.array(
    v.object({
      ...shipmentFields,
      _id: v.id('shipments'),
      _creationTime: v.number(),
      assessment: shipmentAssessmentValidator,
    }),
  ),
});

export const get = query({
  args: {
    workspaceId: v.id('workspaces'),
    shippingOrderId: v.id('shippingOrders'),
    asOfDate: v.string(),
  },
  returns: orderViewValidator,
  handler: async (context, args) => {
    const { order } = await requireShippingOrder(
      context,
      args.workspaceId,
      args.shippingOrderId,
    );
    const asOfDate = salesDate(args.asOfDate);
    const shipments = await readOrderShipments(context, order._id);
    return {
      ...order,
      progress: shippingProgress(order, shipments),
      shipments: shipments.map((shipment) => ({
        ...shipment,
        assessment: assessShipment(order, shipment, asOfDate),
      })),
    };
  },
});

export const listForProject = query({
  args: { workspaceId: v.id('workspaces'), projectId: v.id('salesProjects') },
  returns: v.array(
    v.object({
      _id: v.id('shippingOrders'),
      releaseReference: v.string(),
      quantityMilli: v.number(),
      requiredDeliveryDate: v.string(),
    }),
  ),
  handler: async (context, args) => {
    const member = await requireSalesMember(context, args.workspaceId);
    await salesRequireProject(context, member, args.projectId);
    const orders = await context.db
      .query('shippingOrders')
      .withIndex('by_projectId_and_releaseReference', (index) =>
        index.eq('projectId', args.projectId),
      )
      .take(SHIPMENTS_PER_ORDER_LIMIT);
    return orders.map((order) => ({
      _id: order._id,
      releaseReference: order.releaseReference,
      quantityMilli: order.quantityMilli,
      requiredDeliveryDate: order.requiredDeliveryDate,
    }));
  },
});
