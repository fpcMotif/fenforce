import { type CashEvent, financeDeal, shareOf } from './dealCostCash';
import type {
  DealTerms,
  QuoteEvaluation,
  QuoteIssue,
  SupplierQuoteTerms,
} from './dealCostContract';
import {
  cheapestPurchase,
  type GoodsPurchase,
  refundRateOn,
} from './dealCostGoods';
import {
  addDays,
  allocateMinor,
  BASIS_POINTS,
  cnyRateMicros,
  divideRoundingUp,
  lineTotalMinor,
  multiplyDivide,
  toCnyMinor,
} from './dealCostMoney';
import { costIssues, costsForQuote, isPastExportPort } from './dealCostTerms';

type CnyCost = QuoteEvaluation['costs'][number] & { sellCurrency: boolean };

const sum = (amounts: readonly number[]) =>
  amounts.reduce((total, amount) => total + amount, 0);

const issue = (
  code: QuoteIssue['code'],
  severity: QuoteIssue['severity'],
  details: Partial<QuoteIssue> = {},
): QuoteIssue => ({
  code,
  severity,
  costKind: null,
  date: null,
  amountCnyMinor: null,
  ...details,
});

const cashEvents = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
  purchase: GoodsPurchase,
  revenueCnyMinor: number,
  costsCnyMinor: number,
  exportDate: string,
): CashEvent[] => {
  const deposit = shareOf(purchase.goodsCnyMinor, quote.depositBasisPoints);
  const receipts = allocateMinor(
    revenueCnyMinor,
    deal.customerPayments.map((payment) => payment.basisPoints),
  );
  return [
    { date: deal.orderDate, amountCnyMinor: -deposit },
    {
      date: addDays(deal.orderDate, quote.leadTimeDays),
      amountCnyMinor: deposit - purchase.goodsCnyMinor,
    },
    { date: exportDate, amountCnyMinor: -costsCnyMinor },
    {
      date: addDays(exportDate, deal.refundDaysAfterExport),
      amountCnyMinor: purchase.refundCnyMinor,
    },
    ...deal.customerPayments.map((payment, index) => ({
      date: addDays(exportDate, payment.daysFromExport),
      amountCnyMinor: receipts[index],
    })),
  ];
};

const supplierIssues = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
  exportDate: string,
  refundBasisPoints: number | null,
): QuoteIssue[] => {
  const issues: QuoteIssue[] = [];
  if (quote.validUntil < deal.orderDate)
    issues.push(issue('QUOTE_EXPIRED', 'blocker', { date: quote.validUntil }));
  if (exportDate > deal.latestExportDate)
    issues.push(issue('SHIPS_TOO_LATE', 'blocker', { date: exportDate }));
  if (quote.invoice !== 'vat-special')
    return [...issues, issue('NO_VAT_REFUND', 'warning')];
  if (refundBasisPoints === null)
    issues.push(issue('REFUND_RATE_MISSING', 'blocker', { date: exportDate }));
  if (quote.currency !== 'CNY')
    issues.push(issue('VAT_INVOICE_CURRENCY', 'blocker'));
  return issues;
};

const refundDropIssue = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
  purchase: GoodsPurchase,
  exportDate: string,
  refundBasisPoints: number,
): QuoteIssue[] => {
  const next = deal.refundRates
    .filter((rate) => rate.fromDate > exportDate)
    .sort((first, second) => first.fromDate.localeCompare(second.fromDate))
    .at(0);
  const currentRate = Math.min(refundBasisPoints, quote.vatBasisPoints);
  if (
    next === undefined ||
    purchase.refundCnyMinor === 0 ||
    next.basisPoints >= currentRate
  )
    return [];
  return [
    issue('REFUND_RATE_DROPS', 'warning', {
      date: next.fromDate,
      amountCnyMinor: multiplyDivide(
        [purchase.refundCnyMinor, currentRate - next.basisPoints],
        [currentRate],
      ),
    }),
  ];
};

const leftoverIssue = (
  deal: DealTerms,
  purchase: GoodsPurchase,
): QuoteIssue[] => {
  const leftover = purchase.orderQuantityMilli - deal.quantityMilli;
  if (leftover === 0) return [];
  return [
    issue('LEFTOVER_STOCK', 'warning', {
      amountCnyMinor: multiplyDivide(
        [purchase.goodsCnyMinor, leftover],
        [purchase.orderQuantityMilli],
      ),
    }),
  ];
};

// The classic export check: CNY spent to earn one unit of foreign currency at the export port.
const exchangeMeasures = (
  deal: DealTerms,
  costs: readonly CnyCost[],
  revenueCnyMinor: number,
  profitCnyMinor: number,
  purchaseInSellCurrencyCnyMinor: number,
) => {
  if (deal.sellCurrency === 'CNY')
    return { exchangeCostMicros: null, breakEvenRateMicros: null };
  const rate = cnyRateMicros(deal.cnyMicrosPerUnit, deal.sellCurrency);
  const netAtPort =
    revenueCnyMinor -
    sum(
      costs
        .filter((cost) => isPastExportPort(cost.kind))
        .map((cost) => cost.amountCnyMinor),
    );
  const exposed =
    revenueCnyMinor -
    purchaseInSellCurrencyCnyMinor -
    sum(
      costs
        .filter((cost) => cost.sellCurrency)
        .map((cost) => cost.amountCnyMinor),
    );
  return {
    exchangeCostMicros:
      netAtPort > 0
        ? multiplyDivide([rate, netAtPort - profitCnyMinor], [netAtPort])
        : null,
    breakEvenRateMicros:
      exposed > 0
        ? multiplyDivide([rate, exposed - profitCnyMinor], [exposed])
        : null,
  };
};

