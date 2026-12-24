import { v, type Infer } from 'convex/values';

import { salesUnitValidator } from './salesContract';

// Array order is dependency order: every prerequisite comes before its dependents.
export const SHIPMENT_MILESTONES = [
  'productionReady',
  'inspectionPassed',
  'bookingConfirmed',
  'carrierReceived',
  'exportCleared',
  'onBoard',
  'departed',
  'arrived',
  'importCleared',
  'delivered',
] as const;

export const incotermValidator = v.union(
  v.literal('EXW'),
  v.literal('FCA'),
  v.literal('CPT'),
  v.literal('CIP'),
  v.literal('DAP'),
  v.literal('DPU'),
  v.literal('DDP'),
  v.literal('FAS'),
  v.literal('FOB'),
  v.literal('CFR'),
  v.literal('CIF'),
);
export const transportModeValidator = v.union(
  v.literal('sea'),
  v.literal('air'),
  v.literal('rail'),
  v.literal('road'),
  v.literal('courier'),
);
export const shipmentMilestoneValidator = v.union(
  ...SHIPMENT_MILESTONES.map((milestone) => v.literal(milestone)),
);
const transitMilestoneValidator = v.union(
  v.literal('carrierReceived'),
  v.literal('exportCleared'),
  v.literal('onBoard'),
  v.literal('departed'),
  v.literal('arrived'),
  v.literal('importCleared'),
);
const milestoneDatesValidator = v.object({
  planned: v.union(v.string(), v.null()),
  estimated: v.union(v.string(), v.null()),
  actual: v.union(v.string(), v.null()),
});
const milestonesValidator = v.object({
  productionReady: milestoneDatesValidator,
  inspectionPassed: milestoneDatesValidator,
  bookingConfirmed: milestoneDatesValidator,
  carrierReceived: milestoneDatesValidator,
  exportCleared: milestoneDatesValidator,
  onBoard: milestoneDatesValidator,
  departed: milestoneDatesValidator,
  arrived: milestoneDatesValidator,
  importCleared: milestoneDatesValidator,
  delivered: milestoneDatesValidator,
});
export const shipmentPlanValidator = v.object({
  productionReady: v.string(),
  inspectionPassed: v.union(v.string(), v.null()),
  bookingConfirmed: v.string(),
  carrierReceived: v.string(),
  exportCleared: v.string(),
  onBoard: v.string(),
  departed: v.string(),
  arrived: v.string(),
  importCleared: v.string(),
  delivered: v.string(),
});

const productionReportFields = {
  producedPercent: v.number(),
  packedPercent: v.number(),
  reportedOn: v.string(),
};
const bookingFields = {
  carrier: v.string(),
  bookingReference: v.string(),
  conveyance: v.string(),
  voyage: v.string(),
  loadingPlace: v.string(),
  dischargePlace: v.string(),
  cargoCutoffDate: v.union(v.string(), v.null()),
  departureDate: v.string(),
  arrivalDate: v.string(),
  confirmedOn: v.string(),
};
const deliveryFields = {
  deliveredOn: v.string(),
  proofReference: v.string(),
  receivedQuantityMilli: v.number(),
  discrepancyNotes: v.string(),
};

export const shippingTermsFields = {
  toleranceBasisPoints: v.number(),
  partialShipmentsAllowed: v.boolean(),
  inspectionRequired: v.boolean(),
  latestShipmentDate: v.union(v.string(), v.null()),
};
export const shippingOrderFields = {
  workspaceId: v.id('workspaces'),
  accountId: v.id('workspaceCompanies'),
  projectId: v.id('salesProjects'),
  releaseReference: v.string(),
  productName: v.string(),
  unit: salesUnitValidator,
  quantityMilli: v.number(),
  incoterm: incotermValidator,
  namedPlace: v.string(),
  requiredDeliveryDate: v.string(),
  ...shippingTermsFields,
  createdBy: v.id('workspaceMembers'),
  createdAt: v.number(),
};
export const shipmentFields = {
  workspaceId: v.id('workspaces'),
  accountId: v.id('workspaceCompanies'),
  shippingOrderId: v.id('shippingOrders'),
  reference: v.string(),
  splitFromId: v.union(v.id('shipments'), v.null()),
  status: v.union(
    v.literal('active'),
    v.literal('delivered'),
    v.literal('cancelled'),
  ),
  revision: v.number(),
  quantityMilli: v.number(),
  transportMode: transportModeValidator,
  milestones: milestonesValidator,
  production: v.union(v.object(productionReportFields), v.null()),
  inspection: v.union(
    v.object({
      result: v.union(
        v.literal('passed'),
        v.literal('failed'),
        v.literal('waived'),
      ),
      inspectedOn: v.string(),
      reportReference: v.string(),
      notes: v.string(),
    }),
    v.null(),
  ),
  booking: v.union(v.object(bookingFields), v.null()),
  delivery: v.union(v.object(deliveryFields), v.null()),
  createdBy: v.id('workspaceMembers'),
  updatedAt: v.number(),
};

