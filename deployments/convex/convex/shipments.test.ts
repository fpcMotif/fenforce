import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { salesActor } from '../testing/accountFixtures';
import { salesFixture } from '../testing/salesFixtures';
import {
  actual,
  delivery,
  inspection,
  production,
  SHIPMENT_BOOKING,
  SHIPMENT_PLAN,
  shippingFixture,
} from '../testing/shipmentFixtures';
import { api } from './_generated/api';

const ORDER_QUANTITY = 1_250_500;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-05-01') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it('opens one shipping order per confirmed release with the quoted terms', async () => {
  const fixture = await shippingFixture();
  expect(await fixture.getOrder()).toMatchObject({
    incoterm: 'FCA',
    namedPlace: 'Shanghai warehouse',
    quantityMilli: ORDER_QUANTITY,
    requiredDeliveryDate: '2099-11-20',
  });
  await expect(
    fixture.seller.session.mutation(api.shippingOrders.open, {
      ...fixture.openArgs,
      operationId: 'open-again',
    }),
  ).rejects.toThrow('SHIPPING_ORDER_EXISTS');
});

it('refuses to ship an order the customer has not confirmed', async () => {
  const fixture = await salesFixture();
  await expect(
    fixture.seller.session.mutation(api.shippingOrders.open, {
      workspaceId: fixture.workspaceId,
      operationId: 'too-early',
      projectId: fixture.projectId,
      releaseReference: 'STANDARD',
      toleranceBasisPoints: 0,
      partialShipmentsAllowed: true,
      inspectionRequired: true,
      latestShipmentDate: null,
    }),
  ).rejects.toThrow('SALES_CONFIRMATION_REQUIRED');
});

it('ships an order in two lots from factory to buyer', async () => {
  const fixture = await shippingFixture();
  const first = await fixture.planLot(ORDER_QUANTITY);
  const { revision } = await fixture.getShipment(first);
  const second = await fixture.seller.session.mutation(api.shipments.split, {
    workspaceId: fixture.workspaceId,
    operationId: 'split',
    shipmentId: first,
    expectedRevision: revision,
    quantityMilli: 500_500,
    plan: SHIPMENT_PLAN,
    reason: 'Only 60% is ready',
  });
  for (const [shipmentId, quantity] of [
    [first, 750_000],
    [second, 500_500],
  ] as const) {
    for (const command of [
      SHIPMENT_BOOKING,
      production('2026-03-02'),
      inspection('2026-03-04'),
      actual('carrierReceived', '2026-03-08'),
      actual('exportCleared', '2026-03-09'),
      actual('onBoard', '2026-03-11'),
      actual('departed', '2026-03-11'),
      actual('arrived', '2026-04-08'),
      actual('importCleared', '2026-04-10'),
      delivery('2026-04-13', quantity),
    ])
      await fixture.run(shipmentId, command);
    expect((await fixture.getOrder()).progress.complete).toBe(
      shipmentId === second,
    );
  }
  const order = await fixture.getOrder();
  expect(order.shipments.map((shipment) => shipment.reference)).toEqual([
    'STANDARD/1',
    'STANDARD/2',
  ]);
  expect(order.progress).toMatchObject({
    receivedMilli: ORDER_QUANTITY,
    unplannedMilli: 0,
  });
  const history = await fixture.seller.session.query(api.shipments.history, {
    workspaceId: fixture.workspaceId,
    shipmentId: first,
    paginationOpts: { numItems: 20, cursor: null },
  });
  expect(history.page).toHaveLength(12);
  expect(history.page.at(-2)).toMatchObject({
    actorName: 'Seller A',
    command: { type: 'split', reason: 'Only 60% is ready' },
  });
});

it('applies a retried command once and rejects a reused id or stale revision', async () => {
  const fixture = await shippingFixture();
  const shipmentId = await fixture.planLot(ORDER_QUANTITY);
  const args = {
    workspaceId: fixture.workspaceId,
    operationId: 'retry-me',
    shipmentId,
    expectedRevision: 1,
    command: production('2026-03-02'),
  };
  const execute = (input: typeof args) =>
    fixture.seller.session.mutation(api.shipments.execute, input);
  expect(await execute(args)).toEqual({ revision: 2 });
  expect(await execute(args)).toEqual({ revision: 2 });
  expect((await fixture.getShipment(shipmentId)).revision).toBe(2);
  await expect(
    execute({ ...args, command: production('2026-03-03') }),
  ).rejects.toThrow('OPERATION_ID_REUSED');
  await expect(execute({ ...args, operationId: 'stale' })).rejects.toThrow(
    'SHIPMENT_CHANGED',
  );
});

