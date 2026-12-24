import { convexTest } from 'convex-test';

import { api } from '../convex/_generated/api';
import type { DealTerms, SupplierQuoteTerms } from '../convex/dealCostContract';
import schema from '../convex/schema';
import { signedInAs } from './sessionFixtures';

const modules = import.meta.glob('../convex/**/*.ts');

export const BATTERY_DEAL: DealTerms = {
  title: 'Sample battery order',
  quantityMilli: 10_000_000,
  sellCurrency: 'USD',
  sellUnitPriceMicros: 5_000_000,
  incoterm: 'FOB',
  orderDate: '2026-12-01',
  plannedExportDate: '2026-12-28',
  latestExportDate: '2027-01-15',
  daysFromReadyToExport: 3,
  customerPayments: [{ basisPoints: 10_000, daysFromExport: 0 }],
  cnyMicrosPerUnit: { USD: 7_000_000, EUR: 8_000_000 },
  refundRates: [
    { fromDate: '2026-04-01', basisPoints: 600 },
    { fromDate: '2027-01-01', basisPoints: 0 },
  ],
  refundDaysAfterExport: 0,
  financeBasisPointsPerYear: 0,
  targetMarginBasisPoints: 1000,
  grossWeightGrams: 2_000_000,
  volumeCubicCentimetres: 9_000_000,
  costs: [
    { kind: 'inland-freight', amountMinor: 300_000, currency: 'CNY' },
    { kind: 'export-clearance', amountMinor: 50_000, currency: 'CNY' },
    { kind: 'origin-terminal', amountMinor: 150_000, currency: 'CNY' },
  ],
};

export const FAST_QUOTE: SupplierQuoteTerms = {
  currency: 'CNY',
  priceBreaks: [{ minimumQuantityMilli: 1000, unitPriceMicros: 33_900_000 }],
  minimumOrderMilli: 1000,
  priceIncludesVat: true,
  vatBasisPoints: 1300,
  invoice: 'vat-special',
  leadTimeDays: 20,
  validUntil: '2027-01-31',
  depositBasisPoints: 3000,
  coveredCosts: [],
  costs: [],
};

// 3.3% cheaper per piece, but ready only on 31 December.
export const SLOW_QUOTE: SupplierQuoteTerms = {
  ...FAST_QUOTE,
  priceBreaks: [{ minimumQuantityMilli: 1000, unitPriceMicros: 32_770_000 }],
  leadTimeDays: 30,
};

export const buyingFixture = async () => {
  const test = convexTest(schema, modules);
  const { session: buyer } = await signedInAs(test, 'Buyer');
  const workspaceId = await buyer.mutation(api.workspaces.create, {
    name: 'Trading demo',
  });
  const costingId = await buyer.mutation(api.dealCostings.create, {
    workspaceId,
    terms: BATTERY_DEAL,
  });
  const addQuote = async (name: string, terms: SupplierQuoteTerms) => {
    const supplierId = await buyer.mutation(api.suppliers.create, {
      workspaceId,
      name,
    });
    const quoteId = await buyer.mutation(api.dealCostings.recordQuote, {
      workspaceId,
      costingId,
      supplierId,
      reference: `${name} quote`,
      terms,
    });
    return { supplierId, quoteId };
  };
  return { test, buyer, workspaceId, costingId, addQuote };
};
