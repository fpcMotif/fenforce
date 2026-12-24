import {
  type ShipmentCommand,
  type ShipmentMilestone,
  type ShipmentMilestones,
  type ShipmentPlan,
  type ShipmentState,
  type ShippingOrderRules,
  type TransportMode,
} from './shipmentContract';
import { addDays, daysBetween, requirePastDate } from './shipmentDates';
import {
  requireSingleConveyance,
  requireQuantityAvailable,
} from './shipmentQuantity';
import {
  applicableMilestones,
  milestoneDependents,
  milestonePrerequisites,
  openPrerequisites,
} from './shipmentRules';
import {
  salesDate,
  salesQuantity,
  salesRequire,
  salesText,
} from './salesValidation';

const MINIMUM_PACKED_PERCENT_FOR_INSPECTION = 80;

export type ShipmentCommandEnvironment = {
  order: ShippingOrderRules;
  siblings: ShipmentState[];
  latestAllowedDate: string;
  canWaiveInspection: boolean;
};
type CommandOf<TType extends ShipmentCommand['type']> = Extract<
  ShipmentCommand,
  { type: TType }
>;
type ShipmentCommandHandlers = {
  [TType in ShipmentCommand['type']]: (
    shipment: ShipmentState,
    command: CommandOf<TType>,
    environment: ShipmentCommandEnvironment,
  ) => void;
};

const buildMilestones = (
  read: (milestone: ShipmentMilestone) => ShipmentMilestones[ShipmentMilestone],
): ShipmentMilestones => ({
  productionReady: read('productionReady'),
  inspectionPassed: read('inspectionPassed'),
  bookingConfirmed: read('bookingConfirmed'),
  carrierReceived: read('carrierReceived'),
  exportCleared: read('exportCleared'),
  onBoard: read('onBoard'),
  departed: read('departed'),
  arrived: read('arrived'),
  importCleared: read('importCleared'),
  delivered: read('delivered'),
});

const planMilestones = (
  plan: ShipmentPlan,
  inspectionRequired: boolean,
): ShipmentMilestones => {
  salesRequire(
    (plan.inspectionPassed !== null) === inspectionRequired,
    'SHIPMENT_INSPECTION_PLAN_MISMATCH',
  );
  for (const milestone of applicableMilestones(inspectionRequired)) {
    const planned = salesDate(plan[milestone] ?? '');
    for (const prerequisite of milestonePrerequisites(
      milestone,
      inspectionRequired,
    ))
      salesRequire(
        (plan[prerequisite] ?? '') <= planned,
        'SHIPMENT_PLAN_OUT_OF_ORDER',
      );
  }
  return buildMilestones((milestone) => ({
    planned: plan[milestone],
    estimated: null,
    actual: null,
  }));
};

const preparedLot = (
  quantityMilli: number,
  transportMode: TransportMode,
  plan: ShipmentPlan,
  inspectionRequired: boolean,
): ShipmentState => ({
  status: 'active',
  quantityMilli,
  transportMode,
  milestones: planMilestones(plan, inspectionRequired),
  production: null,
  inspection: null,
  booking: null,
  delivery: null,
});

export const planShipment = (
  order: ShippingOrderRules,
  siblings: ShipmentState[],
  input: {
    quantityMilli: number;
    transportMode: TransportMode;
    plan: ShipmentPlan;
  },
): ShipmentState => {
  salesQuantity(input.quantityMilli, order.unit);
  requireQuantityAvailable(order, siblings, input.quantityMilli);
  return preparedLot(
    input.quantityMilli,
    input.transportMode,
    input.plan,
    order.inspectionRequired,
  );
};

const requireBeforeCarrier = (shipment: ShipmentState) =>
  salesRequire(
    shipment.milestones.carrierReceived.actual === null,
    'SHIPMENT_ALREADY_WITH_CARRIER',
  );

const setActual = (
  shipment: ShipmentState,
  milestone: ShipmentMilestone,
  date: string,
  { order, latestAllowedDate }: ShipmentCommandEnvironment,
) => {
  const { milestones } = shipment;
  requirePastDate(date, latestAllowedDate);
  salesRequire(
    openPrerequisites(milestones, milestone, order.inspectionRequired)
      .length === 0,
    'SHIPMENT_PREREQUISITE_OPEN',
  );
  const happenedAfter = milestonePrerequisites(
    milestone,
    order.inspectionRequired,
  ).every((prerequisite) => (milestones[prerequisite].actual ?? '') <= date);
  const happenedBefore = milestoneDependents(milestone).every(
    (dependent) => date <= (milestones[dependent].actual ?? date),
  );
  salesRequire(
    happenedAfter && happenedBefore,
    'SHIPMENT_DATE_OUT_OF_SEQUENCE',
  );
  milestones[milestone].actual = date;
};

