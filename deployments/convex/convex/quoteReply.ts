import { v, type Infer } from 'convex/values';

import {
  currencyValidator,
  incotermValidator,
  type QuotePricing,
  type QuoteTerms,
} from './quoteContract';
import { parseDecimal } from './quoteDecimal';
import { normalizeText } from './quoteText';

export const buyerOrderValidator = v.object({
  currency: currencyValidator,
  incoterm: incotermValidator,
  namedPlace: v.string(),
  paymentTerms: v.string(),
  leadTimeDays: v.number(),
  total: v.string(),
  lines: v.array(
    v.object({ sku: v.string(), quantity: v.string(), unitPrice: v.string() }),
  ),
});

export const orderDifferenceValidator = v.object({
  path: v.string(),
  quoted: v.string(),
  ordered: v.string(),
});

export type BuyerOrder = Infer<typeof buyerOrderValidator>;
type OrderDifference = Infer<typeof orderDifferenceValidator>;

const isSameNumber = (first: string, second: string) => {
  const parsed = parseDecimal(first);

  return parsed !== null && parsed === parseDecimal(second);
};

const compareLines = (
  terms: QuoteTerms,
  pricing: QuotePricing,
  order: BuyerOrder,
): OrderDifference[] => {
  const unmatched = [...order.lines];
  const differences = terms.lines.flatMap((line, index) => {
    const position = unmatched.findIndex(
      (ordered) => normalizeText(ordered.sku) === normalizeText(line.sku),
    );

    if (position === -1) {
      return [
        { path: `lines.${line.sku}`, quoted: line.quantity, ordered: '' },
      ];
    }

    const [ordered] = unmatched.splice(position, 1);
    const { unitPrice } = pricing.lines[index];

    return [
      {
        path: `lines.${line.sku}.quantity`,
        quoted: line.quantity,
        ordered: ordered.quantity,
      },
      {
        path: `lines.${line.sku}.unitPrice`,
        quoted: unitPrice,
        ordered: ordered.unitPrice,
      },
    ].filter((entry) => !isSameNumber(entry.quoted, entry.ordered));
  });

  return [
    ...differences,
    ...unmatched.map((ordered) => ({
      path: `lines.${ordered.sku}`,
      quoted: '',
      ordered: ordered.quantity,
    })),
  ];
};

// Price, payment, quantity and delivery are material under CISG article 19(3):
// an order that changes one is a counter-offer, not an acceptance.
export const compareOrder = (
  terms: QuoteTerms,
  pricing: QuotePricing,
  order: BuyerOrder,
): OrderDifference[] => {
  const header = (
    [
      'currency',
      'incoterm',
      'namedPlace',
      'paymentTerms',
      'leadTimeDays',
    ] as const
  )
    .map((field) => ({
      path: field,
      quoted: String(terms[field]),
      ordered: String(order[field]),
    }))
    .filter(
      (entry) => normalizeText(entry.quoted) !== normalizeText(entry.ordered),
    );
  const total = isSameNumber(pricing.total, order.total)
    ? []
    : [{ path: 'total', quoted: pricing.total, ordered: order.total }];

  return [...header, ...compareLines(terms, pricing, order), ...total];
};
