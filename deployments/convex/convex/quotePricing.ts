import {
  CURRENCY_DIGITS,
  createAdvice,
  type IncotermOption,
  type QuoteCurrency,
  type QuoteIssue,
  type QuotePricing,
  type QuoteTerms,
  type SampleCredit,
} from './quoteContract';
import {
  DECIMAL_ONE,
  divideRoundingUp,
  formatDecimal,
  parseDecimal,
  roundHalfUpToDigits,
  roundUpToDigits,
} from './quoteDecimal';
import { INCOTERM_RULES } from './quoteIncoterms';
import { checkLines, parseTiers, selectTier } from './quoteLineChecks';
import { checkTerms } from './quoteTermChecks';

const BASIS_POINTS = 10_000n;
// Incoterms 2020 asks for cover of at least the contract price plus 10%.
const INSURED_PERCENT = 110n;
const EXTRA_UNIT_PRICE_DIGITS = 2;

type QuoteResult = { issues: QuoteIssue[]; pricing: QuotePricing | null };

const requireDecimal = (text: string) => {
  const value = parseDecimal(text);

  if (value === null) {
    throw new Error('Priced a quote that has not passed its checks');
  }

  return value;
};

const convertCost = (
  terms: QuoteTerms,
  amount: bigint,
  currency: QuoteCurrency,
) => {
  if (currency === terms.currency) {
    return amount;
  }

  const entry = terms.exchangeRates.find((rate) => rate.currency === currency);
  const rate = requireDecimal(entry?.rate ?? '');
  const buffered =
    amount * rate * (BASIS_POINTS + BigInt(terms.exchangeBufferBasisPoints));

  return divideRoundingUp(buffered, DECIMAL_ONE * BASIS_POINTS);
};

// The premium is a share of the insured price, which already contains the
// premium, so the price is solved for instead of adding a percentage on top.
const addInsurance = (uninsured: bigint, terms: QuoteTerms) => {
  if (terms.insuranceRatePercent === null) {
    return uninsured;
  }

  const rate = requireDecimal(terms.insuranceRatePercent);
  const whole = 100n * 100n * DECIMAL_ONE;

  return divideRoundingUp(uninsured * whole, whole - INSURED_PERCENT * rate);
};

const priceGoods = (terms: QuoteTerms) =>
  terms.lines.map((line) => {
    const quantity = requireDecimal(line.quantity);
    const tier = selectTier(parseTiers(line) ?? [], quantity);

    return {
      sku: line.sku,
      quantity,
      goods: convertCost(
        terms,
        divideRoundingUp(quantity * (tier?.unitPrice ?? 0n), DECIMAL_ONE),
        line.priceCurrency,
      ),
    };
  });

const sum = (values: bigint[]) =>
  values.reduce((total, value) => total + value, 0n);

const applySampleCredits = (
  terms: QuoteTerms,
  subtotal: bigint,
  credits: SampleCredit[],
) => {
  const issues: QuoteIssue[] = [];
  const applied: { reference: string; amount: bigint }[] = [];
  let remaining = subtotal;

  for (const credit of credits) {
    const amount = requireDecimal(credit.amount);
    const isEarned = subtotal >= requireDecimal(credit.minimumOrderAmount);

    if (credit.currency !== terms.currency || !isEarned || amount > remaining) {
      issues.push(
        createAdvice(
          'SAMPLE_CREDIT_NOT_APPLIED',
          'sampleCredits',
          `The ${credit.currency} ${credit.amount} fee for sample ${credit.reference} is credited only on ${credit.currency} orders of ${credit.minimumOrderAmount} or more.`,
        ),
      );
      continue;
    }

    remaining -= amount;
    applied.push({ reference: credit.reference, amount });
  }

  return { issues, applied, total: remaining };
};

const computePricing = (
  terms: QuoteTerms,
  credits: SampleCredit[],
): { issues: QuoteIssue[]; pricing: QuotePricing } => {
  const digits = CURRENCY_DIGITS[terms.currency];
  const formatMoney = (value: bigint) =>
    formatDecimal(roundHalfUpToDigits(value, digits), digits);
  const lines = priceGoods(terms);
  const goods = sum(lines.map((line) => line.goods));
  const charges = sum(
    terms.charges.map((charge) =>
      convertCost(terms, requireDecimal(charge.amount), charge.currency),
    ),
  );
  const insured = addInsurance(goods + charges, terms);
  const pricedLines = lines.map((line) => {
    const share = divideRoundingUp(line.goods * insured, goods);
    // Rounding up keeps the printed unit price from landing below cost.
    const unitPrice = roundUpToDigits(
      divideRoundingUp(share * DECIMAL_ONE, line.quantity),
      digits + EXTRA_UNIT_PRICE_DIGITS,
    );

    return {
      sku: line.sku,
      unitPrice,
      amount: roundHalfUpToDigits(
        (unitPrice * line.quantity) / DECIMAL_ONE,
        digits,
      ),
    };
  });
  const subtotal = sum(pricedLines.map((line) => line.amount));
  const credited = applySampleCredits(terms, subtotal, credits);

  return {
    issues: credited.issues,
    pricing: {
      currency: terms.currency,
      lines: pricedLines.map((line) => ({
        sku: line.sku,
        unitPrice: formatDecimal(line.unitPrice, digits),
        amount: formatMoney(line.amount),
      })),
      subtotal: formatMoney(subtotal),
      sampleCredits: credited.applied.map((credit) => ({
        reference: credit.reference,
        amount: formatMoney(credit.amount),
      })),
      total: formatMoney(credited.total),
      internal: {
        goods: formatMoney(goods),
        charges: formatMoney(charges),
        insurance: formatMoney(insured - goods - charges),
      },
    },
  };
};

export const priceQuote = (
  terms: QuoteTerms,
  now: number,
  sampleCredits: SampleCredit[] = [],
): QuoteResult => {
  const issues = [...checkTerms(terms, now), ...checkLines(terms.lines)];

  if (issues.some((issue) => issue.blocking)) {
    return { issues, pricing: null };
  }

  const computed = computePricing(terms, sampleCredits);

  return {
    issues: [...issues, ...computed.issues],
    pricing: computed.pricing,
  };
};

// One full cost sheet answers "how much FOB, and how much CIF?" in one pass.
// Optional costs stay out, so FCA means handover at the seller's own premises
// and CPT or CIP means carriage to the arrival port or terminal.
export const compareIncoterms = (
  terms: QuoteTerms,
  options: IncotermOption[],
  now: number,
) =>
  options.map((option) => ({
    ...option,
    ...priceQuote(
      {
        ...terms,
        ...option,
        charges: terms.charges.filter((charge) =>
          INCOTERM_RULES[option.incoterm].sellerPays.includes(charge.kind),
        ),
        insuranceRatePercent:
          INCOTERM_RULES[option.incoterm].insurance === null
            ? null
            : terms.insuranceRatePercent,
      },
      now,
    ),
  }));
