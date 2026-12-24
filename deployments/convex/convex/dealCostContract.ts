import { v, type Infer } from 'convex/values';

export const COST_KINDS = [
  'inland-freight',
  'export-clearance',
  'origin-terminal',
  'main-freight',
  'insurance',
  'destination-charges',
  'import-duty',
  'inspection',
  'tooling',
  'commission',
  'bank',
  'other',
] as const;
export const costKindValidator = v.union(
  ...COST_KINDS.map((kind) => v.literal(kind)),
);
export const tradeCurrencyValidator = v.union(
  v.literal('CNY'),
  v.literal('USD'),
  v.literal('EUR'),
);
export const incotermValidator = v.union(
  v.literal('EXW'),
  v.literal('FCA'),
  v.literal('FAS'),
  v.literal('FOB'),
  v.literal('CFR'),
  v.literal('CIF'),
  v.literal('CPT'),
  v.literal('CIP'),
  v.literal('DAP'),
  v.literal('DPU'),
  v.literal('DDP'),
);
export const tradeCostValidator = v.object({
  kind: costKindValidator,
  amountMinor: v.number(),
  currency: tradeCurrencyValidator,
});
// Prices are millionths of a currency unit because small parts cost fractions of a cent.
export const dealTermsValidator = v.object({
  title: v.string(),
  quantityMilli: v.number(),
  sellCurrency: tradeCurrencyValidator,
  sellUnitPriceMicros: v.number(),
  incoterm: incotermValidator,
  orderDate: v.string(),
  plannedExportDate: v.string(),
  latestExportDate: v.string(),
  daysFromReadyToExport: v.number(),
  customerPayments: v.array(
    v.object({ basisPoints: v.number(), daysFromExport: v.number() }),
  ),
  cnyMicrosPerUnit: v.object({ USD: v.number(), EUR: v.number() }),
  refundRates: v.array(
    v.object({ fromDate: v.string(), basisPoints: v.number() }),
  ),
  refundDaysAfterExport: v.number(),
  financeBasisPointsPerYear: v.number(),
  targetMarginBasisPoints: v.number(),
  grossWeightGrams: v.number(),
  volumeCubicCentimetres: v.number(),
  costs: v.array(tradeCostValidator),
});
export const supplierQuoteTermsValidator = v.object({
  currency: tradeCurrencyValidator,
  priceBreaks: v.array(
    v.object({ minimumQuantityMilli: v.number(), unitPriceMicros: v.number() }),
  ),
  minimumOrderMilli: v.number(),
  priceIncludesVat: v.boolean(),
  vatBasisPoints: v.number(),
  invoice: v.union(
    v.literal('vat-special'),
    v.literal('general'),
    v.literal('none'),
  ),
  leadTimeDays: v.number(),
  validUntil: v.string(),
  depositBasisPoints: v.number(),
  coveredCosts: v.array(costKindValidator),
  costs: v.array(tradeCostValidator),
});
export const quoteIssueValidator = v.object({
  code: v.union(
    v.literal('COST_MISSING'),
    v.literal('COST_PAID_BY_BUYER'),
    v.literal('QUOTE_EXPIRED'),
    v.literal('SHIPS_TOO_LATE'),
    v.literal('REFUND_RATE_MISSING'),
    v.literal('VAT_INVOICE_CURRENCY'),
    v.literal('NO_VAT_REFUND'),
    v.literal('LEFTOVER_STOCK'),
    v.literal('REFUND_RATE_DROPS'),
    v.literal('LOSS_MAKING'),
  ),
  severity: v.union(v.literal('blocker'), v.literal('warning')),
  costKind: v.union(costKindValidator, v.null()),
  date: v.union(v.string(), v.null()),
  amountCnyMinor: v.union(v.number(), v.null()),
});
export const quoteEvaluationValidator = v.object({
  complete: v.boolean(),
  issues: v.array(quoteIssueValidator),
  exportDate: v.string(),
  orderQuantityMilli: v.number(),
  leftoverQuantityMilli: v.number(),
  unitPriceMicros: v.number(),
  revenueCnyMinor: v.number(),
  goodsCnyMinor: v.number(),
  refundCnyMinor: v.number(),
  refundBasisPoints: v.number(),
  costs: v.array(
    v.object({ kind: costKindValidator, amountCnyMinor: v.number() }),
  ),
  financeCnyMinor: v.number(),
  peakCashCnyMinor: v.number(),
  landedCnyMinor: v.number(),
  landedUnitCnyMicros: v.number(),
  profitCnyMinor: v.number(),
  marginBasisPoints: v.number(),
  exchangeCostMicros: v.union(v.number(), v.null()),
  breakEvenRateMicros: v.union(v.number(), v.null()),
  minimumSellUnitPriceMicros: v.number(),
});

export type CostKind = Infer<typeof costKindValidator>;
export type TradeCurrency = Infer<typeof tradeCurrencyValidator>;
export type Incoterm = Infer<typeof incotermValidator>;
export type TradeCost = Infer<typeof tradeCostValidator>;
export type DealTerms = Infer<typeof dealTermsValidator>;
export type SupplierQuoteTerms = Infer<typeof supplierQuoteTermsValidator>;
export type QuoteIssue = Infer<typeof quoteIssueValidator>;
export type QuoteEvaluation = Infer<typeof quoteEvaluationValidator>;
