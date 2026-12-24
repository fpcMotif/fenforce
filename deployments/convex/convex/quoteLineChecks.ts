import {
  createAdvice,
  createIssue,
  type QuoteIssue,
  type QuoteLine,
} from './quoteContract';
import { divideRoundingUp, formatDecimal, parseDecimal } from './quoteDecimal';

type ParsedTier = { minimumQuantity: bigint; unitPrice: bigint };

const parsePositive = (text: string) => {
  const value = parseDecimal(text);

  return value === null || value === 0n ? null : value;
};

export const parseTiers = (line: QuoteLine): ParsedTier[] | null => {
  const tiers = line.priceTiers.map((tier) => ({
    minimumQuantity: parsePositive(tier.minimumQuantity),
    unitPrice: parsePositive(tier.unitPrice),
  }));
  const isParsed = (
    tier: (typeof tiers)[number],
  ): tier is ParsedTier & (typeof tiers)[number] =>
    tier.minimumQuantity !== null && tier.unitPrice !== null;

  if (tiers.length === 0 || !tiers.every(isParsed)) {
    return null;
  }

  return tiers.every(
    (tier, index) =>
      index === 0 || tier.minimumQuantity > tiers[index - 1].minimumQuantity,
  )
    ? tiers
    : null;
};

export const selectTier = (tiers: ParsedTier[], quantity: bigint) =>
  tiers.filter((tier) => tier.minimumQuantity <= quantity).at(-1) ?? null;

const roundUpToMultiple = (quantity: bigint, multiple: bigint) =>
  divideRoundingUp(quantity, multiple) * multiple;

const checkQuantity = (
  line: QuoteLine,
  path: string,
  tiers: ParsedTier[],
  quantity: bigint,
  multiple: bigint,
): QuoteIssue[] => {
  const minimum = tiers[0].minimumQuantity;

  if (quantity < minimum) {
    const suggested = formatDecimal(roundUpToMultiple(minimum, multiple));
    return [
      createIssue(
        'BELOW_MINIMUM_QUANTITY',
        `${path}.quantity`,
        `${line.quantity} ${line.unit} is below the minimum order of ${formatDecimal(minimum)}. Offer the minimum, or add a price tier for this smaller quantity.`,
        suggested,
      ),
    ];
  }

  if (quantity % multiple !== 0n) {
    return [
      createIssue(
        'NOT_AN_ORDER_MULTIPLE',
        `${path}.quantity`,
        `${line.quantity} ${line.unit} does not fill whole packs of ${line.orderMultiple}.`,
        formatDecimal(roundUpToMultiple(quantity, multiple)),
      ),
    ];
  }

  return [];
};

const checkTierPrices = (
  line: QuoteLine,
  path: string,
  tiers: ParsedTier[],
  quantity: bigint,
  multiple: bigint,
): QuoteIssue[] => {
  const issues: QuoteIssue[] = [];

  if (
    tiers.some(
      (tier, index) => index > 0 && tier.unitPrice > tiers[index - 1].unitPrice,
    )
  ) {
    issues.push(
      createAdvice(
        'TIER_PRICE_RISES',
        `${path}.priceTiers`,
        'A larger quantity costs more per unit than a smaller one. Check the tiers for a typing mistake.',
      ),
    );
  }

  const current = selectTier(tiers, quantity);
  const cheaper = tiers.find((tier) => {
    const orderable = roundUpToMultiple(tier.minimumQuantity, multiple);
    return (
      current !== null &&
      orderable > quantity &&
      orderable * tier.unitPrice <= quantity * current.unitPrice
    );
  });

  if (cheaper !== undefined) {
    const orderable = formatDecimal(
      roundUpToMultiple(cheaper.minimumQuantity, multiple),
    );
    issues.push(
      createAdvice(
        'LARGER_ORDER_COSTS_NO_MORE',
        `${path}.quantity`,
        `${orderable} ${line.unit} costs the buyer no more in goods than ${line.quantity} ${line.unit}.`,
        orderable,
      ),
    );
  }

  return issues;
};

const checkLine = (line: QuoteLine, path: string): QuoteIssue[] => {
  const issues = (['sku', 'description', 'unit'] as const)
    .filter((field) => line[field].trim() === '')
    .map((field) =>
      createIssue('MISSING_VALUE', `${path}.${field}`, `Fill in the ${field}.`),
    );
  const quantity = parsePositive(line.quantity);
  const multiple = parsePositive(line.orderMultiple);
  const tiers = parseTiers(line);

  if (quantity === null) {
    issues.push(
      createIssue(
        'INVALID_NUMBER',
        `${path}.quantity`,
        'Use a positive decimal such as "1200".',
      ),
    );
  }
  if (multiple === null) {
    issues.push(
      createIssue(
        'INVALID_NUMBER',
        `${path}.orderMultiple`,
        'Use a positive decimal such as "1".',
      ),
    );
  }
  if (tiers === null) {
    issues.push(
      createIssue(
        'INVALID_PRICE_TIERS',
        `${path}.priceTiers`,
        'List at least one tier, in rising quantity order, with positive decimals.',
      ),
    );
  }
  if (quantity === null || multiple === null || tiers === null) {
    return issues;
  }

  return [
    ...issues,
    ...checkQuantity(line, path, tiers, quantity, multiple),
    ...checkTierPrices(line, path, tiers, quantity, multiple),
  ];
};

export const checkLines = (lines: QuoteLine[]): QuoteIssue[] => {
  if (lines.length === 0) {
    return [createIssue('NO_LINES', 'lines', 'Add at least one product line.')];
  }

  const skus = lines.map((line) => line.sku.trim().toLowerCase());
  const duplicates = lines.flatMap((line, index) =>
    skus.indexOf(skus[index]) === index
      ? []
      : [
          createIssue(
            'DUPLICATE_SKU',
            `lines.${index}.sku`,
            `${line.sku} appears twice, so a purchase order could not be matched to one line.`,
          ),
        ],
  );

  return [
    ...lines.flatMap((line, index) => checkLine(line, `lines.${index}`)),
    ...duplicates,
  ];
};