const moveArrivalEstimate = (
  arrival: string | null,
  previousDeparture: string | null,
  departure: string,
) =>
  arrival === null || previousDeparture === null
    ? arrival
    : addDays(arrival, daysBetween(previousDeparture, departure));

const requireReasonForChange = (changing: boolean, reason: string) => {
  salesText(reason, changing);
};

export const splitShipment = (
  shipment: ShipmentState,
  order: ShippingOrderRules,
  quantityMilli: number,
  plan: ShipmentPlan,
) => {
  salesRequire(shipment.status === 'active', 'SHIPMENT_CLOSED');
  requireBeforeCarrier(shipment);
  salesQuantity(quantityMilli, order.unit);
  salesRequire(
    quantityMilli < shipment.quantityMilli,
    'SHIPMENT_SPLIT_LEAVES_NOTHING',
  );
  return {
    remaining: {
      ...shipment,
      quantityMilli: shipment.quantityMilli - quantityMilli,
    },
    separated: preparedLot(
      quantityMilli,
      shipment.transportMode,
      plan,
      order.inspectionRequired,
    ),
  };
};

const requirePercent = (value: number) =>
  salesRequire(value >= 0 && value <= 100, 'SHIPMENT_INVALID_PERCENT');

const SHIPMENT_COMMAND_HANDLERS: ShipmentCommandHandlers = {
  reportProduction: (shipment, command, environment) => {
    requireBeforeCarrier(shipment);
    requirePercent(command.producedPercent);
    requirePercent(command.packedPercent);
    requirePastDate(command.reportedOn, environment.latestAllowedDate);
    salesRequire(
      command.reportedOn >= (shipment.production?.reportedOn ?? ''),
      'SHIPMENT_DATE_OUT_OF_SEQUENCE',
    );
    const { type: _type, ...production } = command;
    shipment.production = production;
    const ready =
      command.producedPercent === 100 &&
      command.packedPercent >= MINIMUM_PACKED_PERCENT_FOR_INSPECTION;
    const { productionReady, inspectionPassed } = shipment.milestones;
    if (!ready) {
      productionReady.actual = null;
      inspectionPassed.actual = null;
      if (shipment.inspection?.result !== 'failed') shipment.inspection = null;
    } else if (productionReady.actual === null)
      setActual(shipment, 'productionReady', command.reportedOn, environment);
  },
  recordInspection: (shipment, command, environment) => {
    salesRequire(
      environment.order.inspectionRequired,
      'SHIPMENT_INSPECTION_NOT_REQUIRED',
    );
    requireBeforeCarrier(shipment);
    salesRequire(
      command.inspectedOn >= (shipment.inspection?.inspectedOn ?? ''),
      'SHIPMENT_DATE_OUT_OF_SEQUENCE',
    );
    setActual(shipment, 'inspectionPassed', command.inspectedOn, environment);
    if (command.result === 'failed') {
      shipment.milestones.inspectionPassed.actual = null;
      salesText(command.notes);
    }
    shipment.inspection = {
      result: command.result,
      inspectedOn: command.inspectedOn,
      reportReference: salesText(command.reportReference),
      notes: salesText(command.notes, false),
    };
  },
  waiveInspection: (shipment, command, environment) => {
    salesRequire(environment.canWaiveInspection, 'FORBIDDEN');
    salesRequire(
      environment.order.inspectionRequired,
      'SHIPMENT_INSPECTION_NOT_REQUIRED',
    );
    requireBeforeCarrier(shipment);
    setActual(shipment, 'inspectionPassed', command.waivedOn, environment);
    shipment.inspection = {
      result: 'waived',
      inspectedOn: command.waivedOn,
      reportReference: '',
      notes: salesText(command.reason),
    };
  },
  confirmBooking: (shipment, command, environment) => {
    const { milestones } = shipment;
    salesRequire(
      milestones.onBoard.actual === null,
      'SHIPMENT_ALREADY_ON_BOARD',
    );
    requireReasonForChange(shipment.booking !== null, command.changeReason);
    salesRequire(
      salesDate(command.departureDate) <= salesDate(command.arrivalDate),
      'SHIPMENT_PLAN_OUT_OF_ORDER',
    );
    if (command.cargoCutoffDate !== null)
      salesRequire(
        salesDate(command.cargoCutoffDate) <= command.departureDate,
        'SHIPMENT_PLAN_OUT_OF_ORDER',
      );
    const { type: _type, changeReason: _reason, ...booking } = command;
    shipment.booking = {
      ...booking,
      carrier: salesText(booking.carrier),
      bookingReference: salesText(booking.bookingReference),
      conveyance: salesText(booking.conveyance),
      voyage: salesText(booking.voyage, false),
      loadingPlace: salesText(booking.loadingPlace),
      dischargePlace: salesText(booking.dischargePlace),
    };
    requireSingleConveyance(environment.order, shipment, environment.siblings);
    if (milestones.bookingConfirmed.actual === null)
      setActual(shipment, 'bookingConfirmed', command.confirmedOn, environment);
    else requirePastDate(command.confirmedOn, environment.latestAllowedDate);
    milestones.onBoard.estimated = command.departureDate;
    milestones.departed.estimated = command.departureDate;
    milestones.arrived.estimated = command.arrivalDate;
  },
  reviseEstimate: (shipment, command, { order }) => {
    const milestone = shipment.milestones[command.milestone];
    salesRequire(
      command.milestone !== 'inspectionPassed' || order.inspectionRequired,
      'SHIPMENT_INSPECTION_NOT_REQUIRED',
    );
    salesRequire(milestone.actual === null, 'SHIPMENT_MILESTONE_DONE');
    salesText(command.reason);
    milestone.estimated = salesDate(command.date);
  },
  recordActual: (shipment, command, environment) => {
    requireReasonForChange(
      shipment.milestones[command.milestone].actual !== null,
      command.correctionReason,
    );
    salesText(command.evidenceReference);
    const { departed, arrived } = shipment.milestones;
    const previousDeparture = departed.actual ?? departed.estimated;
    setActual(shipment, command.milestone, command.date, environment);
    if (command.milestone === 'departed')
      arrived.estimated = moveArrivalEstimate(
        arrived.estimated,
        previousDeparture,
        command.date,
      );
  },
  withdrawActual: (shipment, command) => {
    const { milestones } = shipment;
    salesText(command.reason);
    salesRequire(
      milestones[command.milestone].actual !== null,
      'SHIPMENT_MILESTONE_NOT_DONE',
    );
    salesRequire(
      milestoneDependents(command.milestone).every(
        (dependent) => milestones[dependent].actual === null,
      ),
      'SHIPMENT_LATER_MILESTONE_DONE',
    );
    // The arrival estimate was based on this departure, so keep them paired.
    if (command.milestone === 'departed')
      milestones.departed.estimated = milestones.departed.actual;
    milestones[command.milestone].actual = null;
  },
  recordDelivery: (shipment, command, environment) => {
    const { unit } = environment.order;
    requireReasonForChange(
      shipment.delivery !== null,
      command.correctionReason,
    );
    if (command.receivedQuantityMilli !== 0)
      salesQuantity(command.receivedQuantityMilli, unit);
    const differs = command.receivedQuantityMilli !== shipment.quantityMilli;
    const discrepancyNotes = salesText(command.discrepancyNotes, differs);
    setActual(shipment, 'delivered', command.deliveredOn, environment);
    shipment.delivery = {
      deliveredOn: command.deliveredOn,
      proofReference: salesText(command.proofReference),
      receivedQuantityMilli: command.receivedQuantityMilli,
      discrepancyNotes,
    };
    shipment.status = 'delivered';
  },
  cancel: (shipment, command) => {
    requireBeforeCarrier(shipment);
    salesText(command.reason);
    shipment.status = 'cancelled';
  },
};

const requireOpenFor = (shipment: ShipmentState, command: ShipmentCommand) => {
  const correctsDelivery =
    shipment.status === 'delivered' &&
    (command.type === 'recordDelivery' || command.type === 'recordActual');
  salesRequire(
    shipment.status === 'active' || correctsDelivery,
    'SHIPMENT_CLOSED',
  );
};

export const applyShipmentCommand = <TType extends ShipmentCommand['type']>(
  shipment: ShipmentState,
  command: CommandOf<TType> & { type: TType },
  environment: ShipmentCommandEnvironment,
): ShipmentState => {
  requireOpenFor(shipment, command);
  // Convex's default runtime does not provide structuredClone.
  const next = {
    ...shipment,
    milestones: buildMilestones((milestone) => ({
      ...shipment.milestones[milestone],
    })),
  };
  SHIPMENT_COMMAND_HANDLERS[command.type](next, command, environment);
  return next;
};
