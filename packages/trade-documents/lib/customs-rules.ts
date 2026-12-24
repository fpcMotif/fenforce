import { formatDecimal, parseDecimal } from './decimal';
import { percentageOf } from './arithmetic-rules';
import { DOCUMENT_TITLES, type RuleFinding } from './finding';
import {
  hsDigits,
  hsSubheading,
  includesAllWords,
  normalizeCompany,
  normalizeText,
} from './normalize';
import type { CheckRequest, DocumentKind, TradeDocument } from './schema';

const finding = (
  document: DocumentKind,
  field: string,
  value: string,
  message: string,
  severity: RuleFinding['severity'] = 'error',
): RuleFinding => ({
  severity,
  field,
  message,
  values: [{ document, value }],
});

const DECLARATION_DIGITS = 10;

export const checkCodeFormat = (documents: TradeDocument[]): RuleFinding[] =>
  documents.flatMap((document) =>
    document.lines.flatMap(({ hsCode, itemCode }) => {
      if (hsCode === undefined) return [];
      const digits = hsDigits(hsCode);
      const chapter = Number(digits.slice(0, 2));
      // The Harmonized System keeps chapter 77 empty and gives 98 and 99 to national use.
      if (chapter === 0 || chapter === 77 || chapter > 97)
        return [
          finding(
            document.kind,
            'lines.hsCode',
            hsCode,
            `HS code ${hsCode} on the ${DOCUMENT_TITLES[document.kind]} is in a chapter that holds no traded goods.`,
          ),
        ];
      const needsFullCode =
        document.kind === 'customsDeclaration' &&
        document.exporterCountry === 'CN';
      return needsFullCode && digits.length !== DECLARATION_DIGITS
        ? [
            finding(
              document.kind,
              'lines.hsCode',
              hsCode,
              `A Chinese export declaration needs a ${DECLARATION_DIGITS}-digit code, but ${itemCode ?? 'a line'} has ${hsCode}.`,
            ),
          ]
        : [];
    }),
  );

export const checkClassificationHistory = (
  documents: TradeDocument[],
  { knownClassifications }: CheckRequest,
): RuleFinding[] =>
  documents.flatMap((document) =>
    document.lines.flatMap(({ itemCode, hsCode }) => {
      const known = knownClassifications.find(
        (classification) => classification.itemCode === itemCode,
      );
      if (known === undefined || hsCode === undefined) return [];
      // An invoice may carry the buyer's national digits, so only the declaration is held to all ten.
      const read =
        document.kind === 'customsDeclaration' ? hsDigits : hsSubheading;
      return read(hsCode) === read(known.hsCode)
        ? []
        : [
            {
              ...finding(
                document.kind,
                'lines.hsCode',
                hsCode,
                `Item ${itemCode} was cleared before under ${known.hsCode}, but the ${DOCUMENT_TITLES[document.kind]} uses ${hsCode}.`,
              ),
              item: `item ${itemCode}`,
            },
          ];
    }),
  );

const HS_2028_START = '2028-01-01';

export const checkCodeEdition = (documents: TradeDocument[]): RuleFinding[] => {
  const departure = documents.find(
    ({ departureDate }) => departureDate !== undefined,
  )?.departureDate;
  if (departure === undefined) return [];
  const expected = departure >= HS_2028_START ? '2028' : '2022';
  return documents.flatMap((document) =>
    document.hsEdition === undefined || document.hsEdition === expected
      ? []
      : [
          finding(
            document.kind,
            'hsEdition',
            document.hsEdition,
            `The ${DOCUMENT_TITLES[document.kind]} uses HS ${document.hsEdition} codes, but goods leaving on ${departure} fall under HS ${expected}.`,
            'warning',
          ),
        ],
  );
};

export const checkOriginCertificate = (
  documents: TradeDocument[],
): RuleFinding[] => {
  const certificate = documents.find(
    ({ kind }) => kind === 'certificateOfOrigin',
  );
  if (certificate === undefined) return [];
  const usesValueContent = certificate.lines.some(
    ({ originCriterion }) => originCriterion === 'RVC',
  );
  const foreignLines = certificate.lines.filter(
    ({ originCountry }) =>
      originCountry !== undefined &&
      certificate.exporterCountry !== undefined &&
      originCountry !== certificate.exporterCountry,
  );
  return [
    ...(usesValueContent && certificate.fobAmount === undefined
      ? [
          finding(
            certificate.kind,
            'fobAmount',
            'missing',
            'Origin is claimed by regional value content, so the certificate must show the FOB value.',
          ),
        ]
      : []),
    ...foreignLines.map(({ itemCode, originCountry }) =>
      finding(
        certificate.kind,
        'lines.originCountry',
        originCountry ?? '',
        `The certificate lists ${itemCode ?? 'a line'} as made in ${originCountry}, not in the exporting country ${certificate.exporterCountry}. Ask the issuing body before claiming a tariff preference.`,
        'warning',
      ),
    ),
  ];
};

