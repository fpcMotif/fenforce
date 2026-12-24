import { describe, expect, it } from 'vitest';

import { quoteTerms, QUOTE_NOW } from '../testing/quoteFixtures';
import type { QuoteTerms } from './quoteContract';
import { formatDecimal, parseDecimal } from './quoteDecimal';
import { INCOTERMS } from './quoteIncoterms';
import { compareIncoterms, priceQuote } from './quotePricing';

const codes = (terms: QuoteTerms) =>
  priceQuote(terms, QUOTE_NOW).issues.map((issue) => issue.code);
const blockingCodes = (terms: QuoteTerms) =>
  priceQuote(terms, QUOTE_NOW)
    .issues.filter((issue) => issue.blocking)
    .map((issue) => issue.code);
const cents = (text: string) => Number(text) * 100;

describe('decimal strings', () => {
  it.each(['1', '0.0375', '999999999999.9999999999'])('keeps %s', (text) => {
    expect(formatDecimal(parseDecimal(text) ?? 0n)).toBe(text);
  });

  it.each(['', '-1', '1e3', '1,000', '.5', '1.', ' 1', 'NaN'])(
    'refuses %j',
    (text) => {
      expect(parseDecimal(text)).toBeNull();
    },
  );
});

describe('quote pricing', () => {
  it('prices an FCA quote from a CNY list with a locked, buffered rate', () => {
    // 5000 × 14.40 = 72000 CNY; plus 800 + 700 CNY; × 0.14 × 1.02 = 10495.80.
    const { pricing } = priceQuote(quoteTerms(), QUOTE_NOW);

    expect(pricing).toMatchObject({
      lines: [{ sku: 'LAMP-01', unitPrice: '2.0992', amount: '10496.00' }],
      total: '10496.00',
      internal: { goods: '10281.60', charges: '214.20', insurance: '0.00' },
    });
  });

  it('insures 110% of the final price, not of the price before insurance', () => {
    const terms = quoteTerms({
      incoterm: 'CIP',
      namedPlace: 'Hamburg',
      currency: 'CNY',
      exchangeRates: [],
      insuranceRatePercent: '1',
      charges: (
        [
          'originInland',
          'exportClearance',
          'originHandling',
          'mainFreight',
        ] as const
      ).map((kind) => ({
        kind,
        amount: '2000',
        currency: 'CNY' as const,
        validUntil: null,
      })),
    });
    const { pricing } = priceQuote(terms, QUOTE_NOW);

    // 80000 / (1 − 1.1 × 1%) = 80889.79; 1.1 × 1% of that = 889.79.
    expect(pricing?.internal.insurance).toBe('889.79');
    expect(cents(pricing?.total ?? '0')).toBeGreaterThanOrEqual(8_088_979);
  });

  it('uses each currency’s own number of decimals', () => {
    const inCurrency = (currency: 'JPY' | 'KWD', rate: string) =>
      priceQuote(
        quoteTerms({
          currency,
          exchangeRates: [
            {
              currency: 'CNY',
              rate,
              source: 'Bank sheet',
              asOf: '2026-12-24T09:00:00+08:00',
            },
          ],
        }),
        QUOTE_NOW,
      ).pricing?.total;

    expect(inCurrency('JPY', '21.5')).toMatch(/^\d+$/);
    expect(inCurrency('KWD', '0.043')).toMatch(/^\d+\.\d{3}$/);
  });

  it('credits a paid sample fee only once the order is large enough', () => {
    const credit = {
      reference: 'S-1',
      amount: '50.00',
      currency: 'USD' as const,
      minimumOrderAmount: '10000',
    };

    expect(priceQuote(quoteTerms(), QUOTE_NOW, [credit]).pricing?.total).toBe(
      '10446.00',
    );
    const small = priceQuote(quoteTerms(), QUOTE_NOW, [
      { ...credit, minimumOrderAmount: '20000' },
    ]);
    expect(small.pricing?.total).toBe('10496.00');
    expect(small.issues.map((issue) => issue.code)).toContain(
      'SAMPLE_CREDIT_NOT_APPLIED',
    );
  });
});

