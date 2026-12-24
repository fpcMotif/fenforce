import {
  SHIPMENT_MILESTONES,
  type ShipmentForecastEntry,
  type ShipmentMilestone,
  type ShipmentState,
  type ShippingOrderRules,
} from './shipmentContract';
import { addDays, daysBetween, latestDate } from './shipmentDates';
import {
  applicableMilestones,
  leadTimeSource,
  milestoneParty,
  milestonePrerequisites,
} from './shipmentRules';

type ForecastOrder = Pick<
  ShippingOrderRules,
  'incoterm' | 'inspectionRequired'
>;
type Forecast = Map<ShipmentMilestone, ShipmentForecastEntry>;

const expectedDate = (shipment: ShipmentState, milestone: ShipmentMilestone) =>
  shipment.milestones[milestone].estimated ??
  shipment.milestones[milestone].planned;

const earliestAfter = (
  shipment: ShipmentState,
  milestone: ShipmentMilestone,
  prerequisite: ShipmentForecastEntry,
  inspectionRequired: boolean,
) => {
  const source = leadTimeSource(milestone, inspectionRequired);
  if (source !== prerequisite.milestone) return prerequisite.forecast;
  const { planned, estimated } = shipment.milestones[milestone];
  if (planned !== null && estimated === null)
    return addDays(
      prerequisite.forecast,
      daysBetween(prerequisite.planned, planned),
    );
  // A booked arrival assumes the booked departure, so missing it moves both.
  const departure = expectedDate(shipment, 'departed');
  if (
    milestone !== 'arrived' ||
    prerequisite.done ||
    estimated === null ||
    departure === null
  )
    return prerequisite.forecast;
  return addDays(
    prerequisite.forecast,
    Math.max(0, daysBetween(departure, estimated)),
  );
};

const rootCause = (
  milestone: ShipmentMilestone,
  daysLate: number,
  ownDate: string,
  constraints: { date: string; entry: ShipmentForecastEntry }[],
  source: ShipmentMilestone | undefined,
) => {
  if (daysLate <= 0) return null;
  const binding = constraints
    .filter(({ date }) => date > ownDate)
    .sort((first, second) => second.date.localeCompare(first.date))[0];
  const lateSource = constraints.find(
    ({ entry }) => entry.milestone === source && entry.daysLate >= daysLate,
  );
  const origin = binding ?? lateSource;
  if (origin === undefined) return milestone;
  return origin.entry.causedBy ?? origin.entry.milestone;
};

const forecastMilestone = (
  order: ForecastOrder,
  shipment: ShipmentState,
  milestone: ShipmentMilestone,
  asOfDate: string,
  forecast: Forecast,
): ShipmentForecastEntry | null => {
  const { planned, estimated, actual } = shipment.milestones[milestone];
  if (planned === null) return null;
  const constraints = milestonePrerequisites(
    milestone,
    order.inspectionRequired,
  ).flatMap((prerequisite) => {
    const entry = forecast.get(prerequisite);
    if (entry === undefined) return [];
    const date = earliestAfter(
      shipment,
      milestone,
      entry,
      order.inspectionRequired,
    );
    return [{ date, entry }];
  });
  const ownDate = latestDate([estimated ?? planned, asOfDate]);
  const date =
    actual ?? latestDate([ownDate, ...constraints.map((item) => item.date)]);
  const daysLate = daysBetween(planned, date);
  return {
    milestone,
    planned,
    forecast: date,
    done: actual !== null,
    daysLate,
    causedBy: rootCause(
      milestone,
      daysLate,
      actual === null ? ownDate : (estimated ?? planned),
      constraints,
      leadTimeSource(milestone, order.inspectionRequired),
    ),
    party: milestoneParty(milestone, order.incoterm),
  };
};

export const forecastShipment = (
  order: ForecastOrder,
  shipment: ShipmentState,
  asOfDate: string,
): ShipmentForecastEntry[] => {
  const forecast: Forecast = new Map();
  const applicable = applicableMilestones(order.inspectionRequired);
  for (const milestone of SHIPMENT_MILESTONES) {
    if (!applicable.includes(milestone)) continue;
    const entry = forecastMilestone(
      order,
      shipment,
      milestone,
      asOfDate,
      forecast,
    );
    if (entry !== null) forecast.set(milestone, entry);
  }
  return [...forecast.values()];
};
