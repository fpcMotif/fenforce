import type { ShipmentState, ShippingOrderRules } from './shipmentContract';
import { salesRequire } from './salesValidation';

type OrderQuantity = Pick<
  ShippingOrderRules,
  'quantityMilli' | 'toleranceBasisPoints'
>;

const toleranceMilli = (order: OrderQuantity) =>
  Number(
    (BigInt(order.quantityMilli) * BigInt(order.toleranceBasisPoints)) / 10000n,
  );

const sumQuantity = (shipments: Pick<ShipmentState, 'quantityMilli'>[]) =>
  shipments.reduce((total, shipment) => total + shipment.quantityMilli, 0);

export const plannedQuantity = (
  shipments: Pick<ShipmentState, 'quantityMilli' | 'status'>[],
) =>
  sumQuantity(shipments.filter((shipment) => shipment.status !== 'cancelled'));

export const requireQuantityAvailable = (
  order: OrderQuantity,
  shipments: Pick<ShipmentState, 'quantityMilli' | 'status'>[],
  quantityMilli: number,
) =>
  salesRequire(
    plannedQuantity(shipments) + quantityMilli <=
      order.quantityMilli + toleranceMilli(order),
    'SHIPMENT_EXCEEDS_ORDER_QUANTITY',
  );

export const shippingProgress = (
  order: OrderQuantity,
  shipments: ShipmentState[],
) => {
  const live = shipments.filter((shipment) => shipment.status !== 'cancelled');
  const plannedMilli = sumQuantity(live);
  const shippedMilli = sumQuantity(
    live.filter((shipment) => shipment.milestones.departed.actual !== null),
  );
  const receivedMilli = live.reduce(
    (total, shipment) =>
      total + (shipment.delivery?.receivedQuantityMilli ?? 0),
    0,
  );
  const minimumMilli = order.quantityMilli - toleranceMilli(order);
  return {
    orderedMilli: order.quantityMilli,
    plannedMilli,
    shippedMilli,
    receivedMilli,
    unplannedMilli: Math.max(0, order.quantityMilli - plannedMilli),
    underPlanned: plannedMilli < minimumMilli,
    complete:
      receivedMilli >= minimumMilli &&
      live.every((shipment) => shipment.status === 'delivered'),
  };
};

const conveyanceKey = (shipment: ShipmentState) =>
  shipment.booking === null
    ? null
    : [
        shipment.transportMode,
        shipment.booking.conveyance,
        shipment.booking.voyage,
        shipment.booking.dischargePlace,
      ]
        .map((part) => part.trim().toLowerCase())
        .join('|');

// Lots on the same vessel, voyage and destination count as one shipment (UCP 600
// article 31), even when they load on different days or at different ports.
export const requireSingleConveyance = (
  order: Pick<ShippingOrderRules, 'partialShipmentsAllowed'>,
  shipment: ShipmentState,
  siblings: ShipmentState[],
) => {
  if (order.partialShipmentsAllowed) return;
  const key = conveyanceKey(shipment);
  const others = siblings
    .filter((sibling) => sibling.status !== 'cancelled')
    .map(conveyanceKey)
    .filter((siblingKey) => siblingKey !== null);
  salesRequire(
    others.every((siblingKey) => siblingKey === key),
    'PARTIAL_SHIPMENT_NOT_ALLOWED',
  );
};