describe('quote checks', () => {
  it('passes the reference quote without a single blocking issue', () => {
    expect(blockingCodes(quoteTerms())).toEqual([]);
  });

  it('suggests an orderable quantity below the minimum and between packs', () => {
    const withQuantity = (quantity: string) => {
      const terms = quoteTerms();
      return priceQuote(
        { ...terms, lines: [{ ...terms.lines[0], quantity }] },
        QUOTE_NOW,
      ).issues.find((issue) => issue.path === 'lines.0.quantity');
    };

    expect(withQuantity('300')).toMatchObject({
      code: 'BELOW_MINIMUM_QUANTITY',
      suggestion: '1000',
    });
    expect(withQuantity('1230')).toMatchObject({
      code: 'NOT_AN_ORDER_MULTIPLE',
      suggestion: '1250',
    });
    // 4600 × 16 = 73600, but 5000 × 14.40 = 72000.
    expect(withQuantity('4600')).toMatchObject({
      code: 'LARGER_ORDER_COSTS_NO_MORE',
      suggestion: '5000',
      blocking: false,
    });
  });

  it('rejects FOB by air and only advises against FOB for containers', () => {
    const charges = (
      ['originInland', 'exportClearance', 'originHandling'] as const
    ).map((kind) => ({
      kind,
      amount: '1',
      currency: 'USD' as const,
      validUntil: null,
    }));
    const terms = quoteTerms({ incoterm: 'FOB', charges });

    expect(blockingCodes({ ...terms, transportMode: 'air' })).toEqual([
      'WATER_ONLY_INCOTERM',
    ]);
    expect(blockingCodes(terms)).toEqual([]);
    expect(codes(terms)).toContain('CONTAINER_INCOTERM');
  });

  it('refuses a price that forgets a seller cost or includes a buyer cost', () => {
    expect(blockingCodes(quoteTerms({ incoterm: 'EXW' }))).toEqual([
      'BUYER_PAYS_CHARGE',
      'BUYER_PAYS_CHARGE',
    ]);
    expect(
      priceQuote(
        quoteTerms({ incoterm: 'CPT', namedPlace: 'Hamburg' }),
        QUOTE_NOW,
      ).issues.map((issue) => issue.suggestion),
    ).toEqual(expect.arrayContaining(['originHandling', 'mainFreight']));
  });

  it('requires insurance for CIP and refuses it for FCA', () => {
    expect(codes(quoteTerms({ incoterm: 'CIP' }))).toContain(
      'MISSING_INSURANCE_RATE',
    );
    expect(codes(quoteTerms({ insuranceRatePercent: '0.3' }))).toContain(
      'INSURANCE_NOT_INCLUDED',
    );
  });

  it('blocks a firm quote that outlives its freight price', () => {
    const terms = quoteTerms();
    const charges = terms.charges.map((charge) => ({
      ...charge,
      validUntil: '2026-12-31T18:00:00+08:00',
    }));

    expect(blockingCodes({ ...terms, charges })).toContain(
      'CHARGE_EXPIRES_FIRST',
    );
    expect(
      blockingCodes({ ...terms, charges, commitment: 'subjectToConfirmation' }),
    ).toEqual([]);
  });

  it.each([
    ['2027-01-31', 'INVALID_VALIDITY'],
    ['2027-02-30T18:00:00+08:00', 'INVALID_VALIDITY'],
    ['2026-12-01T18:00:00+08:00', 'VALIDITY_PASSED'],
  ])('refuses validity %s', (validUntil, code) => {
    expect(codes(quoteTerms({ validUntil }))).toContain(code);
  });

  it('refuses missing, repeated and future exchange rates', () => {
    const [rate] = quoteTerms().exchangeRates;

    expect(codes(quoteTerms({ exchangeRates: [] }))).toContain(
      'MISSING_EXCHANGE_RATE',
    );
    expect(codes(quoteTerms({ exchangeRates: [rate, rate] }))).toContain(
      'AMBIGUOUS_EXCHANGE_RATE',
    );
    expect(
      codes(
        quoteTerms({
          exchangeRates: [{ ...rate, asOf: '2027-01-01T00:00:00Z' }],
        }),
      ),
    ).toContain('INVALID_RATE_TIME');
  });
});

describe('Incoterm comparison', () => {
  it('prices all eleven terms from one cost sheet', () => {
    const terms = quoteTerms({
      transportMode: 'seaContainer',
      insuranceRatePercent: '0.3',
      charges: (
        [
          'originInland',
          'exportClearance',
          'originHandling',
          'mainFreight',
          'destinationHandling',
          'destinationInland',
          'destinationUnloading',
          'importClearance',
          'importDuty',
        ] as const
      ).map((kind) => ({
        kind,
        amount: '100',
        currency: 'USD' as const,
        validUntil: null,
      })),
    });
    const results = compareIncoterms(
      terms,
      INCOTERMS.map((incoterm) => ({ incoterm, namedPlace: 'Named place' })),
      QUOTE_NOW,
    );
    const total = (incoterm: string) =>
      cents(
        results.find((result) => result.incoterm === incoterm)?.pricing
          ?.total ?? 'NaN',
      );

    expect(results.every((result) => result.pricing !== null)).toBe(true);
    expect(total('EXW')).toBeLessThan(total('FCA'));
    expect(total('FCA')).toBeLessThan(total('FOB'));
    expect(total('FOB')).toBeLessThan(total('CFR'));
    expect(total('CFR')).toBeLessThan(total('CIF'));
    expect(total('CPT')).toBe(total('CFR'));
    expect(total('CIP')).toBeLessThan(total('DAP'));
    expect(total('DAP')).toBeLessThan(total('DPU'));
    expect(total('DPU')).toBeLessThan(total('DDP'));
  });
});

describe('random quotes', () => {
  // A fixed seed keeps any failure reproducible.
  const createRandom = (seed: number) => {
    let state = seed;
    return (maximum: number) => {
      state = (state * 48_271) % 2_147_483_647;
      return state % maximum;
    };
  };

  it('never prices below cost and always adds up', () => {
    const random = createRandom(20);

    for (let round = 0; round < 5_000; round += 1) {
      const base = quoteTerms();
      const lines = Array.from({ length: 1 + random(4) }, (_, index) => ({
        ...base.lines[0],
        sku: `SKU-${index}`,
        quantity: String(1 + random(100_000)),
        orderMultiple: '1',
        priceTiers: [
          {
            minimumQuantity: '1',
            unitPrice: `${random(900)}.${1 + random(9)}`,
          },
        ],
      }));
      const { pricing } = priceQuote(
        {
          ...base,
          lines,
          exchangeBufferBasisPoints: random(500),
        },
        QUOTE_NOW,
      );
      if (pricing === null) throw new Error('Expected a priced quote');
      const amounts = pricing.lines.map((line) => cents(line.amount));
      const cost =
        cents(pricing.internal.goods) + cents(pricing.internal.charges);

      expect(Math.round(cents(pricing.total))).toBe(
        Math.round(amounts.reduce((total, amount) => total + amount, 0)),
      );
      // Each printed amount may round down by at most half a cent.
      expect(cents(pricing.total)).toBeGreaterThanOrEqual(
        cost - lines.length - 1,
      );
    }
  });
});
