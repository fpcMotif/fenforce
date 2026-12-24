import { describe, expect, it } from 'vitest';

import {
  BATTERY_DEAL,
  FAST_QUOTE,
  SLOW_QUOTE,
} from '../testing/dealCostFixtures';
import type { DealTerms, SupplierQuoteTerms } from './dealCostContract';
import { evaluateQuote, rankEvaluations } from './dealCostEvaluation';
import { allocateMinor } from './dealCostMoney';

const codes = (deal: DealTerms, quote: SupplierQuoteTerms) =>
  evaluateQuote(deal, quote).issues.map((found) =>
    found.costKind === null ? found.code : `${found.code}:${found.costKind}`,
  );

describe('landed cost and profit', () => {
  it('matches a deal worked out by hand', () => {
    // Goods 339,000 with VAT, 300,000 without; 6% back is 18,000; other costs 5,000; sale 350,000.
    expect(evaluateQuote(BATTERY_DEAL, FAST_QUOTE)).toMatchObject({
      complete: true,
      exportDate: '2026-12-28',
      revenueCnyMinor: 35_000_000,
      goodsCnyMinor: 33_900_000,
      refundCnyMinor: 1_800_000,
      landedCnyMinor: 32_600_000,
      profitCnyMinor: 2_400_000,
      marginBasisPoints: 686,
      exchangeCostMicros: 6_520_000,
      breakEvenRateMicros: 6_520_000,
      minimumSellUnitPriceMicros: 5_174_604,
    });
  });

  it('prefers the dearer supplier when the cheaper one ships after the refund ends', () => {
    const [best, other] = rankEvaluations(
      [SLOW_QUOTE, FAST_QUOTE].map((quote) => ({
        quote,
        evaluation: evaluateQuote(BATTERY_DEAL, quote),
      })),
    );
    expect(best.quote).toBe(FAST_QUOTE);
    expect(other.evaluation).toMatchObject({
      exportDate: '2027-01-03',
      refundCnyMinor: 0,
      profitCnyMinor: 1_730_000,
    });
    expect(best.evaluation.issues).toEqual([
      {
        code: 'REFUND_RATE_DROPS',
        severity: 'warning',
        costKind: null,
        date: '2027-01-01',
        amountCnyMinor: 1_800_000,
      },
    ]);
  });

  it('gives no refund without a special VAT invoice', () => {
    const quote = { ...FAST_QUOTE, invoice: 'general' as const };
    expect(evaluateQuote(BATTERY_DEAL, quote).refundCnyMinor).toBe(0);
    expect(codes(BATTERY_DEAL, quote)).toContain('NO_VAT_REFUND');
  });

  it('limits the refund to the reduced VAT rate a small supplier charged', () => {
    const quote = {
      ...FAST_QUOTE,
      vatBasisPoints: 300,
      priceBreaks: [
        { minimumQuantityMilli: 1000, unitPriceMicros: 30_900_000 },
      ],
    };
    expect(evaluateQuote(BATTERY_DEAL, quote).refundCnyMinor).toBe(900_000);
  });

  it('adds VAT to a price quoted without it', () => {
    const quote = {
      ...FAST_QUOTE,
      priceIncludesVat: false,
      priceBreaks: [
        { minimumQuantityMilli: 1000, unitPriceMicros: 30_000_000 },
      ],
    };
    expect(evaluateQuote(BATTERY_DEAL, quote).goodsCnyMinor).toBe(33_900_000);
  });
});

describe('costs, order size and timing', () => {
  it('treats an unknown cost as missing and a zero cost as known', () => {
    const cif = { ...BATTERY_DEAL, incoterm: 'CIF' as const };
    expect(codes(cif, FAST_QUOTE)).toEqual(
      expect.arrayContaining([
        'COST_MISSING:main-freight',
        'COST_MISSING:insurance',
      ]),
    );
    const known = {
      ...cif,
      costs: [
        ...cif.costs,
        {
          kind: 'main-freight' as const,
          amountMinor: 100_000,
          currency: 'USD' as const,
        },
        {
          kind: 'insurance' as const,
          amountMinor: 0,
          currency: 'USD' as const,
        },
      ],
    };
    const evaluation = evaluateQuote(known, FAST_QUOTE);
    expect(evaluation.complete).toBe(true);
    // Freight is taken off the sale first: 326,000 CNY of cost over 49,000 USD at the port.
    expect(evaluation.exchangeCostMicros).toBe(6_653_061);
  });

  it('stops a cost the buyer pays under the chosen term', () => {
    const deal = {
      ...BATTERY_DEAL,
      costs: [
        ...BATTERY_DEAL.costs,
        {
          kind: 'main-freight' as const,
          amountMinor: 100_000,
          currency: 'USD' as const,
        },
      ],
    };
    expect(codes(deal, FAST_QUOTE)).toContain(
      'COST_PAID_BY_BUYER:main-freight',
    );
  });

  it('drops shared costs that a supplier already covers', () => {
    const quote = {
      ...FAST_QUOTE,
      coveredCosts: ['inland-freight' as const],
    };
    expect(evaluateQuote(BATTERY_DEAL, quote).profitCnyMinor).toBe(2_700_000);
  });

  it('orders up to a price break when that costs less', () => {
    const quote = {
      ...FAST_QUOTE,
      priceBreaks: [
        { minimumQuantityMilli: 1000, unitPriceMicros: 33_900_000 },
        { minimumQuantityMilli: 10_500_000, unitPriceMicros: 30_000_000 },
      ],
    };
    const evaluation = evaluateQuote(BATTERY_DEAL, quote);
    expect(evaluation).toMatchObject({
      orderQuantityMilli: 10_500_000,
      leftoverQuantityMilli: 500_000,
      goodsCnyMinor: 31_500_000,
      // 300,000 paid for the exported part, 265,486.73 before VAT, 6% back.
      refundCnyMinor: 1_592_920,
    });
    expect(codes(BATTERY_DEAL, quote)).toContain('LEFTOVER_STOCK');
  });

  it('charges the deal for stock forced on it by a minimum order', () => {
    const quote = { ...FAST_QUOTE, minimumOrderMilli: 12_000_000 };
    const evaluation = evaluateQuote(BATTERY_DEAL, quote);
    expect(evaluation.goodsCnyMinor).toBe(40_680_000);
    expect(evaluation.profitCnyMinor).toBe(-4_380_000);
  });

  it('blocks offers that expired or miss the last export date', () => {
    expect(
      codes(BATTERY_DEAL, {
        ...FAST_QUOTE,
        validUntil: '2026-11-30',
        leadTimeDays: 60,
      }),
    ).toEqual(expect.arrayContaining(['QUOTE_EXPIRED', 'SHIPS_TOO_LATE']));
  });

  it('charges interest while the supplier is paid before the customer pays', () => {
    const deal = {
      ...BATTERY_DEAL,
      costs: [],
      incoterm: 'EXW' as const,
      refundRates: [{ fromDate: '2026-01-01', basisPoints: 0 }],
      customerPayments: [{ basisPoints: 10_000, daysFromExport: 60 }],
      financeBasisPointsPerYear: 500,
    };
    const evaluation = evaluateQuote(deal, FAST_QUOTE);
    // 101,700 for 20 days, then 339,000 for the 67 days until 26 February, at 5% a year.
    expect(evaluation.financeCnyMinor).toBe(339_000);
    expect(evaluation.peakCashCnyMinor).toBe(33_900_000);
  });
});

