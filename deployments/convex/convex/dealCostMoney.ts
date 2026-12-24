import { ConvexError } from 'convex/values';

import type { DealTerms, TradeCurrency } from './dealCostContract';

export const BASIS_POINTS = 10_000;
const MICROS = 1_000_000;
const DAY_IN_MILLISECONDS = 86_400_000;

const toSafeNumber = (value: bigint) => {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new ConvexError('AMOUNT_TOO_LARGE');
  return result;
};

const product = (factors: readonly number[]) =>
  factors.reduce((total, factor) => total * BigInt(factor), 1n);

// Half away from zero, so a loss rounds the same way as a profit.
export const multiplyDivide = (
  numerators: readonly number[],
  denominators: readonly number[],
) => {
  const numerator = product(numerators);
  const denominator = product(denominators);
  if (denominator === 0n) throw new ConvexError('DIVISION_BY_ZERO');
  const negative = numerator < 0n !== denominator < 0n;
  const top = numerator < 0n ? -numerator : numerator;
  const bottom = denominator < 0n ? -denominator : denominator;
  const rounded = (top * 2n + bottom) / (bottom * 2n);
  return toSafeNumber(negative ? -rounded : rounded);
};

export const divideRoundingUp = (
  numerators: readonly number[],
  denominators: readonly number[],
) => {
  const denominator = product(denominators);
  return toSafeNumber((product(numerators) + denominator - 1n) / denominator);
};

export const cnyRateMicros = (
  rates: DealTerms['cnyMicrosPerUnit'],
  currency: TradeCurrency,
) => (currency === 'CNY' ? MICROS : rates[currency]);

export const toCnyMinor = (
  amountMinor: number,
  currency: TradeCurrency,
  rates: DealTerms['cnyMicrosPerUnit'],
) => multiplyDivide([amountMinor, cnyRateMicros(rates, currency)], [MICROS]);

// Thousandths of a unit times millionths of a currency unit, expressed in cents.
export const lineTotalMinor = (
  quantityMilli: number,
  unitPriceMicros: number,
) => multiplyDivide([quantityMilli, unitPriceMicros], [1000, 10_000]);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_IN_MILLISECONDS)
    .toISOString()
    .slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
  DAY_IN_MILLISECONDS;

// The parts always add up to the original amount; leftover cents go to the largest remainders.
export const allocateMinor = (
  amountMinor: number,
  weights: readonly number[],
) => {
  const totalWeight = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);
  if (totalWeight <= 0n || weights.some((weight) => weight < 0))
    throw new ConvexError('INVALID_ALLOCATION_WEIGHTS');
  const shares = weights.map((weight, index) => {
    const numerator = BigInt(amountMinor) * BigInt(weight);
    return {
      index,
      amount: numerator / totalWeight,
      remainder: numerator % totalWeight,
    };
  });
  const allocated = shares.reduce((sum, share) => sum + share.amount, 0n);
  const extra = Number(BigInt(amountMinor) - allocated);
  const extraIndexes = new Set(
    shares
      .sort((first, second) =>
        first.remainder === second.remainder
          ? first.index - second.index
          : first.remainder > second.remainder
            ? -1
            : 1,
      )
      .slice(0, extra)
      .map((share) => share.index),
  );
  return shares.map((share) =>
    toSafeNumber(share.amount + (extraIndexes.has(share.index) ? 1n : 0n)),
  );
};
