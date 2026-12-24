import type {
  ShipmentAlert,
  ShipmentAssessment,
  ShipmentForecastEntry,
  ShipmentMilestone,
  ShipmentState,
  ShippingOrderRules,
} from './shipmentContract';
import { daysBetween } from './shipmentDates';
import { forecastShipment } from './shipmentForecast';
import {
  isSeaOnlyIncoterm,
  openPrerequisites,
  riskTransferMilestone,
  shipmentDateMilestone,
} from './shipmentRules';

type AssessmentInput = {
  order: ShippingOrderRules;
  shipment: ShipmentState;
  timeline: ShipmentForecastEntry[];
  asOfDate: string;
};

const COMMAND_BY_MILESTONE: Partial<Record<ShipmentMilestone, string>> = {
  productionReady: 'reportProduction',
  inspectionPassed: 'recordInspection',
  bookingConfirmed: 'confirmBooking',
  delivered: 'recordDelivery',
};

const deadlineAlert = (
  { timeline }: AssessmentInput,
  milestone: ShipmentMilestone,
  deadline: string | null,
  codes: { atRisk: ShipmentAlert['code']; missed: ShipmentAlert['code'] },
): ShipmentAlert[] => {
  const entry = timeline.find((item) => item.milestone === milestone);
  if (entry === undefined || deadline === null || entry.forecast <= deadline)
    return [];
  return [
    {
      code: entry.done ? codes.missed : codes.atRisk,
      severity: 'critical',
      milestone,
      daysLate: daysBetween(deadline, entry.forecast),
      causedBy: entry.causedBy,
    },
  ];
};

const overdueAlerts = (input: AssessmentInput): ShipmentAlert[] => {
  const { order, shipment, asOfDate } = input;
  return readyMilestones(input).flatMap((entry) => {
    const { estimated } = shipment.milestones[entry.milestone];
    const dueDate = estimated ?? entry.planned;
    if (dueDate >= asOfDate) return [];
    return [
      {
        code: 'MILESTONE_OVERDUE' as const,
        severity:
          entry.milestone === riskTransferMilestone(order)
            ? ('critical' as const)
            : ('warning' as const),
        milestone: entry.milestone,
        daysLate: daysBetween(dueDate, asOfDate),
        causedBy: entry.milestone,
      },
    ];
  });
};

const plainAlert = (
  code: ShipmentAlert['code'],
  severity: ShipmentAlert['severity'],
  milestone: ShipmentMilestone,
): ShipmentAlert => ({
  code,
  severity,
  milestone,
  daysLate: 0,
  causedBy: null,
});

const conditionAlerts = ({ order, shipment }: AssessmentInput) => {
  const alerts: ShipmentAlert[] = [];
  if (shipment.inspection?.result === 'failed')
    alerts.push(
      plainAlert('INSPECTION_FAILED', 'critical', 'inspectionPassed'),
    );
  if (
    shipment.delivery !== null &&
    (shipment.delivery.receivedQuantityMilli !== shipment.quantityMilli ||
      shipment.delivery.discrepancyNotes !== '')
  )
    alerts.push(plainAlert('DELIVERY_DISCREPANCY', 'critical', 'delivered'));
  if (isSeaOnlyIncoterm(order.incoterm) && shipment.transportMode !== 'sea')
    alerts.push(plainAlert('SEA_ONLY_INCOTERM', 'warning', 'onBoard'));
  return alerts;
};

const shipmentAlerts = (input: AssessmentInput): ShipmentAlert[] => {
  const { order, shipment } = input;
  const cutoffDate =
    shipment.milestones.carrierReceived.actual === null
      ? (shipment.booking?.cargoCutoffDate ?? null)
      : null;
  return [
    ...conditionAlerts(input),
    ...deadlineAlert(input, 'carrierReceived', cutoffDate, {
      atRisk: 'CARGO_CUTOFF_AT_RISK',
      missed: 'CARGO_CUTOFF_AT_RISK',
    }),
    ...deadlineAlert(
      input,
      shipmentDateMilestone(shipment.transportMode),
      order.latestShipmentDate,
      { atRisk: 'LATEST_SHIPMENT_AT_RISK', missed: 'LATEST_SHIPMENT_MISSED' },
    ),
    ...deadlineAlert(
      input,
      riskTransferMilestone(order),
      order.requiredDeliveryDate,
      { atRisk: 'DELIVERY_DATE_AT_RISK', missed: 'DELIVERY_DATE_MISSED' },
    ),
    ...overdueAlerts(input),
  ];
};

const readyMilestones = ({ order, shipment, timeline }: AssessmentInput) =>
  timeline.filter(
    (entry) =>
      !entry.done &&
      openPrerequisites(
        shipment.milestones,
        entry.milestone,
        order.inspectionRequired,
      ).length === 0,
  );

const shipmentPhase = (
  order: ShippingOrderRules,
  shipment: ShipmentState,
): ShipmentAssessment['phase'] => {
  if (shipment.status !== 'active') return shipment.status;
  const { milestones } = shipment;
  if (milestones.arrived.actual !== null) return 'arrived';
  if (milestones.departed.actual !== null) return 'in-transit';
  if (milestones.carrierReceived.actual !== null) return 'with-carrier';
  const open = openPrerequisites(
    milestones,
    'carrierReceived',
    order.inspectionRequired,
  );
  return open.length === 0 ? 'ready-to-ship' : 'preparing';
};

export const assessShipment = (
  order: ShippingOrderRules,
  shipment: ShipmentState,
  asOfDate: string,
): ShipmentAssessment => {
  const timeline = forecastShipment(order, shipment, asOfDate);
  const input = { order, shipment, timeline, asOfDate };
  const riskTransfersAt = riskTransferMilestone(order);
  const cancelled = shipment.status === 'cancelled';
  return {
    phase: shipmentPhase(order, shipment),
    riskTransfersAt,
    riskTransferredOn: shipment.milestones[riskTransfersAt].actual,
    timeline,
    alerts: cancelled ? [] : shipmentAlerts(input),
    nextSteps: cancelled
      ? []
      : readyMilestones(input).map((entry) => ({
          milestone: entry.milestone,
          party: entry.party,
          dueDate: entry.forecast,
          command: COMMAND_BY_MILESTONE[entry.milestone] ?? 'recordActual',
        })),
  };
};
