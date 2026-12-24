import { ConvexError } from 'convex/values';

import type { Currency } from './contract';

const RATE_DECIMALS = 8;
const RATE_SCALE = 10n ** BigInt(RATE_DECIMALS);

export const CURRENCY_DECIMALS: Record<Currency, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  AUD: 2,
  CNY: 2,
  HKD: 2,
  SGD: 2,
  AED: 2,
  JPY: 0,
  KRW: 0,
  VND: 0,
  KWD: 3,
};

export const requirePositiveMinor = (amountMinor: number) => {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new ConvexError('INVALID_AMOUNT');
  }

  return amountMinor;
};

export const requireNonNegativeMinor = (amountMinor: number) =>
  amountMinor === 0 ? 0 : requirePositiveMinor(amountMinor);

export const parseRate = (rate: string) => {
  const match = /^(\d{1,7})(?:\.(\d{1,8}))?$/.exec(rate.trim());

  if (match === null) {
    throw new ConvexError('INVALID_EXCHANGE_RATE');
  }

  const [, whole = '0', fraction = ''] = match;
  const scaled = Number(whole + fraction.padEnd(RATE_DECIMALS, '0'));

  if (scaled === 0) {
    throw new ConvexError('INVALID_EXCHANGE_RATE');
  }

  return scaled;
};

const divideRoundingHalfUp = (numerator: bigint, denominator: bigint) =>
  (numerator * 2n + denominator) / (denominator * 2n);

// Amounts times rates pass 2^53, so the product stays in bigint until rounded.
export const convertMinor = (
  amountMinor: number,
  from: Currency,
  to: Currency,
  rateScaled: number,
) => {
  const numerator =
    BigInt(amountMinor) *
    BigInt(rateScaled) *
    10n ** BigInt(CURRENCY_DECIMALS[to]);
  const denominator = RATE_SCALE * 10n ** BigInt(CURRENCY_DECIMALS[from]);
  const converted = Number(divideRoundingHalfUp(numerator, denominator));

  if (!Number.isSafeInteger(converted)) {
    throw new ConvexError('AMOUNT_TOO_LARGE');
  }

  return converted;
};

export const shareOf = (amountMinor: number, basisPoints: number) =>
  Number(
    divideRoundingHalfUp(BigInt(amountMinor) * BigInt(basisPoints), 10_000n),
  );