const seededNumbers = (seed: number) => {
  let state = seed;
  return (minimum: number, maximum: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return minimum + (state % (maximum - minimum + 1));
  };
};

const randomCase = (seed: number) => {
  const pick = seededNumbers(seed);
  const deal: DealTerms = {
    ...BATTERY_DEAL,
    quantityMilli: pick(100, 50_000) * 1000,
    sellUnitPriceMicros: pick(500_000, 9_000_000),
    incoterm: 'CIF',
    cnyMicrosPerUnit: { USD: pick(6_000_000, 8_000_000), EUR: 8_000_000 },
    targetMarginBasisPoints: pick(0, 4000),
    costs: [
      ...BATTERY_DEAL.costs,
      {
        kind: 'main-freight',
        amountMinor: pick(0, 90_000),
        currency: 'USD',
      },
      { kind: 'insurance', amountMinor: pick(0, 9000), currency: 'USD' },
    ],
  };
  const quote: SupplierQuoteTerms = {
    ...FAST_QUOTE,
    minimumOrderMilli: pick(1, 40_000) * 1000,
    priceBreaks: [
      {
        minimumQuantityMilli: 1000,
        unitPriceMicros: pick(5_000_000, 40_000_000),
      },
    ],
  };
  return { deal, quote, evaluation: evaluateQuote(deal, quote) };
};

const RANDOM_CASES = Array.from({ length: 500 }, (_, index) =>
  randomCase(index * 7919 + 1),
);

describe('rules that hold for any deal', () => {
  it('shows an exchange cost under the bank rate only for a profitable deal', () => {
    const measured = RANDOM_CASES.filter(
      ({ evaluation }) => evaluation.exchangeCostMicros !== null,
    );
    expect(measured.length).toBeGreaterThan(400);
    for (const { deal, evaluation } of measured) {
      if (Math.abs(evaluation.profitCnyMinor) < 100) continue;
      expect(
        (evaluation.exchangeCostMicros ?? 0) < deal.cnyMicrosPerUnit.USD,
      ).toBe(evaluation.profitCnyMinor > 0);
    }
  });

  it('earns the target margin at the suggested minimum price', () => {
    for (const { deal, quote, evaluation } of RANDOM_CASES) {
      const repriced = evaluateQuote(
        { ...deal, sellUnitPriceMicros: evaluation.minimumSellUnitPriceMicros },
        quote,
      );
      expect(
        Math.abs(repriced.marginBasisPoints - deal.targetMarginBasisPoints),
      ).toBeLessThanOrEqual(1);
    }
  });

  it('makes almost nothing at the break-even exchange rate', () => {
    for (const { deal, quote, evaluation } of RANDOM_CASES) {
      if (evaluation.breakEvenRateMicros === null) continue;
      const atBreakEven = evaluateQuote(
        {
          ...deal,
          cnyMicrosPerUnit: {
            ...deal.cnyMicrosPerUnit,
            USD: evaluation.breakEvenRateMicros,
          },
        },
        quote,
      );
      expect(
        Math.abs(atBreakEven.profitCnyMinor) /
          Math.max(1, atBreakEven.revenueCnyMinor),
      ).toBeLessThan(0.0001);
    }
  });

  it('splits a shared cost without losing a cent', () => {
    expect(allocateMinor(10_000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
    const pick = seededNumbers(42);
    for (let round = 0; round < 500; round += 1) {
      const amount = pick(1, 5_000_000);
      const weights = Array.from({ length: pick(2, 20) }, () =>
        pick(1, 900_000),
      );
      expect(
        allocateMinor(amount, weights).reduce((sum, part) => sum + part, 0),
      ).toBe(amount);
    }
  });
});
