import { absoluteDifference, parseDecimal } from './decimal';
import {
  findDisagreement,
  type Presented,
  type RuleFinding,
  type UncheckedField,
} from './finding';
import {
  declarationTerm,
  isOrderConsignee,
  isSamePlace,
  isSameVessel,
  normalizeCompany,
  normalizeText,
} from './normalize';
import type { TradeDocument } from './schema';

type SharedFact = {
  ruleId: string;
  basis: string;
  field: keyof TradeDocument;
  label: string;
  isSame: (first: string, second: string) => boolean;
  read?: (document: TradeDocument) => string | undefined;
};

// Papers round to whole kilograms and to 0.1 m³, so a smaller gap is not a mismatch.
const WEIGHT_TOLERANCE_KG = parseDecimal('1');
const ONE_KILOGRAM = parseDecimal('1');
const SMALL_WEIGHT_TOLERANCE_KG = parseDecimal('0.01');
const VOLUME_TOLERANCE_CBM = parseDecimal('0.1');

const isIdentical = (first: string, second: string) => first === second;
const isSameText = (first: string, second: string) =>
  normalizeText(first) === normalizeText(second);
const isSameCompany = (first: string, second: string) =>
  normalizeCompany(first) === normalizeCompany(second);
const isSameNumber = (first: string, second: string) =>
  parseDecimal(first) === parseDecimal(second);
export const isSameWeight = (first: string, second: string) => {
  const weights = [parseDecimal(first), parseDecimal(second)] as const;
  const tolerance = weights.some((weight) => weight < ONE_KILOGRAM)
    ? SMALL_WEIGHT_TOLERANCE_KG
    : WEIGHT_TOLERANCE_KG;
  return absoluteDifference(...weights) < tolerance;
};
const isSameVolume = (first: string, second: string) =>
  absoluteDifference(parseDecimal(first), parseDecimal(second)) <
  VOLUME_TOLERANCE_CBM;

const readConsignee = ({ importerName }: TradeDocument) =>
  importerName === undefined || isOrderConsignee(importerName)
    ? undefined
    : importerName;

const readInvoiceNumber = (document: TradeDocument) =>
  document.kind === 'commercialInvoice'
    ? document.documentNumber
    : document.invoiceNumber;

const readDeclarationTerm = ({ incotermCode }: TradeDocument) =>
  incotermCode === undefined ? undefined : declarationTerm(incotermCode);

const LETTER_OF_CREDIT_BASIS = 'UCP 600 art. 14(d)';
const CUSTOMS_BASIS =
  'China customs declaration form rules (GACC 2019 No. 18, amended by 2024 No. 30)';
const COMMON_PRACTICE = 'Assumed trade practice';

const fact = (
  ruleId: string,
  basis: string,
  field: keyof TradeDocument,
  label: string,
  isSame: SharedFact['isSame'],
  read?: SharedFact['read'],
): SharedFact => ({
  ruleId,
  basis,
  field,
  label,
  isSame,
  ...(read === undefined ? {} : { read }),
});

export const SHARED_FACTS: SharedFact[] = [
  fact(
    'party-names',
    LETTER_OF_CREDIT_BASIS,
    'exporterName',
    'Exporter',
    isSameCompany,
  ),
  fact(
    'party-names',
    LETTER_OF_CREDIT_BASIS,
    'importerName',
    'Importer',
    isSameCompany,
    readConsignee,
  ),
  fact(
    'reference-numbers',
    LETTER_OF_CREDIT_BASIS,
    'invoiceNumber',
    'Invoice number',
    isSameText,
    readInvoiceNumber,
  ),
  fact(
    'reference-numbers',
    LETTER_OF_CREDIT_BASIS,
    'contractNumber',
    'Contract number',
    isSameText,
  ),
  fact(
    'reference-numbers',
    LETTER_OF_CREDIT_BASIS,
    'letterOfCreditNumber',
    'Letter of credit number',
    isSameText,
  ),
  fact(
    'party-names',
    LETTER_OF_CREDIT_BASIS,
    'exporterCountry',
    'Exporting country',
    isIdentical,
  ),
  fact('currency', CUSTOMS_BASIS, 'currency', 'Currency', isIdentical),
  fact(
    'total-amount',
    CUSTOMS_BASIS,
    'totalAmount',
    'Total amount',
    isSameNumber,
  ),
  fact(
    'charges-and-fob',
    CUSTOMS_BASIS,
    'freightAmount',
    'Freight',
    isSameNumber,
  ),
  fact(
    'charges-and-fob',
    CUSTOMS_BASIS,
    'insuranceAmount',
    'Insurance',
    isSameNumber,
  ),
  fact(
    'charges-and-fob',
    'RCEP Annex 3B',
    'fobAmount',
    'FOB value',
    isSameNumber,
  ),
  fact(
    'package-count',
    CUSTOMS_BASIS,
    'packageCount',
    'Number of packages',
    isIdentical,
  ),
  fact('weights', CUSTOMS_BASIS, 'grossWeightKg', 'Gross weight', isSameWeight),
  fact('weights', CUSTOMS_BASIS, 'netWeightKg', 'Net weight', isSameWeight),
  fact('volume', COMMON_PRACTICE, 'volumeCbm', 'Volume', isSameVolume),
  fact(
    'delivery-terms',
    CUSTOMS_BASIS,
    'incotermCode',
    'Delivery term',
    isIdentical,
    readDeclarationTerm,
  ),
  fact(
    'delivery-terms',
    LETTER_OF_CREDIT_BASIS,
    'incotermPlace',
    'Delivery place',
    isSamePlace,
  ),
  fact(
    'route',
    LETTER_OF_CREDIT_BASIS,
    'portOfLoading',
    'Port of loading',
    isSamePlace,
  ),
  fact(
    'route',
    LETTER_OF_CREDIT_BASIS,
    'portOfDischarge',
    'Port of discharge',
    isSamePlace,
  ),
  fact(
    'route',
    LETTER_OF_CREDIT_BASIS,
    'vesselOrFlight',
    'Vessel or flight',
    isSameVessel,
  ),
  fact(
    'route',
    LETTER_OF_CREDIT_BASIS,
    'departureDate',
    'Departure date',
    isIdentical,
  ),
  fact(
    'route',
    LETTER_OF_CREDIT_BASIS,
    'transportMode',
    'Transport mode',
    isIdentical,
  ),
  fact(
    'route',
    CUSTOMS_BASIS,
    'destinationCountry',
    'Destination country',
    isIdentical,
  ),
  fact(
    'shipping-marks',
    LETTER_OF_CREDIT_BASIS,
    'shippingMarks',
    'Shipping marks',
    isSameText,
  ),
];

