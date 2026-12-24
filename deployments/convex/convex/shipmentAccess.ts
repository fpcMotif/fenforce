import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { requireSalesMember } from './accountPolicy';
import { requireAccessibleAccount } from './contactPolicy';
import { validateOperationId } from './operationReceipt';
import type { ShipmentEventCommand } from './shipmentContract';
import { salesRequire } from './salesValidation';

export const requireShippingOrder = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  shippingOrderId: Id<'shippingOrders'>,
) => {
  const member = await requireSalesMember(context, workspaceId);
  const order = await context.db.get(shippingOrderId);
  salesRequire(
    order !== null && order.workspaceId === workspaceId,
    'SHIPPING_ORDER_NOT_FOUND',
  );
  await requireAccessibleAccount(context, member, order.accountId);
  return { member, order };
};

export const requireShipment = async (
  context: QueryCtx,
  workspaceId: Id<'workspaces'>,
  shipmentId: Id<'shipments'>,
) => {
  const member = await requireSalesMember(context, workspaceId);
  const shipment = await context.db.get(shipmentId);
  salesRequire(
    shipment !== null && shipment.workspaceId === workspaceId,
    'SHIPMENT_NOT_FOUND',
  );
  await requireAccessibleAccount(context, member, shipment.accountId);
  const order = await context.db.get(shipment.shippingOrderId);
  salesRequire(order !== null, 'SHIPPING_ORDER_NOT_FOUND');
  return { member, shipment, order };
};

export const readShipmentReceipt = async (
  context: QueryCtx,
  member: Doc<'workspaceMembers'>,
  operationId: string,
  payload: string,
) => {
  validateOperationId(operationId);
  const event = await context.db
    .query('shipmentEvents')
    .withIndex('by_workspaceId_and_actorId_and_operationId', (index) =>
      index
        .eq('workspaceId', member.workspaceId)
        .eq('actorId', member._id)
        .eq('operationId', operationId),
    )
    .unique();
  if (event !== null)
    salesRequire(event.payload === payload, 'OPERATION_ID_REUSED');
  return event;
};

export const saveShipmentEvent = (
  context: MutationCtx,
  member: Doc<'workspaceMembers'>,
  event: {
    shippingOrderId: Id<'shippingOrders'>;
    shipmentId: Id<'shipments'> | null;
    operationId: string | null;
    payload: string;
    revision: number;
    command: ShipmentEventCommand;
  },
) =>
  context.db.insert('shipmentEvents', {
    ...event,
    workspaceId: member.workspaceId,
    actorId: member._id,
    timestamp: Date.now(),
  });
