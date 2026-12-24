import type { Currency } from './contract';
import { CURRENCY_DECIMALS } from './money';
import type { OrderPosition } from './orderPosition';

// Assumption: correspondent banks rarely take more than this from one transfer.
const BANK_CHARGE_LIMIT_MAJOR: Record<Currency, number> = {
  USD: 60,
  EUR: 60,
  GBP: 50,
  AUD: 90,
  CNY: 400,
  HKD: 470,
  SGD: 80,
  AED: 220,
  JPY: 9_000,
  KRW: 80_000,
  VND: 1_500_000,
  KWD: 18,
};

const LEGAL_FORM_WORDS = new Set([
  'co',
  'company',
  'corp',
  'corporation',
  'gmbh',
  'inc',
  'incorporated',
  'limited',
  'llc',
  'ltd',
  'plc',
  'pte',
  'pty',
  'sa',
  'srl',
]);

export type MatchReason =
  | 'REFERENCE_FOUND'
  | 'AMOUNT_EXACT'
  | 'AMOUNT_SHORT_BY_BANK_CHARGES'
  | 'PAYER_EXPECTED';

export type OrderMatch = {
  strength: 'strong' | 'possible';
  reasons: MatchReason[];
  needsPayerApproval: boolean;
  suggestedAmountMinor: number;
  suggestedBankChargesMinor: number;
};

export type IncomingReceipt = {
  currency: Currency;
  availableMinor: number;
  payerName: string;
  paymentNote: string;
};

export type CandidateOrder = {
  reference: string;
  expectedPayers: string[];
  currency: Currency;
  position: OrderPosition;
};

export const bankChargeLimitMinor = (currency: Currency) =>
  BANK_CHARGE_LIMIT_MAJOR[currency] * 10 ** CURRENCY_DECIMALS[currency];

const nameWords = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(/[.'’]/g, '')
    .split(/[^\p{Letter}\p{Mark}\p{Number}]+/u)
    .filter((word) => word.length > 0);

export const isSameCompanyName = (first: string, second: string) => {
  const essence = (name: string) => {
    const words = nameWords(name);
    const distinctive = words.filter((word) => !LEGAL_FORM_WORDS.has(word));

    return (distinctive.length === 0 ? words : distinctive).join(' ');
  };

  return essence(first) === essence(second);
};

export const isExpectedPayer = (payerName: string, expected: string[]) =>
  expected.some((name) => isSameCompanyName(payerName, name));

// Whole words only, so order PI-10 is not found inside PI-101.
const noteMentions = (note: string, reference: string) =>
  ` ${nameWords(note).join(' ')} `.includes(
    ` ${nameWords(reference).join(' ')} `,
  );

const matchAmount = (
  availableMinor: number,
  position: OrderPosition,
  currency: Currency,
) => {
  const openStage = position.stages.find(
    ({ outstandingMinor }) => outstandingMinor > 0,
  );
  const targets = [
    openStage?.outstandingMinor ?? 0,
    position.outstandingMinor,
  ].filter((target) => target > 0);

  if (targets.includes(availableMinor)) {
    return { reason: 'AMOUNT_EXACT', bankChargesMinor: 0 } as const;
  }

  const shortfall = targets
    .map((target) => target - availableMinor)
    .find((gap) => gap > 0 && gap <= bankChargeLimitMinor(currency));

  return shortfall === undefined
    ? null
    : ({
        reason: 'AMOUNT_SHORT_BY_BANK_CHARGES',
        bankChargesMinor: shortfall,
      } as const);
};

type AmountMatch = ReturnType<typeof matchAmount>;

const matchReasons = (
  isReferenceFound: boolean,
  amountMatch: AmountMatch,
  isPayerExpected: boolean,
) => {
  const reasons: MatchReason[] = [];

  if (isReferenceFound) {
    reasons.push('REFERENCE_FOUND');
  }

  if (amountMatch !== null) {
    reasons.push(amountMatch.reason);
  }

  if (isPayerExpected) {
    reasons.push('PAYER_EXPECTED');
  }

  return reasons;
};

const canReceive = (receipt: IncomingReceipt, order: CandidateOrder) =>
  receipt.currency === order.currency &&
  receipt.availableMinor > 0 &&
  order.position.outstandingMinor > 0;

export const matchReceiptToOrder = (
  receipt: IncomingReceipt,
  order: CandidateOrder,
): OrderMatch | null => {
  const isReferenceFound = noteMentions(receipt.paymentNote, order.reference);
  const isPayerExpected = isExpectedPayer(
    receipt.payerName,
    order.expectedPayers,
  );

  // An amount alone fits many orders, so it never makes a suggestion by itself.
  if (!canReceive(receipt, order) || (!isReferenceFound && !isPayerExpected)) {
    return null;
  }

  const amountMatch = matchAmount(
    receipt.availableMinor,
    order.position,
    order.currency,
  );

  return {
    strength: amountMatch === null ? 'possible' : 'strong',
    reasons: matchReasons(isReferenceFound, amountMatch, isPayerExpected),
    needsPayerApproval: !isPayerExpected,
    suggestedAmountMinor: Math.min(
      receipt.availableMinor,
      order.position.outstandingMinor,
    ),
    suggestedBankChargesMinor: amountMatch?.bankChargesMinor ?? 0,
  };
};