const readFact = (
  document: TradeDocument,
  { field, read }: SharedFact,
): string | undefined => {
  if (read !== undefined) return read(document);
  const value = document[field];
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : undefined;
};

const presentFact = (
  documents: TradeDocument[],
  sharedFact: SharedFact,
): Presented[] =>
  documents.flatMap((document) => {
    const value = readFact(document, sharedFact);
    return value === undefined ? [] : [{ document: document.kind, value }];
  });

export const checkSharedFacts =
  (ruleId: string) =>
  (documents: TradeDocument[]): RuleFinding[] =>
    SHARED_FACTS.filter((sharedFact) => sharedFact.ruleId === ruleId).flatMap(
      (sharedFact) =>
        findDisagreement(
          sharedFact.label,
          sharedFact.field,
          presentFact(documents, sharedFact),
          sharedFact.isSame,
        ).map((finding) => ({ ...finding, basis: sharedFact.basis })),
    );

export const findSingleSourceFields = (
  documents: TradeDocument[],
): UncheckedField[] =>
  SHARED_FACTS.flatMap((sharedFact) => {
    const presented = presentFact(documents, sharedFact);
    const only = presented[0];
    return presented.length === 1 && only !== undefined
      ? [
          {
            document: only.document,
            field: sharedFact.field,
            reason: 'Only this document shows it',
          },
        ]
      : [];
  });

const READ_BY_EYE: [keyof TradeDocument, string][] = [
  [
    'exporterAddress',
    'Addresses may be written differently (UCP 600 art. 14(j))',
  ],
  [
    'importerAddress',
    'Addresses may be written differently (UCP 600 art. 14(j))',
  ],
  ['paymentTerms', 'No other document repeats the payment terms'],
  ['tradeAgreement', 'No other document names the agreement'],
];

const LINE_READ_BY_EYE: [keyof TradeDocument['lines'][number], string][] = [
  [
    'description',
    'Only checked for sharing a word, because general wording is allowed',
  ],
  ['originCriterion', 'The papers do not show how the goods were made'],
];

// A silent gap reads as a pass, so every field the rules cannot judge is named.
export const findReadByEyeFields = (
  documents: TradeDocument[],
): UncheckedField[] =>
  documents.flatMap((document) => [
    ...READ_BY_EYE.filter(([field]) => document[field] !== undefined).map(
      ([field, reason]) => ({ document: document.kind, field, reason }),
    ),
    ...(document.kind === 'commercialInvoice' ||
    document.documentNumber === undefined
      ? []
      : [
          {
            document: document.kind,
            field: 'documentNumber',
            reason: 'No other document repeats this number',
          },
        ]),
    ...LINE_READ_BY_EYE.filter(([field]) =>
      document.lines.some((line) => line[field] !== undefined),
    ).map(([field, reason]) => ({
      document: document.kind,
      field: `lines.${field}`,
      reason,
    })),
    ...(document.packages.length === 0
      ? []
      : [
          {
            document: document.kind,
            field: 'packages.packageType',
            reason: 'No other document repeats the package type',
          },
        ]),
  ]);