// Costs are held fixed, so the price is slightly low when insurance or commission follow the sale value.
const minimumSellPrice = (deal: DealTerms, landedCnyMinor: number) =>
  Math.max(
    0,
    divideRoundingUp(
      [landedCnyMinor, BASIS_POINTS, 10_000, 1000, 1_000_000],
      [
        BASIS_POINTS - deal.targetMarginBasisPoints,
        cnyRateMicros(deal.cnyMicrosPerUnit, deal.sellCurrency),
        deal.quantityMilli,
      ],
    ),
  );

export const evaluateQuote = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
): QuoteEvaluation => {
  const earliestExport = addDays(
    deal.orderDate,
    quote.leadTimeDays + deal.daysFromReadyToExport,
  );
  const exportDate =
    earliestExport > deal.plannedExportDate
      ? earliestExport
      : deal.plannedExportDate;
  const scheduledRate = refundRateOn(deal.refundRates, exportDate);
  const refundBasisPoints = scheduledRate ?? 0;
  const purchase = cheapestPurchase(deal, quote, refundBasisPoints);
  const revenueCnyMinor = toCnyMinor(
    lineTotalMinor(deal.quantityMilli, deal.sellUnitPriceMicros),
    deal.sellCurrency,
    deal.cnyMicrosPerUnit,
  );
  const tradeCosts = costsForQuote(deal, quote);
  const costs: CnyCost[] = tradeCosts.map((cost) => ({
    kind: cost.kind,
    amountCnyMinor: toCnyMinor(
      cost.amountMinor,
      cost.currency,
      deal.cnyMicrosPerUnit,
    ),
    sellCurrency: cost.currency === deal.sellCurrency,
  }));
  const costsCnyMinor = sum(costs.map((cost) => cost.amountCnyMinor));
  const { financeCnyMinor, peakCashCnyMinor } = financeDeal(
    cashEvents(
      deal,
      quote,
      purchase,
      revenueCnyMinor,
      costsCnyMinor,
      exportDate,
    ),
    deal.financeBasisPointsPerYear,
  );
  const landedCnyMinor =
    purchase.goodsCnyMinor -
    purchase.refundCnyMinor +
    costsCnyMinor +
    financeCnyMinor;
  const profitCnyMinor = revenueCnyMinor - landedCnyMinor;
  const issues = [
    ...costIssues(deal.incoterm, quote.coveredCosts, tradeCosts),
    ...supplierIssues(deal, quote, exportDate, scheduledRate),
    ...leftoverIssue(deal, purchase),
    ...refundDropIssue(deal, quote, purchase, exportDate, refundBasisPoints),
    ...(profitCnyMinor < 0 ? [issue('LOSS_MAKING', 'warning')] : []),
  ];

  return {
    complete: issues.every((found) => found.severity !== 'blocker'),
    issues,
    exportDate,
    orderQuantityMilli: purchase.orderQuantityMilli,
    leftoverQuantityMilli: purchase.orderQuantityMilli - deal.quantityMilli,
    unitPriceMicros: purchase.unitPriceMicros,
    revenueCnyMinor,
    goodsCnyMinor: purchase.goodsCnyMinor,
    refundCnyMinor: purchase.refundCnyMinor,
    refundBasisPoints,
    costs: costs.map(({ kind, amountCnyMinor }) => ({ kind, amountCnyMinor })),
    financeCnyMinor,
    peakCashCnyMinor,
    landedCnyMinor,
    landedUnitCnyMicros: multiplyDivide(
      [landedCnyMinor, 10_000, 1000],
      [deal.quantityMilli],
    ),
    profitCnyMinor,
    marginBasisPoints: multiplyDivide(
      [profitCnyMinor, BASIS_POINTS],
      [revenueCnyMinor],
    ),
    ...exchangeMeasures(
      deal,
      costs,
      revenueCnyMinor,
      profitCnyMinor,
      quote.currency === deal.sellCurrency ? purchase.goodsCnyMinor : 0,
    ),
    minimumSellUnitPriceMicros: minimumSellPrice(deal, landedCnyMinor),
  };
};

// Usable offers come first, best profit first; blocked offers follow so nobody loses sight of them.
export const rankEvaluations = <TOffer extends { evaluation: QuoteEvaluation }>(
  offers: readonly TOffer[],
) =>
  [...offers].sort((first, second) =>
    first.evaluation.complete === second.evaluation.complete
      ? second.evaluation.profitCnyMinor - first.evaluation.profitCnyMinor
      : first.evaluation.complete
        ? -1
        : 1,
  );
