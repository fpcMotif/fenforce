import { ConvexError } from 'convex/values';

import { addDays, daysBetween, earliestDate, requireDate } from './calendar';
import type { LetterOfCredit, OrderTerms } from './contract';
import { requirePositiveMinor, shareOf } from './money';

// UCP 600 article 14(c): 21 calendar days after shipment unless the credit says otherwise.
export const DEFAULT_PRESENTATION_DAYS = 21;
// Assumption: days needed to collect the bill of lading and certificates.
export const DOCUMENT_PREPARATION_DAYS = 7;
const WHOLE_IN_BASIS_POINTS = 10_000;
const MAX_TOLERANCE_BASIS_POINTS = 1_000;
const MAX_PRESENTATION_DAYS = 365;

export type LetterOfCreditIssue =
  | 'MISSING'
  | 'WRONG_CURRENCY'
  | 'AMOUNT_TOO_LOW'
  | 'SHIPMENT_DATE_TOO_EARLY'
  | 'TOO_LITTLE_TIME_FOR_DOCUMENTS'
  | 'SHIPMENT_DATE_PASSED'
  | 'EXPIRED'
  | 'SHIPPED_LATE'
  | 'PRESENTED_LATE';

const isWholeNumberBetween = (
  value: number,
  minimum: number,
  maximum: number,
) => Number.isInteger(value) && value >= minimum && value <= maximum;

const requireName = (value: string) => {
  const name = value.trim();

  if (!isWholeNumberBetween(name.length, 1, 200)) {
    throw new ConvexError('INVALID_LETTER_OF_CREDIT');
  }

  return name;
};

export const requireLetterOfCredit = (
  letterOfCredit: LetterOfCredit,
): LetterOfCredit => {
  requirePositiveMinor(letterOfCredit.amountMinor);

  if (
    !isWholeNumberBetween(
      letterOfCredit.toleranceBasisPoints,
      0,
      MAX_TOLERANCE_BASIS_POINTS,
    ) ||
    !isWholeNumberBetween(
      letterOfCredit.presentationDays,
      1,
      MAX_PRESENTATION_DAYS,
    ) ||
    requireDate(letterOfCredit.latestShipmentDate) >
      requireDate(letterOfCredit.expiryDate)
  ) {
    throw new ConvexError('INVALID_LETTER_OF_CREDIT');
  }

  return {
    ...letterOfCredit,
    number: requireName(letterOfCredit.number),
    payingBank: requireName(letterOfCredit.payingBank),
  };
};

// A closed bank can move this later under UCP 600 article 29. Showing the earlier date is safe.
export const presentationDeadline = (
  letterOfCredit: LetterOfCredit,
  shippedDate: string,
) =>
  earliestDate(
    addDays(shippedDate, letterOfCredit.presentationDays),
    letterOfCredit.expiryDate,
  );

const coverIssues = (
  letterOfCredit: LetterOfCredit,
  order: OrderTerms,
  requiredMinor: number,
): LetterOfCreditIssue[] => {
  if (letterOfCredit.currency !== order.currency) {
    return ['WRONG_CURRENCY'];
  }

  const highestDrawingMinor = shareOf(
    letterOfCredit.amountMinor,
    WHOLE_IN_BASIS_POINTS + letterOfCredit.toleranceBasisPoints,
  );

  return highestDrawingMinor < requiredMinor ? ['AMOUNT_TOO_LOW'] : [];
};

const issuesBeforeShipment = (
  letterOfCredit: LetterOfCredit,
  plannedShipmentDate: string,
  asOfDate: string,
): LetterOfCreditIssue[] => {
  if (asOfDate > letterOfCredit.expiryDate) {
    return ['EXPIRED'];
  }

  if (asOfDate > letterOfCredit.latestShipmentDate) {
    return ['SHIPMENT_DATE_PASSED'];
  }

  if (plannedShipmentDate > letterOfCredit.latestShipmentDate) {
    return ['SHIPMENT_DATE_TOO_EARLY'];
  }

  const daysForDocuments = daysBetween(
    plannedShipmentDate,
    presentationDeadline(letterOfCredit, plannedShipmentDate),
  );

  return daysForDocuments < DOCUMENT_PREPARATION_DAYS
    ? ['TOO_LITTLE_TIME_FOR_DOCUMENTS']
    : [];
};

const issuesAfterShipment = (
  letterOfCredit: LetterOfCredit,
  shippedDate: string,
  presentedDate: string,
): LetterOfCreditIssue[] => {
  const issues: LetterOfCreditIssue[] = [];

  if (shippedDate > letterOfCredit.latestShipmentDate) {
    issues.push('SHIPPED_LATE');
  }

  if (presentedDate > presentationDeadline(letterOfCredit, shippedDate)) {
    issues.push('PRESENTED_LATE');
  }

  return issues;
};

export const letterOfCreditIssues = (
  order: OrderTerms,
  requiredMinor: number,
  asOfDate: string,
): LetterOfCreditIssue[] => {
  const { letterOfCredit, milestones } = order;

  if (letterOfCredit === null) {
    return ['MISSING'];
  }

  const timingIssues =
    milestones.shipped === null
      ? issuesBeforeShipment(
          letterOfCredit,
          order.plannedShipmentDate,
          asOfDate,
        )
      : issuesAfterShipment(
          letterOfCredit,
          milestones.shipped,
          milestones.documentsPresented ?? asOfDate,
        );

  return [
    ...coverIssues(letterOfCredit, order, requiredMinor),
    ...timingIssues,
  ];
};
