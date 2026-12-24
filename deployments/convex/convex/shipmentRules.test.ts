import { describe, expect, it } from 'vitest';

import {
  actual,
  delivery,
  inspection,
  production,
  SHIPMENT_BOOKING,
  SHIPMENT_PLAN,
  SHIPPING_RULES,
} from '../testing/shipmentFixtures';
import { assessShipment } from './shipmentAssessment';
import {
  applyShipmentCommand,
  planShipment,
  splitShipment,
} from './shipmentCommands';
import type {
  Incoterm,
  ShipmentCommand,
  ShipmentState,
  ShippingOrderRules,
} from './shipmentContract';
import { shippingProgress } from './shipmentQuantity';

const planned = (order: ShippingOrderRules = SHIPPING_RULES) =>
  planShipment(order, [], {
    quantityMilli: order.quantityMilli,
    transportMode: 'sea',
    plan: {
      ...SHIPMENT_PLAN,
      inspectionPassed: order.inspectionRequired
        ? SHIPMENT_PLAN.inspectionPassed
        : null,
    },
  });

const after = (
  commands: ShipmentCommand[],
  order: ShippingOrderRules = SHIPPING_RULES,
  start: ShipmentState = planned(order),
  siblings: ShipmentState[] = [],
) =>
  commands.reduce(
    (shipment, command) =>
      applyShipmentCommand(shipment, command, {
        order,
        siblings,
        latestAllowedDate: '2026-12-31',
        canWaiveInspection: false,
      }),
    start,
  );

const assess = (
  shipment: ShipmentState,
  asOfDate: string,
  order: ShippingOrderRules = SHIPPING_RULES,
) => assessShipment(order, shipment, asOfDate);

const codes = (
  shipment: ShipmentState,
  asOfDate: string,
  order?: ShippingOrderRules,
) => assess(shipment, asOfDate, order).alerts.map((alert) => alert.code);

const forecastOf = (
  shipment: ShipmentState,
  milestone: string,
  asOfDate = '2026-02-20',
) =>
  assess(shipment, asOfDate).timeline.find(
    (entry) => entry.milestone === milestone,
  );

const onBoardCommands = [
  SHIPMENT_BOOKING,
  production('2026-03-02'),
  inspection('2026-03-04'),
  actual('carrierReceived', '2026-03-08'),
  actual('exportCleared', '2026-03-09'),
  actual('onBoard', '2026-03-11'),
];

describe('delay forecast', () => {
  it('has no alerts while everything follows the plan', () => {
    expect(codes(planned(), '2026-02-20')).toEqual([]);
  });

  it('pushes a factory delay through to arrival and names the factory step as the cause', () => {
    const shipment = after([
      {
        type: 'reviseEstimate',
        milestone: 'productionReady',
        date: '2026-03-14',
        reason: 'Raw material late',
      },
    ]);
    expect(forecastOf(shipment, 'delivered')).toMatchObject({
      forecast: '2026-04-25',
      daysLate: 12,
      causedBy: 'productionReady',
    });
    expect(assess(shipment, '2026-02-20').alerts).toContainEqual({
      code: 'LATEST_SHIPMENT_AT_RISK',
      severity: 'critical',
      milestone: 'onBoard',
      daysLate: 3,
      causedBy: 'productionReady',
    });
  });

  it('does not push the goods back when only the booking is confirmed late', () => {
    const shipment = after([
      { ...SHIPMENT_BOOKING, confirmedOn: '2026-03-01' },
    ]);
    expect(forecastOf(shipment, 'carrierReceived')?.forecast).toBe(
      '2026-03-08',
    );
  });

  it('warns when the goods will miss the booked vessel cargo cutoff', () => {
    const shipment = after([
      SHIPMENT_BOOKING,
      {
        type: 'reviseEstimate',
        milestone: 'productionReady',
        date: '2026-03-05',
        reason: 'Line stopped',
      },
    ]);
    expect(assess(shipment, '2026-02-26').alerts).toContainEqual(
      expect.objectContaining({ code: 'CARGO_CUTOFF_AT_RISK', daysLate: 2 }),
    );
  });

  it('keeps the original plan when the carrier rolls the booking', () => {
    const shipment = after([
      SHIPMENT_BOOKING,
      {
        ...SHIPMENT_BOOKING,
        bookingReference: 'BK-2',
        voyage: '013E',
        cargoCutoffDate: '2026-03-16',
        departureDate: '2026-03-18',
        arrivalDate: '2026-04-15',
        changeReason: 'Rolled by carrier',
      },
    ]);
    expect(forecastOf(shipment, 'arrived')).toMatchObject({
      planned: '2026-04-08',
      forecast: '2026-04-15',
      daysLate: 7,
      causedBy: 'onBoard',
    });
  });

  it('moves the booked arrival when the goods miss the booked departure', () => {
    const shipment = after([
      SHIPMENT_BOOKING,
      {
        type: 'reviseEstimate',
        milestone: 'productionReady',
        date: '2026-03-10',
        reason: 'Line stopped',
      },
    ]);
    expect(forecastOf(shipment, 'departed')?.forecast).toBe('2026-03-16');
    expect(forecastOf(shipment, 'arrived')?.forecast).toBe('2026-04-13');
  });

  it('moves the arrival estimate once for a late departure, then trusts a newer estimate', () => {
    const departed = after([
      ...onBoardCommands,
      actual('departed', '2026-03-14'),
    ]);
    expect(forecastOf(departed, 'arrived', '2026-03-14')?.forecast).toBe(
      '2026-04-11',
    );
    const updated = after(
      [
        {
          type: 'reviseEstimate',
          milestone: 'arrived',
          date: '2026-04-09',
          reason: 'Carrier update',
        },
      ],
      SHIPPING_RULES,
      departed,
    );
    expect(forecastOf(updated, 'arrived', '2026-03-14')?.forecast).toBe(
      '2026-04-09',
    );
  });

  it('blames the ship when it slips further than the late goods', () => {
    const shipment = after([
      { ...SHIPMENT_BOOKING, departureDate: '2026-03-23' },
      {
        type: 'reviseEstimate',
        milestone: 'productionReady',
        date: '2026-03-05',
        reason: 'Line stopped',
      },
    ]);
    expect(forecastOf(shipment, 'onBoard')).toMatchObject({
      daysLate: 12,
      causedBy: 'onBoard',
    });
  });

  it('moves an unfinished step to today once its date has passed', () => {
    const shipment = after([SHIPMENT_BOOKING]);
    expect(forecastOf(shipment, 'productionReady', '2026-03-06')).toMatchObject(
      { forecast: '2026-03-06', daysLate: 4 },
    );
    expect(
      assess(shipment, '2026-03-06').alerts.filter(
        (alert) => alert.code === 'MILESTONE_OVERDUE',
      ),
    ).toMatchObject([{ milestone: 'productionReady', daysLate: 4 }]);
  });
});

