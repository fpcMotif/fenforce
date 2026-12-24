import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import type {
  ShipmentCommand,
  ShipmentPlan,
  ShippingOrderRules,
} from '../convex/shipmentContract';
import { salesConfirm, salesFixture } from './salesFixtures';

export const SHIPMENT_PLAN: ShipmentPlan = {
  productionReady: '2026-03-02',
  inspectionPassed: '2026-03-04',
  bookingConfirmed: '2026-02-25',
  carrierReceived: '2026-03-08',
  exportCleared: '2026-03-09',
  onBoard: '2026-03-11',
  departed: '2026-03-11',
  arrived: '2026-04-08',
  importCleared: '2026-04-10',
  delivered: '2026-04-13',
};

export const SHIPMENT_BOOKING: Extract<
  ShipmentCommand,
  { type: 'confirmBooking' }
> = {
  type: 'confirmBooking',
  carrier: 'Demo Line',
  bookingReference: 'BK-1',
  conveyance: 'Demo Star',
  voyage: '012E',
  loadingPlace: 'Shanghai',
  dischargePlace: 'Rotterdam',
  cargoCutoffDate: '2026-03-09',
  departureDate: '2026-03-11',
  arrivalDate: '2026-04-08',
  confirmedOn: '2026-02-25',
  changeReason: '',
};

export const SHIPPING_RULES: ShippingOrderRules = {
  unit: 'kg',
  quantityMilli: 1_000_000,
  incoterm: 'FOB',
  requiredDeliveryDate: '2026-03-15',
  toleranceBasisPoints: 0,
  partialShipmentsAllowed: true,
  inspectionRequired: true,
  latestShipmentDate: '2026-03-20',
};

export const production = (
  reportedOn: string,
  producedPercent = 100,
  packedPercent = 100,
): ShipmentCommand => ({
  type: 'reportProduction',
  producedPercent,
  packedPercent,
  reportedOn,
});

export const inspection = (
  inspectedOn: string,
  result: 'passed' | 'failed' = 'passed',
): ShipmentCommand => ({
  type: 'recordInspection',
  result,
  inspectedOn,
  reportReference: 'QC-1',
  notes: result === 'failed' ? 'Seal leaks' : '',
});

export const actual = (
  milestone: Extract<ShipmentCommand, { type: 'recordActual' }>['milestone'],
  date: string,
  correctionReason = '',
): ShipmentCommand => ({
  type: 'recordActual',
  milestone,
  date,
  evidenceReference: 'DOC-1',
  correctionReason,
});

export const delivery = (
  deliveredOn: string,
  receivedQuantityMilli: number,
  discrepancyNotes = '',
): ShipmentCommand => ({
  type: 'recordDelivery',
  deliveredOn,
  proofReference: 'POD-1',
  receivedQuantityMilli,
  discrepancyNotes,
  correctionReason: '',
});

export const shippingFixture = async (
  terms: { partialShipmentsAllowed?: boolean } = {},
) => {
  const fixture = await salesFixture();
  await salesConfirm(fixture);
  const { seller, workspaceId, projectId } = fixture;
  const openArgs = {
    workspaceId,
    operationId: 'open-order',
    projectId,
    releaseReference: 'STANDARD',
    toleranceBasisPoints: 0,
    partialShipmentsAllowed: terms.partialShipmentsAllowed ?? true,
    inspectionRequired: true,
    latestShipmentDate: '2026-03-20',
  };
  const shippingOrderId = await seller.session.mutation(
    api.shippingOrders.open,
    openArgs,
  );
  let operation = 0;
  const nextOperationId = () => {
    operation += 1;
    return `shipping-${operation}`;
  };
  const planLot = (quantityMilli: number) =>
    seller.session.mutation(api.shippingOrders.planLot, {
      workspaceId,
      operationId: nextOperationId(),
      shippingOrderId,
      quantityMilli,
      transportMode: 'sea',
      plan: SHIPMENT_PLAN,
    });
  const getOrder = (asOfDate = '2026-03-01') =>
    seller.session.query(api.shippingOrders.get, {
      workspaceId,
      shippingOrderId,
      asOfDate,
    });
  const getShipment = async (
    shipmentId: Id<'shipments'>,
    asOfDate?: string,
  ) => {
    const order = await getOrder(asOfDate);
    const shipment = order.shipments.find((item) => item._id === shipmentId);
    if (shipment === undefined) throw new Error('Fixture shipment missing');
    return shipment;
  };
  const run = async (
    shipmentId: Id<'shipments'>,
    command: ShipmentCommand,
    actor: Pick<typeof seller, 'session'> = seller,
  ) => {
    const { revision } = await getShipment(shipmentId);
    return actor.session.mutation(api.shipments.execute, {
      workspaceId,
      operationId: nextOperationId(),
      shipmentId,
      expectedRevision: revision,
      command,
    });
  };
  return {
    ...fixture,
    openArgs,
    shippingOrderId,
    planLot,
    getOrder,
    getShipment,
    run,
    nextOperationId,
  };
};
