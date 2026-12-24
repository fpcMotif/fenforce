import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BATTERY_DEAL,
  buyingFixture,
  FAST_QUOTE,
  SLOW_QUOTE,
} from '../testing/dealCostFixtures';
import { signedInAs } from '../testing/sessionFixtures';
import { api } from './_generated/api';

const TODAY = '2026-12-01';

const orderFixture = async () => {
  const fixture = await buyingFixture();
  const fast = await fixture.addQuote('Fast', FAST_QUOTE);
  const slow = await fixture.addQuote('Slow', SLOW_QUOTE);
  const target = {
    workspaceId: fixture.workspaceId,
    costingId: fixture.costingId,
  };
  const place = (quoteId: typeof fast.quoteId, profit: number, reason = '') =>
    fixture.buyer.mutation(api.supplierPurchaseOrders.place, {
      ...target,
      expectedRevision: 1,
      quoteId,
      expectedProfitCnyMinor: profit,
      reference: 'PO-1',
      reason,
    });
  return { ...fixture, fast, slow, target, place };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${TODAY}T02:00:00Z`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('placing an order', () => {
  it('ranks offers by profit and orders the best without a reason', async () => {
    const { buyer, target, fast, place } = await orderFixture();
    const comparison = await buyer.query(api.dealCostings.compare, {
      ...target,
      today: TODAY,
    });
    expect(
      comparison.offers.map((offer) => [
        offer.supplierName,
        offer.evaluation.profitCnyMinor,
      ]),
    ).toEqual([
      ['Fast', 2_400_000],
      ['Slow', 1_730_000],
    ]);
    await place(fast.quoteId, 2_400_000);
    await expect(place(fast.quoteId, 2_400_000)).rejects.toThrow(
      'COSTING_ORDERED',
    );
  });

  it('asks why when the chosen offer earns less than the best one', async () => {
    const { slow, place } = await orderFixture();
    await expect(place(slow.quoteId, 1_730_000)).rejects.toThrow(
      'REASON_REQUIRED',
    );
    await place(slow.quoteId, 1_730_000, 'Fast failed our last inspection');
  });

  it('stops an order when the profit moved after the buyer looked', async () => {
    vi.setSystemTime(new Date('2026-12-20T02:00:00Z'));
    const { fast, place } = await orderFixture();
    // Ordering now would ship in January, after the refund ends.
    await expect(place(fast.quoteId, 2_400_000)).rejects.toThrow(
      'PROFIT_CHANGED',
    );
  });

  it('uses only the newest quote from each supplier', async () => {
    const { buyer, target, fast, place } = await orderFixture();
    await buyer.mutation(api.dealCostings.recordQuote, {
      ...target,
      supplierId: fast.supplierId,
      reference: 'Fast second quote',
      terms: SLOW_QUOTE,
    });
    await expect(place(fast.quoteId, 2_400_000)).rejects.toThrow(
      'QUOTE_NOT_CURRENT',
    );
  });

  it('refuses an offer with a missing cost', async () => {
    const { buyer, target, fast } = await orderFixture();
    await buyer.mutation(api.dealCostings.revise, {
      ...target,
      expectedRevision: 1,
      terms: { ...BATTERY_DEAL, incoterm: 'CIF' },
    });
    await expect(
      buyer.mutation(api.supplierPurchaseOrders.place, {
        ...target,
        expectedRevision: 2,
        quoteId: fast.quoteId,
        expectedProfitCnyMinor: 2_400_000,
        reference: 'PO-1',
      }),
    ).rejects.toThrow('QUOTE_BLOCKED');
  });
});

describe('real profit and shared costs', () => {
  it('shows real profit as bills arrive and marks it final once all are settled', async () => {
    const { buyer, target, fast, place } = await orderFixture();
    await place(fast.quoteId, 2_400_000);
    const record = (
      kind:
        | 'revenue'
        | 'refund'
        | 'goods'
        | 'inland-freight'
        | 'export-clearance'
        | 'origin-terminal'
        | 'inspection',
      amountCnyMinor: number,
      settled = true,
    ) =>
      buyer.mutation(api.supplierPurchaseOrders.recordActual, {
        ...target,
        kind,
        amountCnyMinor,
        settled,
        documentReference: `${kind} bill`,
      });
    const profit = () => buyer.query(api.supplierPurchaseOrders.profit, target);
    await record('goods', 10_170_000, false);
    expect(await profit()).toMatchObject({
      profitCnyMinor: 2_400_000,
      final: false,
    });
    await record('inland-freight', 420_000);
    await record('inspection', 80_000);
    expect((await profit()).profitCnyMinor).toBe(2_200_000);
    await expect(record('inspection', 80_000)).rejects.toThrow(
      'DOCUMENT_ALREADY_RECORDED',
    );
    await record('export-clearance', 50_000);
    await record('origin-terminal', 150_000);
    await record('revenue', 34_500_000);
    await record('refund', 1_800_000);
    await buyer.mutation(api.supplierPurchaseOrders.recordActual, {
      ...target,
      kind: 'goods',
      amountCnyMinor: 23_730_000,
      settled: true,
      documentReference: 'goods balance',
    });
    // 345,000 + 18,000 in; 339,000 + 4,200 + 800 + 500 + 1,500 out.
    expect(await profit()).toMatchObject({
      plannedProfitCnyMinor: 2_400_000,
      profitCnyMinor: 1_700_000,
      final: true,
    });
  });

  it('shares one freight bill across deals by weight', async () => {
    const { buyer, workspaceId, costingId } = await buyingFixture();
    const secondId = await buyer.mutation(api.dealCostings.create, {
      workspaceId,
      terms: { ...BATTERY_DEAL, grossWeightGrams: 1_000_000 },
    });
    const deals = [costingId, secondId].map((id) => ({
      costingId: id,
      expectedRevision: 1,
    }));
    const shared = {
      workspaceId,
      deals,
      basis: 'weight' as const,
      kind: 'inspection' as const,
      amountMinor: 100_000,
      currency: 'CNY' as const,
    };
    expect(await buyer.mutation(api.dealCostings.shareCost, shared)).toEqual([
      66_667, 33_333,
    ]);
    await expect(
      buyer.mutation(api.dealCostings.shareCost, shared),
    ).rejects.toThrow('COSTING_CHANGED');
  });
});

describe('access and input checks', () => {
  it('keeps supplier prices and profit from outsiders and ordinary members', async () => {
    const { test, workspaceId, target } = await orderFixture();
    const { session: outsider } = await signedInAs(test, 'Outsider');
    const { session: member, userId } = await signedInAs(test, 'Member');
    await test.run((context) =>
      context.db.insert('workspaceMembers', {
        workspaceId,
        userId,
        displayName: 'Member',
        role: 'member',
        createdAt: Date.now(),
      }),
    );
    for (const session of [outsider, member]) {
      await expect(
        session.query(api.dealCostings.compare, { ...target, today: TODAY }),
      ).rejects.toThrow('FORBIDDEN');
      await expect(
        session.query(api.supplierPurchaseOrders.profit, target),
      ).rejects.toThrow('FORBIDDEN');
    }
    const otherWorkspaceId = await outsider.mutation(api.workspaces.create, {
      name: 'Other',
    });
    await expect(
      outsider.query(api.dealCostings.compare, {
        ...target,
        workspaceId: otherWorkspaceId,
        today: TODAY,
      }),
    ).rejects.toThrow('COSTING_NOT_FOUND');
  });

  it.each([
    [{ plannedExportDate: '2026-02-30' }, 'INVALID_DATE'],
    [{ latestExportDate: '2026-12-02' }, 'INVALID_DATE_ORDER'],
    [
      { customerPayments: [{ basisPoints: 9000, daysFromExport: 0 }] },
      'INVALID_CUSTOMER_PAYMENTS',
    ],
    [{ quantityMilli: 0.5 }, 'INVALID_QUANTITY'],
  ])('rejects invalid deal terms %o', async (change, code) => {
    const { buyer, workspaceId } = await buyingFixture();
    await expect(
      buyer.mutation(api.dealCostings.create, {
        workspaceId,
        terms: { ...BATTERY_DEAL, ...change },
      }),
    ).rejects.toThrow(code);
  });
});