describe('factory and inspection gate', () => {
  it('accepts an inspection only at 100% produced and 80% packed', () => {
    expect(() =>
      after([production('2026-03-02', 100, 79), inspection('2026-03-04')]),
    ).toThrow('SHIPMENT_PREREQUISITE_OPEN');
    expect(
      after([production('2026-03-02', 100, 80), inspection('2026-03-04')])
        .milestones.inspectionPassed.actual,
    ).toBe('2026-03-04');
  });

  it('holds goods that failed inspection until they pass again', () => {
    const failed = after([
      SHIPMENT_BOOKING,
      production('2026-03-02'),
      inspection('2026-03-04', 'failed'),
    ]);
    expect(codes(failed, '2026-03-04')).toContain('INSPECTION_FAILED');
    expect(() =>
      after([actual('carrierReceived', '2026-03-08')], SHIPPING_RULES, failed),
    ).toThrow('SHIPMENT_PREREQUISITE_OPEN');
    const reworked = after(
      [inspection('2026-03-06'), actual('carrierReceived', '2026-03-08')],
      SHIPPING_RULES,
      failed,
    );
    expect(codes(reworked, '2026-03-08')).not.toContain('INSPECTION_FAILED');
  });

  it('voids a passed inspection when the factory reopens production', () => {
    const shipment = after([
      production('2026-03-02'),
      inspection('2026-03-04'),
      production('2026-03-05', 90, 90),
    ]);
    expect(shipment.inspection).toBeNull();
    expect(shipment.milestones.inspectionPassed.actual).toBeNull();
  });

  it('skips the inspection step for orders that do not need one', () => {
    const order = { ...SHIPPING_RULES, inspectionRequired: false };
    const shipment = after(
      [
        SHIPMENT_BOOKING,
        production('2026-03-02'),
        actual('carrierReceived', '2026-03-08'),
      ],
      order,
    );
    expect(
      assess(shipment, '2026-03-08', order).timeline.map(
        (entry) => entry.milestone,
      ),
    ).not.toContain('inspectionPassed');
  });
});

