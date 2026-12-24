import { ConvexError } from 'convex/values';

import { addDays } from './calendar';
import type {
  MilestoneDates,
  PaymentTerm,
  PaymentTermsPreset,
} from './contract';
import { shareOf } from './money';

const WHOLE_IN_BASIS_POINTS = 10_000;
const MAX_PAYMENT_TERMS = 6;
const MAX_DUE_IN_DAYS = 365;

const deposit = (shareBasisPoints: number): PaymentTerm => ({
  name: 'Deposit',
  method: 'bankTransfer',
  shareBasisPoints,
  dueAfter: 'contractSigned',
  dueInDays: 7,
  requiredBefore: 'startProduction',
});

const letterOfCreditAtSight = (shareBasisPoints: number): PaymentTerm => ({
  name: 'Letter of credit',
  method: 'letterOfCredit',
  shareBasisPoints,
  dueAfter: 'documentsPresented',
  // Banks have five banking days to examine documents, about a calendar week.
  dueInDays: 7,
  requiredBefore: 'startProduction',
});

// Shares and day counts are assumptions until the company confirms its terms.
export const PAYMENT_TERMS_PRESETS: Record<PaymentTermsPreset, PaymentTerm[]> =
  {
    depositThenBalanceBeforeDocuments: [
      deposit(3_000),
      {
        name: 'Balance',
        method: 'bankTransfer',
        shareBasisPoints: 7_000,
        dueAfter: 'shipped',
        dueInDays: 7,
        requiredBefore: 'releaseDocuments',
      },
    ],
    depositThenBalanceBeforeShipment: [
      deposit(3_000),
      {
        name: 'Balance',
        method: 'bankTransfer',
        shareBasisPoints: 7_000,
        dueAfter: 'goodsReady',
        dueInDays: 7,
        requiredBefore: 'shipGoods',
      },
    ],
    letterOfCreditAtSight: [letterOfCreditAtSight(10_000)],
    depositThenLetterOfCredit: [deposit(2_000), letterOfCreditAtSight(8_000)],
    openAccount60Days: [
      {
        name: 'Open account',
        method: 'bankTransfer',
        shareBasisPoints: 10_000,
        dueAfter: 'shipped',
        dueInDays: 60,
        requiredBefore: null,
      },
    ],
  };

const isValidTerm = (term: PaymentTerm) =>
  term.name.trim().length > 0 &&
  term.name.length <= 80 &&
  Number.isInteger(term.shareBasisPoints) &&
  term.shareBasisPoints > 0 &&
  Number.isInteger(term.dueInDays) &&
  term.dueInDays >= 0 &&
  term.dueInDays <= MAX_DUE_IN_DAYS;

export const requirePaymentTerms = (terms: PaymentTerm[]) => {
  const totalShare = terms.reduce(
    (total, term) => total + term.shareBasisPoints,
    0,
  );
  const letterOfCreditTerms = terms.filter(
    (term) => term.method === 'letterOfCredit',
  );

  if (
    terms.length > MAX_PAYMENT_TERMS ||
    !terms.every(isValidTerm) ||
    totalShare !== WHOLE_IN_BASIS_POINTS ||
    letterOfCreditTerms.length > 1
  ) {
    throw new ConvexError('INVALID_PAYMENT_TERMS');
  }

  return terms;
};

// Each cut is taken from the running share, so the parts always add up to the total.
export const splitTotal = (totalMinor: number, terms: PaymentTerm[]) => {
  let shareSoFar = 0;
  let amountSoFar = 0;

  return terms.map((term) => {
    shareSoFar += term.shareBasisPoints;
    const amountMinor = shareOf(totalMinor, shareSoFar) - amountSoFar;
    amountSoFar += amountMinor;

    return amountMinor;
  });
};

export const dueDateOf = (term: PaymentTerm, milestones: MilestoneDates) => {
  const startDate = milestones[term.dueAfter];

  return startDate === null ? null : addDays(startDate, term.dueInDays);
};