it('previews a command without saving it', async () => {
  const fixture = await shippingFixture();
  const shipmentId = await fixture.planLot(ORDER_QUANTITY);
  const preview = (command: Parameters<typeof fixture.run>[1]) =>
    fixture.seller.session.query(api.shipments.preview, {
      workspaceId: fixture.workspaceId,
      shipmentId,
      command,
      asOfDate: '2026-02-20',
    });
  expect(
    await preview({
      type: 'reviseEstimate',
      milestone: 'productionReady',
      date: '2026-03-20',
      reason: 'Factory holiday',
    }),
  ).toMatchObject({
    accepted: true,
    before: { alerts: [] },
    after: { alerts: [{ code: 'LATEST_SHIPMENT_AT_RISK', daysLate: 9 }] },
  });
  expect(await preview(actual('arrived', '2026-04-08'))).toEqual({
    accepted: false,
    code: 'SHIPMENT_PREREQUISITE_OPEN',
  });
  expect(await fixture.getShipment(shipmentId)).toMatchObject({
    revision: 1,
    milestones: { productionReady: { estimated: null } },
  });
});

it('lists late shipments worst first and only for accounts the member can see', async () => {
  const fixture = await shippingFixture();
  const slightlyLate = await fixture.planLot(500_000);
  const veryLate = await fixture.planLot(500_000);
  await fixture.planLot(250_500);
  for (const [shipmentId, date] of [
    [slightlyLate, '2026-03-13'],
    [veryLate, '2026-03-30'],
  ] as const)
    await fixture.run(shipmentId, {
      type: 'reviseEstimate',
      milestone: 'productionReady',
      date,
      reason: 'Raw material late',
    });
  const attention = (actor: Pick<typeof fixture.seller, 'session'>) =>
    actor.session.query(api.shipments.attention, {
      workspaceId: fixture.workspaceId,
      asOfDate: '2026-02-20',
    });
  const mine = await attention(fixture.seller);
  expect(mine.scannedAll).toBe(true);
  expect(mine.shipments.map((item) => item.shipmentId)).toEqual([
    veryLate,
    slightlyLate,
  ]);
  expect((await attention(fixture.other)).shipments).toEqual([]);
  expect((await attention(fixture.manager)).shipments).toHaveLength(2);
});

it('hides shipments from other sellers, administrators and other workspaces', async () => {
  const fixture = await shippingFixture();
  const shipmentId = await fixture.planLot(ORDER_QUANTITY);
  const args = {
    workspaceId: fixture.workspaceId,
    operationId: 'intrusion',
    shipmentId,
    expectedRevision: 1,
    command: production('2026-03-02'),
  };
  await expect(
    fixture.other.session.mutation(api.shipments.execute, args),
  ).rejects.toThrow('COMPANY_NOT_FOUND');
  const administrator = await salesActor(
    fixture.test,
    fixture.workspaceId,
    'admin',
  );
  await expect(
    administrator.session.mutation(api.shipments.execute, args),
  ).rejects.toThrow('FORBIDDEN');
  const { session: outsider } = fixture.other;
  const otherWorkspaceId = await outsider.mutation(api.workspaces.create, {
    name: 'Elsewhere',
  });
  await expect(
    outsider.query(api.shippingOrders.get, {
      workspaceId: otherWorkspaceId,
      shippingOrderId: fixture.shippingOrderId,
      asOfDate: '2026-03-01',
    }),
  ).rejects.toThrow();
});

it('lets only a manager waive an inspection', async () => {
  const fixture = await shippingFixture();
  const shipmentId = await fixture.planLot(ORDER_QUANTITY);
  await fixture.run(shipmentId, production('2026-03-02'));
  const waive = {
    type: 'waiveInspection' as const,
    waivedOn: '2026-03-03',
    reason: 'Buyer accepted factory report',
  };
  await expect(fixture.run(shipmentId, waive)).rejects.toThrow('FORBIDDEN');
  await fixture.run(shipmentId, waive, fixture.manager);
  expect((await fixture.getShipment(shipmentId)).inspection?.result).toBe(
    'waived',
  );
});

it('frees the quantity of a cancelled lot but keeps goods already with the carrier', async () => {
  const fixture = await shippingFixture();
  const cancel = { type: 'cancel' as const, reason: 'Order rescheduled' };
  const first = await fixture.planLot(ORDER_QUANTITY);
  await expect(fixture.planLot(1_000)).rejects.toThrow(
    'SHIPMENT_EXCEEDS_ORDER_QUANTITY',
  );
  await fixture.run(first, cancel);
  const second = await fixture.planLot(ORDER_QUANTITY);
  for (const command of [
    SHIPMENT_BOOKING,
    production('2026-03-02'),
    inspection('2026-03-04'),
    actual('carrierReceived', '2026-03-08'),
  ])
    await fixture.run(second, command);
  await expect(fixture.run(second, cancel)).rejects.toThrow(
    'SHIPMENT_ALREADY_WITH_CARRIER',
  );
});
