import {
  SHIPMENT_MILESTONES,
  type Incoterm,
  type ShipmentMilestone,
  type ShipmentMilestones,
  type ShipmentParty,
  type ShippingOrderRules,
  type TransportMode,
} from './shipmentContract';

const PREREQUISITES: Record<ShipmentMilestone, ShipmentMilestone[]> = {
  productionReady: [],
  inspectionPassed: ['productionReady'],
  bookingConfirmed: [],
  carrierReceived: ['productionReady', 'inspectionPassed', 'bookingConfirmed'],
  exportCleared: ['bookingConfirmed'],
  onBoard: ['carrierReceived', 'exportCleared'],
  departed: ['onBoard'],
  arrived: ['departed'],
  importCleared: ['departed'],
  delivered: ['arrived', 'importCleared'],
};

// A late step pushes the goods' own chain back by the planned lead time.
// Paperwork (booking, customs) only has to finish first, so it is not listed.
const LEAD_TIME_SOURCES: Partial<
  Record<ShipmentMilestone, ShipmentMilestone[]>
> = {
  inspectionPassed: ['productionReady'],
  carrierReceived: ['inspectionPassed', 'productionReady'],
  onBoard: ['carrierReceived'],
  departed: ['onBoard'],
  arrived: ['departed'],
  importCleared: ['departed'],
  delivered: ['arrived'],
};

const SEA_ONLY_INCOTERMS: Incoterm[] = ['FAS', 'FOB', 'CFR', 'CIF'];
const BUYER_CARRIAGE_INCOTERMS: Incoterm[] = ['EXW', 'FCA', 'FAS', 'FOB'];
const DESTINATION_INCOTERMS: Incoterm[] = ['DAP', 'DPU', 'DDP'];

export const applicableMilestones = (
  inspectionRequired: boolean,
): ShipmentMilestone[] =>
  SHIPMENT_MILESTONES.filter(
    (milestone) => inspectionRequired || milestone !== 'inspectionPassed',
  );

export const milestonePrerequisites = (
  milestone: ShipmentMilestone,
  inspectionRequired: boolean,
) => {
  const applicable = applicableMilestones(inspectionRequired);
  return PREREQUISITES[milestone].filter((prerequisite) =>
    applicable.includes(prerequisite),
  );
};

export const leadTimeSource = (
  milestone: ShipmentMilestone,
  inspectionRequired: boolean,
) => {
  const applicable = applicableMilestones(inspectionRequired);
  return LEAD_TIME_SOURCES[milestone]?.find((source) =>
    applicable.includes(source),
  );
};

export const milestoneDependents = (milestone: ShipmentMilestone) =>
  SHIPMENT_MILESTONES.filter((candidate) =>
    PREREQUISITES[candidate].includes(milestone),
  );

export const openPrerequisites = (
  milestones: ShipmentMilestones,
  milestone: ShipmentMilestone,
  inspectionRequired: boolean,
) =>
  milestonePrerequisites(milestone, inspectionRequired).filter(
    (prerequisite) => milestones[prerequisite].actual === null,
  );

export const riskTransferMilestone = (
  order: Pick<ShippingOrderRules, 'incoterm' | 'inspectionRequired'>,
): ShipmentMilestone => {
  if (order.incoterm === 'EXW')
    return order.inspectionRequired ? 'inspectionPassed' : 'productionReady';
  if (DESTINATION_INCOTERMS.includes(order.incoterm)) return 'delivered';
  if (['FOB', 'CFR', 'CIF'].includes(order.incoterm)) return 'onBoard';
  return 'carrierReceived';
};

export const shipmentDateMilestone = (
  transportMode: TransportMode,
): ShipmentMilestone =>
  transportMode === 'sea' ? 'onBoard' : 'carrierReceived';

export const isSeaOnlyIncoterm = (incoterm: Incoterm) =>
  SEA_ONLY_INCOTERMS.includes(incoterm);

export const milestoneParty = (
  milestone: ShipmentMilestone,
  incoterm: Incoterm,
): ShipmentParty => {
  const carriageParty = BUYER_CARRIAGE_INCOTERMS.includes(incoterm)
    ? 'buyer'
    : 'seller';
  const originParty = incoterm === 'EXW' ? 'buyer' : 'seller';
  const parties: Record<ShipmentMilestone, ShipmentParty> = {
    productionReady: 'factory',
    inspectionPassed: 'seller',
    bookingConfirmed: carriageParty,
    carrierReceived: originParty,
    exportCleared: originParty,
    onBoard: carriageParty,
    departed: carriageParty,
    arrived: carriageParty,
    importCleared: incoterm === 'DDP' ? 'seller' : 'buyer',
    delivered: DESTINATION_INCOTERMS.includes(incoterm) ? 'seller' : 'buyer',
  };
  return parties[milestone];
};
