import type { QuotePricing, QuoteTerms } from '../convex/quoteContract';
import type { BuyerOrder } from '../convex/quoteReply';

export const QUOTE_NOW = Date.parse('2026-12-24T12:00:00+08:00');

export const quoteTerms = (changes: Partial<QuoteTerms> = {}): QuoteTerms => ({
  currency: 'USD',
  incoterm: 'FCA',
  namedPlace: 'Ningbo warehouse',
  transportMode: 'seaContainer',
  paymentTerms: '30% deposit, 70% before shipment',
  leadTimeDays: 35,
  validUntil: '2027-01-23T18:00:00+08:00',
  commitment: 'firm',
  lines: [
    {
      sku: 'LAMP-01',
      description: 'Desk lamp',
      unit: 'pcs',
      quantity: '5000',
      orderMultiple: '50',
      priceCurrency: 'CNY',
      priceTiers: [
        { minimumQuantity: '1000', unitPrice: '16' },
        { minimumQuantity: '5000', unitPrice: '14.40' },
      ],
      packaging: '50 pcs per carton',
    },
  ],
  charges: [
    {
      kind: 'originInland',
      amount: '800',
      currency: 'CNY',
      validUntil: null,
    },
    {
      kind: 'exportClearance',
      amount: '700',
      currency: 'CNY',
      validUntil: null,
    },
  ],
  exchangeRates: [
    {
      currency: 'CNY',
      rate: '0.14',
      source: 'Bank sheet',
      asOf: '2026-12-24T09:00:00+08:00',
    },
  ],
  exchangeBufferBasisPoints: 200,
  insuranceRatePercent: null,
  ...changes,
});

export const orderFor = (
  terms: QuoteTerms,
  pricing: QuotePricing,
): BuyerOrder => ({
  currency: terms.currency,
  incoterm: terms.incoterm,
  namedPlace: terms.namedPlace,
  paymentTerms: terms.paymentTerms,
  leadTimeDays: terms.leadTimeDays,
  total: pricing.total,
  lines: terms.lines.map((line, index) => ({
    sku: line.sku,
    quantity: line.quantity,
    unitPrice: pricing.lines[index].unitPrice,
  })),
});