const WATER_ONLY_TERMS = new Set(['FAS', 'FOB', 'CFR', 'CIF']);

export const checkTermAndTransport = (
  documents: TradeDocument[],
): RuleFinding[] => {
  const transportMode = documents.find(
    (document) => document.transportMode !== undefined,
  )?.transportMode;
  if (transportMode === undefined || transportMode === 'sea') return [];
  return documents.flatMap((document) =>
    // The Chinese form has no FCA code, so FOB on it is right for air freight.
    document.kind === 'customsDeclaration' ||
    document.incotermCode === undefined ||
    !WATER_ONLY_TERMS.has(document.incotermCode)
      ? []
      : [
          finding(
            document.kind,
            'incotermCode',
            document.incotermCode,
            `${document.incotermCode} is a sea and inland waterway term, but these goods travel by ${transportMode}.`,
            'warning',
          ),
        ],
  );
};

const ISSUED_BEFORE_DEPARTURE = new Set<DocumentKind>([
  'commercialInvoice',
  'packingList',
  'customsDeclaration',
]);

export const checkDateOrder = (documents: TradeDocument[]): RuleFinding[] => {
  const departure = documents.find(
    ({ departureDate }) => departureDate !== undefined,
  )?.departureDate;
  return documents.flatMap((document) =>
    ISSUED_BEFORE_DEPARTURE.has(document.kind) &&
    document.issueDate !== undefined &&
    departure !== undefined &&
    document.issueDate > departure
      ? [
          finding(
            document.kind,
            'issueDate',
            document.issueDate,
            `The ${DOCUMENT_TITLES[document.kind]} is dated ${document.issueDate}, after the goods left on ${departure}.`,
            'warning',
          ),
        ]
      : [],
  );
};

type RequiredField = Exclude<keyof TradeDocument, 'kind' | 'packages'>;
type RequiredLineField = keyof TradeDocument['lines'][number];

const REQUIRED_FIELDS: Record<DocumentKind, RequiredField[]> = {
  commercialInvoice: [
    'documentNumber',
    'issueDate',
    'exporterName',
    'exporterAddress',
    'importerName',
    'importerAddress',
    'currency',
    'totalAmount',
    'incotermCode',
    'incotermPlace',
    'lines',
  ],
  packingList: [
    'issueDate',
    'exporterName',
    'importerName',
    'invoiceNumber',
    'packageCount',
    'netWeightKg',
    'grossWeightKg',
    'shippingMarks',
    'lines',
  ],
  customsDeclaration: [
    'exporterName',
    'contractNumber',
    'incotermCode',
    'currency',
    'totalAmount',
    'packageCount',
    'netWeightKg',
    'grossWeightKg',
    'destinationCountry',
    'shippingMarks',
    'lines',
  ],
  certificateOfOrigin: [
    'exporterName',
    'exporterAddress',
    'importerName',
    'importerAddress',
    'invoiceNumber',
    'departureDate',
    'vesselOrFlight',
    'portOfDischarge',
    'lines',
  ],
  billOfLading: [
    'documentNumber',
    'exporterName',
    'importerName',
    'vesselOrFlight',
    'portOfLoading',
    'portOfDischarge',
    'departureDate',
    'packageCount',
    'grossWeightKg',
  ],
};

const REQUIRED_LINE_FIELDS: Record<DocumentKind, RequiredLineField[]> = {
  commercialInvoice: [
    'description',
    'quantity',
    'unit',
    'unitPrice',
    'amount',
    'originCountry',
  ],
  packingList: ['description', 'quantity', 'unit'],
  customsDeclaration: [
    'description',
    'hsCode',
    'quantity',
    'unit',
    'unitPrice',
    'amount',
    'originCountry',
  ],
  certificateOfOrigin: [
    'description',
    'hsCode',
    'quantity',
    'unit',
    'originCriterion',
    'originCountry',
  ],
  billOfLading: [],
};

const isBlank = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.length === 0);

export const checkRequiredFields = (
  documents: TradeDocument[],
): RuleFinding[] =>
  documents.flatMap((document) => [
    ...REQUIRED_FIELDS[document.kind]
      .filter((field) => isBlank(document[field]))
      .map((field) =>
        finding(
          document.kind,
          field,
          'missing',
          `The ${DOCUMENT_TITLES[document.kind]} is missing ${field}.`,
        ),
      ),
    ...document.lines.flatMap((line, index) =>
      REQUIRED_LINE_FIELDS[document.kind]
        .filter((field) => isBlank(line[field]))
        .map((field) =>
          finding(
            document.kind,
            `lines.${field}`,
            'missing',
            `Line ${line.itemCode ?? index + 1} of the ${DOCUMENT_TITLES[document.kind]} is missing ${field}.`,
          ),
        ),
    ),
  ]);

