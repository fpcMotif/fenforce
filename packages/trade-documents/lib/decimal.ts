const SCALE_DIGITS = 6;
const SCALE = 10n ** BigInt(SCALE_DIGITS);

// Binary floats turn 0.1 × 3 into a false mismatch, so every figure is a scaled integer.
export type Decimal = bigint;

export const parseDecimal = (value: string): Decimal => {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(SCALE_DIGITS, '0'));
};

export const formatDecimal = (value: Decimal, minimumFractionDigits = 0) => {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  const fraction = (absolute % SCALE)
    .toString()
    .padStart(SCALE_DIGITS, '0')
    .replace(/0+$/, '')
    .padEnd(minimumFractionDigits, '0');
  const whole = (absolute / SCALE).toString();
  return `${sign}${whole}${fraction === '' ? '' : `.${fraction}`}`;
};

const divideHalfUp = (numerator: bigint, denominator: bigint) =>
  (numerator * 2n + denominator) / (denominator * 2n);

export const multiplyDecimals = (first: Decimal, second: Decimal): Decimal =>
  divideHalfUp(first * second, SCALE);

export const roundDecimal = (value: Decimal, digits: number): Decimal => {
  const step = 10n ** BigInt(SCALE_DIGITS - digits);
  return divideHalfUp(value, step) * step;
};

export const sumDecimals = (values: Decimal[]): Decimal =>
  values.reduce((total, value) => total + value, 0n);

export const absoluteDifference = (first: Decimal, second: Decimal): Decimal =>
  first > second ? first - second : second - first;

export const currencyDigits = (currency: string): number =>
  new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;

export const lineAmount = (
  quantity: string,
  unitPrice: string,
  currency: string,
): Decimal =>
  roundDecimal(
    multiplyDecimals(parseDecimal(quantity), parseDecimal(unitPrice)),
    currencyDigits(currency),
  );

const CUBIC_CENTIMETRES_PER_CUBIC_METRE = 1_000_000n;

export const cubicMetres = (
  lengthCm: string,
  widthCm: string,
  heightCm: string,
  count: number,
): Decimal =>
  divideHalfUp(
    multiplyDecimals(
      multiplyDecimals(parseDecimal(lengthCm), parseDecimal(widthCm)),
      parseDecimal(heightCm),
    ) * BigInt(count),
    CUBIC_CENTIMETRES_PER_CUBIC_METRE,
  );
