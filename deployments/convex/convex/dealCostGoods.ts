import { ConvexError } from 'convex/values';

import {
  BASIS_POINTS,
  lineTotalMinor,
  multiplyDivide,
  toCnyMinor,
} from './dealCostMoney';
import type { DealTerms, SupplierQuoteTerms } from './dealCostContract';

export type GoodsPurchase = {
  orderQuantityMilli: number;
  unitPriceMicros: number;
  goodsCnyMinor: number;
  refundCnyMinor: number;
};

export const refundRateOn = (
  refundRates: DealTerms['refundRates'],
  date: string,
) =>
  refundRates
    .filter((rate) => rate.fromDate <= date)
    .sort((first, second) => second.fromDate.localeCompare(first.fromDate))
    .at(0)?.basisPoints ?? null;

const unitPriceAt = (quote: SupplierQuoteTerms, quantityMilli: number) =>
  quote.priceBreaks
    .filter((priceBreak) => priceBreak.minimumQuantityMilli <= quantityMilli)
    .sort(
      (first, second) =>
        second.minimumQuantityMilli - first.minimumQuantityMilli,
    )
    .at(0)?.unitPriceMicros;

const refundOnPurchase = (
  quote: SupplierQuoteTerms,
  exportedPaidCnyMinor: number,
  refundBasisPoints: number,
) => {
  if (quote.invoice !== 'vat-special' || quote.currency !== 'CNY') return 0;
  // A supplier invoicing at a reduced VAT rate cannot create a refund above the VAT it charged.
  const rate = Math.min(refundBasisPoints, quote.vatBasisPoints);
  return multiplyDivide(
    [exportedPaidCnyMinor, rate],
    [BASIS_POINTS + quote.vatBasisPoints],
  );
};

const purchaseAt = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
  refundBasisPoints: number,
  orderQuantityMilli: number,
): GoodsPurchase => {
  const unitPriceMicros = unitPriceAt(quote, orderQuantityMilli);
  if (unitPriceMicros === undefined) throw new ConvexError('PRICE_MISSING');
  const paidFor = (quantityMilli: number) => {
    const quoted = lineTotalMinor(quantityMilli, unitPriceMicros);
    const paid =
      quote.priceIncludesVat || quote.invoice === 'none'
        ? quoted
        : multiplyDivide(
            [quoted, BASIS_POINTS + quote.vatBasisPoints],
            [BASIS_POINTS],
          );
    return toCnyMinor(paid, quote.currency, deal.cnyMicrosPerUnit);
  };
  return {
    orderQuantityMilli,
    unitPriceMicros,
    goodsCnyMinor: paidFor(orderQuantityMilli),
    // Only exported goods earn a refund, so leftover stock is left out.
    refundCnyMinor: refundOnPurchase(
      quote,
      paidFor(deal.quantityMilli),
      refundBasisPoints,
    ),
  };
};

// Ordering up to the next price break can cost less than ordering the exact quantity.
export const cheapestPurchase = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
  refundBasisPoints: number,
): GoodsPurchase => {
  const breakQuantities = quote.priceBreaks.map(
    (priceBreak) => priceBreak.minimumQuantityMilli,
  );
  const smallestOrder = Math.max(
    deal.quantityMilli,
    quote.minimumOrderMilli,
    Math.min(...breakQuantities),
  );
  const netCost = (purchase: GoodsPurchase) =>
    purchase.goodsCnyMinor - purchase.refundCnyMinor;
  return breakQuantities
    .filter((quantity) => quantity > smallestOrder)
    .sort((first, second) => first - second)
    .map((quantity) => purchaseAt(deal, quote, refundBasisPoints, quantity))
    .reduce(
      (best, purchase) => (netCost(purchase) < netCost(best) ? purchase : best),
      purchaseAt(deal, quote, refundBasisPoints, smallestOrder),
    );
};