export const checkDocumentSet = (
  documents: TradeDocument[],
  { requiredDocuments }: CheckRequest,
): RuleFinding[] => {
  const kinds = documents.map(({ kind }) => kind);
  const missing = requiredDocuments.filter((kind) => !kinds.includes(kind));
  const repeated = new Set(
    kinds.filter((kind, index) => kinds.indexOf(kind) !== index),
  );
  return [
    ...missing.map((kind) =>
      finding(
        kind,
        'kind',
        'missing',
        `The set has no ${DOCUMENT_TITLES[kind]}.`,
      ),
    ),
    ...[...repeated].map((kind) =>
      finding(
        kind,
        'kind',
        'repeated',
        `The set has more than one ${DOCUMENT_TITLES[kind]}. Check each version on its own.`,
      ),
    ),
  ];
};

const checkCreditInvoice = (
  invoice: TradeDocument,
  credit: NonNullable<CheckRequest['letterOfCredit']>,
): RuleFinding[] => {
  const report = (field: string, value: string, message: string) =>
    finding('commercialInvoice', field, value, message);
  const limit =
    parseDecimal(credit.amount) +
    percentageOf(parseDecimal(credit.amount), credit.amountTolerancePercent);
  const descriptions = invoice.lines
    .map(({ description }) => description ?? '')
    .join(' ');
  const checks: [boolean, () => RuleFinding][] = [
    [
      invoice.currency !== undefined && invoice.currency !== credit.currency,
      () =>
        report(
          'currency',
          invoice.currency ?? '',
          `The credit is in ${credit.currency}, but the invoice is in ${invoice.currency}.`,
        ),
    ],
    [
      invoice.totalAmount !== undefined &&
        parseDecimal(invoice.totalAmount) > limit,
      () =>
        report(
          'totalAmount',
          invoice.totalAmount ?? '',
          `The invoice total ${invoice.totalAmount} is more than the credit allows (${formatDecimal(limit)}).`,
        ),
    ],
    [
      invoice.exporterName !== undefined &&
        normalizeCompany(invoice.exporterName) !==
          normalizeCompany(credit.beneficiaryName),
      () =>
        report(
          'exporterName',
          invoice.exporterName ?? '',
          `The credit pays ${credit.beneficiaryName}, but the invoice is from ${invoice.exporterName}.`,
        ),
    ],
    [
      invoice.importerName !== undefined &&
        normalizeCompany(invoice.importerName) !==
          normalizeCompany(credit.applicantName),
      () =>
        report(
          'importerName',
          invoice.importerName ?? '',
          `The credit was opened by ${credit.applicantName}, but the invoice is made out to ${invoice.importerName}.`,
        ),
    ],
    [
      !includesAllWords(descriptions, credit.goodsDescription),
      () =>
        report(
          'lines.description',
          descriptions,
          `The invoice does not carry the credit's goods description "${credit.goodsDescription}".`,
        ),
    ],
  ];
  return checks.flatMap(([isWrong, build]) => (isWrong ? [build()] : []));
};

const checkCreditShipmentDate = (
  documents: TradeDocument[],
  latestShipmentDate: string,
): RuleFinding[] => {
  const late = documents.flatMap(({ kind, departureDate }) =>
    departureDate !== undefined && departureDate > latestShipmentDate
      ? [{ document: kind, value: departureDate }]
      : [],
  );
  const departures = [...new Set(late.map(({ value }) => value))].toSorted();
  return late.length === 0
    ? []
    : [
        {
          severity: 'error',
          field: 'departureDate',
          message: `The goods leave on ${departures.join(' or ')}, after the credit's last shipment date ${latestShipmentDate}.`,
          values: late,
        },
      ];
};

const checkCreditNumber = (
  documents: TradeDocument[],
  creditNumber: string,
): RuleFinding[] =>
  documents.flatMap(({ kind, letterOfCreditNumber }) =>
    letterOfCreditNumber === undefined ||
    normalizeText(letterOfCreditNumber) === normalizeText(creditNumber)
      ? []
      : [
          finding(
            kind,
            'letterOfCreditNumber',
            letterOfCreditNumber,
            `The ${DOCUMENT_TITLES[kind]} quotes credit ${letterOfCreditNumber}, but the credit is ${creditNumber}.`,
          ),
        ],
  );

export const checkLetterOfCredit = (
  documents: TradeDocument[],
  { letterOfCredit }: CheckRequest,
): RuleFinding[] => {
  if (letterOfCredit === undefined) return [];
  const invoice = documents.find(({ kind }) => kind === 'commercialInvoice');
  return [
    ...(invoice === undefined
      ? []
      : checkCreditInvoice(invoice, letterOfCredit)),
    ...checkCreditShipmentDate(documents, letterOfCredit.latestShipmentDate),
    ...checkCreditNumber(documents, letterOfCredit.number),
  ];
};