export const shipmentCommandValidator = v.union(
  v.object({ type: v.literal('reportProduction'), ...productionReportFields }),
  v.object({
    type: v.literal('recordInspection'),
    result: v.union(v.literal('passed'), v.literal('failed')),
    inspectedOn: v.string(),
    reportReference: v.string(),
    notes: v.string(),
  }),
  v.object({
    type: v.literal('waiveInspection'),
    waivedOn: v.string(),
    reason: v.string(),
  }),
  v.object({
    type: v.literal('confirmBooking'),
    ...bookingFields,
    changeReason: v.string(),
  }),
  v.object({
    type: v.literal('reviseEstimate'),
    milestone: shipmentMilestoneValidator,
    date: v.string(),
    reason: v.string(),
  }),
  v.object({
    type: v.literal('recordActual'),
    milestone: transitMilestoneValidator,
    date: v.string(),
    evidenceReference: v.string(),
    correctionReason: v.string(),
  }),
  v.object({
    type: v.literal('withdrawActual'),
    milestone: transitMilestoneValidator,
    reason: v.string(),
  }),
  v.object({
    type: v.literal('recordDelivery'),
    ...deliveryFields,
    correctionReason: v.string(),
  }),
  v.object({ type: v.literal('cancel'), reason: v.string() }),
);
export const shipmentEventFields = {
  workspaceId: v.id('workspaces'),
  shippingOrderId: v.id('shippingOrders'),
  shipmentId: v.union(v.id('shipments'), v.null()),
  actorId: v.id('workspaceMembers'),
  operationId: v.union(v.string(), v.null()),
  payload: v.string(),
  revision: v.number(),
  timestamp: v.number(),
  command: v.union(
    shipmentCommandValidator,
    v.object({ type: v.literal('openOrder') }),
    v.object({ type: v.literal('plan') }),
    v.object({
      type: v.literal('split'),
      fromShipmentId: v.id('shipments'),
      toShipmentId: v.id('shipments'),
      quantityMilli: v.number(),
      reason: v.string(),
    }),
  ),
};

export const shipmentPartyValidator = v.union(
  v.literal('factory'),
  v.literal('seller'),
  v.literal('buyer'),
);
export const shipmentAlertValidator = v.object({
  code: v.union(
    v.literal('MILESTONE_OVERDUE'),
    v.literal('INSPECTION_FAILED'),
    v.literal('CARGO_CUTOFF_AT_RISK'),
    v.literal('LATEST_SHIPMENT_AT_RISK'),
    v.literal('LATEST_SHIPMENT_MISSED'),
    v.literal('DELIVERY_DATE_AT_RISK'),
    v.literal('DELIVERY_DATE_MISSED'),
    v.literal('DELIVERY_DISCREPANCY'),
    v.literal('SEA_ONLY_INCOTERM'),
  ),
  severity: v.union(v.literal('critical'), v.literal('warning')),
  milestone: shipmentMilestoneValidator,
  daysLate: v.number(),
  causedBy: v.union(shipmentMilestoneValidator, v.null()),
});
const forecastEntryValidator = v.object({
  milestone: shipmentMilestoneValidator,
  planned: v.string(),
  forecast: v.string(),
  done: v.boolean(),
  daysLate: v.number(),
  causedBy: v.union(shipmentMilestoneValidator, v.null()),
  party: shipmentPartyValidator,
});
export const shipmentAssessmentValidator = v.object({
  phase: v.union(
    v.literal('preparing'),
    v.literal('ready-to-ship'),
    v.literal('with-carrier'),
    v.literal('in-transit'),
    v.literal('arrived'),
    v.literal('delivered'),
    v.literal('cancelled'),
  ),
  riskTransfersAt: shipmentMilestoneValidator,
  riskTransferredOn: v.union(v.string(), v.null()),
  timeline: v.array(forecastEntryValidator),
  alerts: v.array(shipmentAlertValidator),
  nextSteps: v.array(
    v.object({
      milestone: shipmentMilestoneValidator,
      party: shipmentPartyValidator,
      dueDate: v.string(),
      command: v.string(),
    }),
  ),
});

export type ShipmentMilestone = (typeof SHIPMENT_MILESTONES)[number];
export type Incoterm = Infer<typeof incotermValidator>;
export type TransportMode = Infer<typeof transportModeValidator>;
export type ShipmentParty = Infer<typeof shipmentPartyValidator>;
export type ShipmentMilestones = Infer<typeof milestonesValidator>;
export type ShipmentPlan = Infer<typeof shipmentPlanValidator>;
export type ShipmentCommand = Infer<typeof shipmentCommandValidator>;
export type ShipmentEventCommand = Infer<typeof shipmentEventFields.command>;
export type ShipmentAlert = Infer<typeof shipmentAlertValidator>;
export type ShipmentForecastEntry = Infer<typeof forecastEntryValidator>;
export type ShipmentAssessment = Infer<typeof shipmentAssessmentValidator>;

const shippingOrderRules = v
  .object(shippingOrderFields)
  .pick(
    'unit',
    'quantityMilli',
    'incoterm',
    'requiredDeliveryDate',
    'toleranceBasisPoints',
    'partialShipmentsAllowed',
    'inspectionRequired',
    'latestShipmentDate',
  );
const shipmentState = v
  .object(shipmentFields)
  .pick(
    'status',
    'quantityMilli',
    'transportMode',
    'milestones',
    'production',
    'inspection',
    'booking',
    'delivery',
  );
export type ShippingOrderRules = Infer<typeof shippingOrderRules>;
export type ShipmentState = Infer<typeof shipmentState>;
