import { v, type Infer } from 'convex/values';

import {
  CHARGE_KINDS,
  INCOTERMS,
  TRANSPORT_MODES,
  type Incoterm,
} from './quoteIncoterms';

// Codes are listed with their minor-unit digits so an unknown currency is
// refused instead of silently priced with two decimals.
export const CURRENCY_DIGITS = {
  AED: 2,
  AUD: 2,
  BHD: 3,
  BRL: 2,
  CAD: 2,
  CHF: 2,
  CNY: 2,
  EUR: 2,
  GBP: 2,
  HKD: 2,
  IDR: 2,
  INR: 2,
  JPY: 0,
  KRW: 0,
  KWD: 3,
  MXN: 2,
  MYR: 2,
  NZD: 2,
  OMR: 3,
  SAR: 2,
  SGD: 2,
  THB: 2,
  TRY: 2,
  USD: 2,
  VND: 0,
  ZAR: 2,
} as const;

export type QuoteCurrency = keyof typeof CURRENCY_DIGITS;

const CURRENCIES = Object.keys(CURRENCY_DIGITS) as QuoteCurrency[];

export const currencyValidator = v.union(
  ...CURRENCIES.map((currency) => v.literal(currency)),
);
export const incotermValidator = v.union(
  ...INCOTERMS.map((incoterm) => v.literal(incoterm)),
);
export const transportModeValidator = v.union(
  ...TRANSPORT_MODES.map((mode) => v.literal(mode)),
);
export const chargeKindValidator = v.union(
  ...CHARGE_KINDS.map((kind) => v.literal(kind)),
);

// Amounts are decimal strings and moments are ISO 8601 with an explicit
// offset: floats lose cents and bare dates mean different days to each party.
export const quoteLineValidator = v.object({
  sku: v.string(),
  description: v.string(),
  unit: v.string(),
  quantity: v.string(),
  orderMultiple: v.string(),
  priceCurrency: currencyValidator,
  priceTiers: v.array(
    v.object({ minimumQuantity: v.string(), unitPrice: v.string() }),
  ),
  packaging: v.string(),
});

export const quoteChargeValidator = v.object({
  kind: chargeKindValidator,
  amount: v.string(),
  currency: currencyValidator,
  validUntil: v.union(v.string(), v.null()),
});

// `rate` is how many units of the quote currency buy one unit of `currency`.
export const quoteExchangeRateValidator = v.object({
  currency: currencyValidator,
  rate: v.string(),
  source: v.string(),
  asOf: v.string(),
});

export const quoteTermsValidator = v.object({
  currency: currencyValidator,
  incoterm: incotermValidator,
  namedPlace: v.string(),
  transportMode: transportModeValidator,
  paymentTerms: v.string(),
  leadTimeDays: v.number(),
  validUntil: v.string(),
  commitment: v.union(v.literal('firm'), v.literal('subjectToConfirmation')),
  lines: v.array(quoteLineValidator),
  charges: v.array(quoteChargeValidator),
  exchangeRates: v.array(quoteExchangeRateValidator),
  exchangeBufferBasisPoints: v.number(),
  insuranceRatePercent: v.union(v.string(), v.null()),
});

export const sampleCreditValidator = v.object({
  reference: v.string(),
  amount: v.string(),
  currency: currencyValidator,
  minimumOrderAmount: v.string(),
});

export const quoteIssueValidator = v.object({
  code: v.string(),
  path: v.string(),
  message: v.string(),
  blocking: v.boolean(),
  suggestion: v.union(v.string(), v.null()),
});

export const quotePricingValidator = v.object({
  currency: currencyValidator,
  lines: v.array(
    v.object({ sku: v.string(), unitPrice: v.string(), amount: v.string() }),
  ),
  subtotal: v.string(),
  sampleCredits: v.array(
    v.object({ reference: v.string(), amount: v.string() }),
  ),
  total: v.string(),
  internal: v.object({
    goods: v.string(),
    charges: v.string(),
    insurance: v.string(),
  }),
});

export type QuoteLine = Infer<typeof quoteLineValidator>;
export type QuoteTerms = Infer<typeof quoteTermsValidator>;
export type SampleCredit = Infer<typeof sampleCreditValidator>;
export type QuoteIssue = Infer<typeof quoteIssueValidator>;
export type QuotePricing = Infer<typeof quotePricingValidator>;
export type IncotermOption = { incoterm: Incoterm; namedPlace: string };

export const createIssue = (
  code: string,
  path: string,
  message: string,
  suggestion: string | null = null,
): QuoteIssue => ({ code, path, message, blocking: true, suggestion });

export const createAdvice = (
  code: string,
  path: string,
  message: string,
  suggestion: string | null = null,
): QuoteIssue => ({ code, path, message, blocking: false, suggestion });
