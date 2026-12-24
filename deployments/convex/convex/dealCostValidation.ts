import { ConvexError } from 'convex/values';

import {
  COST_KINDS,
  type DealTerms,
  type SupplierQuoteTerms,
  type TradeCost,
} from './dealCostContract';
import { BASIS_POINTS } from './dealCostMoney';

const CALENDAR_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAXIMUM_LIST_LENGTH = 40;
const MAXIMUM_DAYS = 1000;

const requireValid = (valid: boolean, code: string) => {
  if (!valid) throw new ConvexError(code);
};

const isWholeBetween = (value: number, minimum: number, maximum: number) =>
  Number.isSafeInteger(value) && value >= minimum && value <= maximum;

const requirePositive = (values: readonly number[], code: string) =>
  requireValid(
    values.every((value) => isWholeBetween(value, 1, Number.MAX_SAFE_INTEGER)),
    code,
  );

export const requiredText = (value: string, code: string) => {
  const text = value.trim();
  requireValid(text.length > 0 && text.length <= 200, code);
  return text;
};

export const requireDate = (value: string) => {
  const time = Date.parse(`${value}T00:00:00Z`);
  requireValid(
    CALENDAR_DATE_REGEX.test(value) &&
      !Number.isNaN(time) &&
      new Date(time).toISOString().startsWith(value),
    'INVALID_DATE',
  );
};

const validateCosts = (costs: readonly TradeCost[]) =>
  requireValid(
    costs.length <= MAXIMUM_LIST_LENGTH &&
      costs.every((cost) =>
        isWholeBetween(cost.amountMinor, 0, Number.MAX_SAFE_INTEGER),
      ),
    'INVALID_COST',
  );

export const validateDealTerms = (terms: DealTerms): DealTerms => {
  const title = requiredText(terms.title, 'INVALID_TITLE');
  requirePositive(
    [terms.quantityMilli, terms.grossWeightGrams, terms.volumeCubicCentimetres],
    'INVALID_QUANTITY',
  );
  requirePositive(
    [
      terms.sellUnitPriceMicros,
      terms.cnyMicrosPerUnit.USD,
      terms.cnyMicrosPerUnit.EUR,
    ],
    'INVALID_PRICE_OR_RATE',
  );
  for (const date of [
    terms.orderDate,
    terms.plannedExportDate,
    terms.latestExportDate,
    ...terms.refundRates.map((rate) => rate.fromDate),
  ])
    requireDate(date);
  requireValid(
    terms.orderDate <= terms.plannedExportDate &&
      terms.plannedExportDate <= terms.latestExportDate,
    'INVALID_DATE_ORDER',
  );
  requireValid(
    isWholeBetween(terms.daysFromReadyToExport, 0, MAXIMUM_DAYS) &&
      isWholeBetween(terms.refundDaysAfterExport, 0, MAXIMUM_DAYS),
    'INVALID_DAYS',
  );
  validateRefundRates(terms.refundRates);
  validateCustomerPayments(terms.customerPayments);
  requireValid(
    isWholeBetween(terms.financeBasisPointsPerYear, 0, BASIS_POINTS) &&
      isWholeBetween(terms.targetMarginBasisPoints, 0, BASIS_POINTS - 1),
    'INVALID_PERCENTAGE',
  );
  validateCosts(terms.costs);
  return { ...terms, title };
};

const validateRefundRates = (rates: DealTerms['refundRates']) =>
  requireValid(
    rates.length <= MAXIMUM_LIST_LENGTH &&
      new Set(rates.map((rate) => rate.fromDate)).size === rates.length &&
      rates.every((rate) => isWholeBetween(rate.basisPoints, 0, BASIS_POINTS)),
    'INVALID_REFUND_RATES',
  );

const validateCustomerPayments = (payments: DealTerms['customerPayments']) =>
  requireValid(
    payments.length <= MAXIMUM_LIST_LENGTH &&
      payments.every(
        (payment) =>
          isWholeBetween(payment.basisPoints, 1, BASIS_POINTS) &&
          isWholeBetween(payment.daysFromExport, -MAXIMUM_DAYS, MAXIMUM_DAYS),
      ) &&
      payments.reduce((total, payment) => total + payment.basisPoints, 0) ===
        BASIS_POINTS,
    'INVALID_CUSTOMER_PAYMENTS',
  );

export const validateQuoteTerms = (terms: SupplierQuoteTerms) => {
  const breakQuantities = terms.priceBreaks.map(
    (priceBreak) => priceBreak.minimumQuantityMilli,
  );
  requireValid(
    breakQuantities.length > 0 &&
      breakQuantities.length <= MAXIMUM_LIST_LENGTH &&
      new Set(breakQuantities).size === breakQuantities.length,
    'INVALID_PRICE_BREAKS',
  );
  requirePositive(
    [
      ...breakQuantities,
      ...terms.priceBreaks.map((priceBreak) => priceBreak.unitPriceMicros),
      terms.minimumOrderMilli,
    ],
    'INVALID_PRICE_BREAKS',
  );
  requireDate(terms.validUntil);
  requireValid(
    isWholeBetween(terms.leadTimeDays, 0, MAXIMUM_DAYS),
    'INVALID_DAYS',
  );
  requireValid(
    isWholeBetween(terms.vatBasisPoints, 0, BASIS_POINTS) &&
      isWholeBetween(terms.depositBasisPoints, 0, BASIS_POINTS),
    'INVALID_PERCENTAGE',
  );
  requireValid(
    terms.coveredCosts.length <= COST_KINDS.length &&
      !terms.costs.some((cost) => terms.coveredCosts.includes(cost.kind)),
    'COST_BOTH_COVERED_AND_CHARGED',
  );
  validateCosts(terms.costs);
};