describe('recorded facts', () => {
  it('rejects dates that contradict earlier or later steps', () => {
    const shipment = after(onBoardCommands);
    expect(() =>
      after([actual('departed', '2026-03-10')], SHIPPING_RULES, shipment),
    ).toThrow('SHIPMENT_DATE_OUT_OF_SEQUENCE');
    expect(() =>
      after(
        [actual('carrierReceived', '2026-03-12', 'Typing error')],
        SHIPPING_RULES,
        shipment,
      ),
    ).toThrow('SHIPMENT_DATE_OUT_OF_SEQUENCE');
  });

  it('needs a reason to correct a recorded date', () => {
    const shipment = after(onBoardCommands);
    expect(() =>
      after([actual('onBoard', '2026-03-12')], SHIPPING_RULES, shipment),
    ).toThrow('SALES_TEXT_REQUIRED');
    expect(
      after(
        [actual('onBoard', '2026-03-12', 'Bill of lading shows 12 March')],
        SHIPPING_RULES,
        shipment,
      ).milestones.onBoard.actual,
    ).toBe('2026-03-12');
  });

  it('withdraws only the last recorded step', () => {
    const shipment = after(onBoardCommands);
    const withdraw = (milestone: 'carrierReceived' | 'onBoard') =>
      after(
        [{ type: 'withdrawActual', milestone, reason: 'Wrong container' }],
        SHIPPING_RULES,
        shipment,
      );
    expect(() => withdraw('carrierReceived')).toThrow(
      'SHIPMENT_LATER_MILESTONE_DONE',
    );
    expect(withdraw('onBoard').milestones.onBoard.actual).toBeNull();
  });

  it('refuses future dates', () => {
    expect(() => after([production('2027-01-01')])).toThrow(
      'SHIPMENT_DATE_IN_FUTURE',
    );
  });

  it('flags a short delivery and requires an explanation', () => {
    const arrived = after([
      ...onBoardCommands,
      actual('departed', '2026-03-11'),
      actual('arrived', '2026-04-08'),
      actual('importCleared', '2026-04-10'),
    ]);
    const receive = (notes: string) =>
      after([delivery('2026-04-13', 980_000, notes)], SHIPPING_RULES, arrived);
    expect(() => receive('')).toThrow('SALES_TEXT_REQUIRED');
    const short = receive('Two bags torn');
    expect(codes(short, '2026-04-13')).toContain('DELIVERY_DISCREPANCY');
    expect(shippingProgress(SHIPPING_RULES, [short]).complete).toBe(false);
  });
});

describe('trade terms', () => {
  it.each<[Incoterm, string]>([
    ['EXW', 'inspectionPassed'],
    ['FCA', 'carrierReceived'],
    ['FAS', 'carrierReceived'],
    ['FOB', 'onBoard'],
    ['CIF', 'onBoard'],
    ['CIP', 'carrierReceived'],
    ['DAP', 'delivered'],
    ['DDP', 'delivered'],
  ])('passes risk under %s at %s', (incoterm, milestone) => {
    const order = { ...SHIPPING_RULES, incoterm };
    expect(assess(planned(order), '2026-02-20', order).riskTransfersAt).toBe(
      milestone,
    );
  });

  it('chases the buyer for the booking under FOB and the seller under CIF', () => {
    const bookingParty = (incoterm: Incoterm) => {
      const order = { ...SHIPPING_RULES, incoterm };
      return assess(planned(order), '2026-02-20', order).nextSteps.find(
        (step) => step.milestone === 'bookingConfirmed',
      )?.party;
    };
    expect(bookingParty('FOB')).toBe('buyer');
    expect(bookingParty('CIF')).toBe('seller');
  });

  it('warns about a sea-only term on an air shipment', () => {
    const shipment = { ...planned(), transportMode: 'air' as const };
    expect(codes(shipment, '2026-02-20')).toContain('SEA_ONLY_INCOTERM');
  });
});

describe('partial shipments', () => {
  const noPartials = { ...SHIPPING_RULES, partialShipmentsAllowed: false };

  it('splits a lot without changing the total', () => {
    const { remaining, separated } = splitShipment(
      planned(),
      SHIPPING_RULES,
      400_000,
      SHIPMENT_PLAN,
    );
    expect(
      shippingProgress(SHIPPING_RULES, [remaining, separated]),
    ).toMatchObject({ plannedMilli: 1_000_000, unplannedMilli: 0 });
    expect(() =>
      splitShipment(planned(), SHIPPING_RULES, 1_000_000, SHIPMENT_PLAN),
    ).toThrow('SHIPMENT_SPLIT_LEAVES_NOTHING');
  });

  it('allows two lots on one vessel but not on two when partials are forbidden', () => {
    const { remaining, separated } = splitShipment(
      planned(noPartials),
      noPartials,
      400_000,
      SHIPMENT_PLAN,
    );
    const first = after([SHIPMENT_BOOKING], noPartials, remaining);
    const book = (voyage: string) =>
      after(
        [{ ...SHIPMENT_BOOKING, loadingPlace: 'Ningbo', voyage }],
        noPartials,
        separated,
        [first],
      );
    expect(book('012e').booking?.loadingPlace).toBe('Ningbo');
    expect(() => book('013E')).toThrow('PARTIAL_SHIPMENT_NOT_ALLOWED');
  });

  it('allows over-shipment only within the agreed tolerance', () => {
    const lot = (toleranceBasisPoints: number) => () =>
      planShipment({ ...SHIPPING_RULES, toleranceBasisPoints }, [], {
        quantityMilli: 1_050_000,
        transportMode: 'sea',
        plan: SHIPMENT_PLAN,
      });
    expect(lot(499)).toThrow('SHIPMENT_EXCEEDS_ORDER_QUANTITY');
    expect(lot(500)).not.toThrow();
  });
});
