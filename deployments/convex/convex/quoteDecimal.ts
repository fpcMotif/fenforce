// Ten fractional digits hold per-piece prices and weak-currency exchange rates.
const FRACTION_DIGITS = 10;
const DECIMAL_REGEX = /^(\d{1,12})(?:\.(\d{1,10}))?$/;

export const DECIMAL_ONE = 10n ** BigInt(FRACTION_DIGITS);

export const parseDecimal = (text: string): bigint | null => {
  const match = DECIMAL_REGEX.exec(text);

  if (match === null) {
    return null;
  }

  return BigInt(match[1] + (match[2] ?? '').padEnd(FRACTION_DIGITS, '0'));
};

export const divideRoundingUp = (numerator: bigint, denominator: bigint) =>
  (numerator + denominator - 1n) / denominator;

const divideRoundingHalfUp = (numerator: bigint, denominator: bigint) =>
  (numerator * 2n + denominator) / (denominator * 2n);

export const roundUpToDigits = (value: bigint, digits: number) => {
  const step = 10n ** BigInt(FRACTION_DIGITS - digits);

  return divideRoundingUp(value, step) * step;
};

export const roundHalfUpToDigits = (value: bigint, digits: number) => {
  const step = 10n ** BigInt(FRACTION_DIGITS - digits);

  return divideRoundingHalfUp(value, step) * step;
};

export const formatDecimal = (value: bigint, minimumDigits = 0) => {
  const whole = value / DECIMAL_ONE;
  const fraction = (value % DECIMAL_ONE)
    .toString()
    .padStart(FRACTION_DIGITS, '0')
    .replace(/0+$/, '')
    .padEnd(minimumDigits, '0');

  return fraction === '' ? whole.toString() : `${whole}.${fraction}`;
};
