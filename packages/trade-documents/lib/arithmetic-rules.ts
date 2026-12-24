import {
  currencyDigits,
  cubicMetres,
  formatDecimal,
  lineAmount,
  multiplyDecimals,
  parseDecimal,
  sumDecimals,
  type Decimal,
} from './decimal';
import { DOCUMENT_TITLES, type RuleFinding } from './finding';
import type { DocumentLine, TradeDocument } from './schema';
import { isSameWeight } from './shared-fact-rules';

const mismatch = (
  document: TradeDocument,
  field: string,
  label: string,
  printed: string,
  calculated: string,
  item?: string,
): RuleFinding => ({
  severity: 'error',
  field,
  message: `The ${DOCUMENT_TITLES[document.kind]} prints ${label} ${printed}${item === undefined ? '' : ` for item ${item}`}, but its own figures give ${calculated}.`,
  values: [{ document: document.kind, value: printed }],
  likelyWrong: document.kind,
  ...(item === undefined ? {} : { item }),
});

const checkLineProduct = (
  document: TradeDocument,
  line: DocumentLine,
  index: number,
): RuleFinding[] => {
  const { quantity, unitPrice, amount } = line;
  if (
    document.currency === undefined ||
    quantity === undefined ||
    unitPrice === undefined ||
    amount === undefined
  )
    return [];
  const calculated = lineAmount(quantity, unitPrice, document.currency);
  return calculated === parseDecimal(amount)
    ? []
    : [
        mismatch(
          document,
          'lines.amount',
          'amount',
          amount,
          formatDecimal(calculated, currencyDigits(document.currency)),
          line.itemCode ?? String(index + 1),
        ),
      ];
};

export const checkLineProducts = (documents: TradeDocument[]) =>
  documents.flatMap((document) =>
    document.lines.flatMap((line, index) =>
      checkLineProduct(document, line, index),
    ),
  );

const sumLines = (
  lines: DocumentLine[],
  field: 'amount' | 'netWeightKg',
): Decimal | undefined => {
  const values = lines.map((line) => line[field]);
  return values.length > 0 && values.every((value) => value !== undefined)
    ? sumDecimals(values.map(parseDecimal))
    : undefined;
};

export const checkAmountTotals = (documents: TradeDocument[]) =>
  documents.flatMap((document): RuleFinding[] => {
    const calculated = sumLines(document.lines, 'amount');
    return document.totalAmount === undefined ||
      calculated === undefined ||
      calculated === parseDecimal(document.totalAmount)
      ? []
      : [
          mismatch(
            document,
            'totalAmount',
            'total',
            document.totalAmount,
            formatDecimal(calculated),
          ),
        ];
  });

type PackageGroup = TradeDocument['packages'][number];

const sumPackages = (
  packages: PackageGroup[],
  read: (group: PackageGroup) => Decimal,
) => sumDecimals(packages.map((group) => read(group) * BigInt(group.count)));

const checkWeightTotal = (
  document: TradeDocument,
  field: 'netWeightKg' | 'grossWeightKg',
  label: string,
  calculated: Decimal | undefined,
): RuleFinding[] => {
  const printed = document[field];
  return printed === undefined ||
    calculated === undefined ||
    isSameWeight(printed, formatDecimal(calculated))
    ? []
    : [mismatch(document, field, label, printed, formatDecimal(calculated))];
};

const checkPackageCount = (document: TradeDocument): RuleFinding[] => {
  const counted = document.packages.reduce((sum, { count }) => sum + count, 0);
  return document.packageCount === undefined ||
    document.packageCount === counted
    ? []
    : [
        mismatch(
          document,
          'packageCount',
          'package count',
          String(document.packageCount),
          String(counted),
        ),
      ];
};

const checkVolume = (document: TradeDocument): RuleFinding[] => {
  if (document.volumeCbm === undefined) return [];
  const calculated = sumDecimals(
    document.packages.map(({ lengthCm, widthCm, heightCm, count }) =>
      cubicMetres(lengthCm, widthCm, heightCm, count),
    ),
  );
  const difference = parseDecimal(document.volumeCbm) - calculated;
  const tolerance = parseDecimal('0.1');
  return difference < tolerance && difference > -tolerance
    ? []
    : [
        mismatch(
          document,
          'volumeCbm',
          'volume',
          document.volumeCbm,
          formatDecimal(calculated),
        ),
      ];
};

export const checkPackageTotals = (documents: TradeDocument[]) =>
  documents.flatMap((document) => {
    const lineNet = checkWeightTotal(
      document,
      'netWeightKg',
      'net weight',
      sumLines(document.lines, 'netWeightKg'),
    );
    if (document.packages.length === 0) return lineNet;
    return [
      ...lineNet,
      ...checkPackageCount(document),
      ...checkVolume(document),
      ...checkWeightTotal(
        document,
        'grossWeightKg',
        'gross weight',
        sumPackages(document.packages, ({ grossWeightKg }) =>
          parseDecimal(grossWeightKg),
        ),
      ),
    ];
  });

const packedByItem = (
  packages: PackageGroup[],
  field: 'quantity' | 'netWeightKg',
) => {
  const totals = new Map<string, Decimal>();
  for (const { count, contents } of packages)
    for (const content of contents)
      totals.set(
        content.itemCode,
        (totals.get(content.itemCode) ?? 0n) +
          parseDecimal(content[field]) * BigInt(count),
      );
  return totals;
};

const listedByItem = (
  lines: DocumentLine[],
  field: 'quantity' | 'netWeightKg',
) => {
  const totals = new Map<string, Decimal>();
  for (const { itemCode, [field]: value } of lines)
    if (itemCode !== undefined && value !== undefined)
      totals.set(itemCode, (totals.get(itemCode) ?? 0n) + parseDecimal(value));
  return totals;
};

const comparePacked = (
  document: TradeDocument,
  field: 'quantity' | 'netWeightKg',
): RuleFinding[] => {
  const packed = packedByItem(document.packages, field);
  const listed = listedByItem(document.lines, field);
  return [...new Set([...packed.keys(), ...listed.keys()])].flatMap((item) => {
    const packedTotal = formatDecimal(packed.get(item) ?? 0n);
    const listedTotal = formatDecimal(listed.get(item) ?? 0n);
    const isSame =
      field === 'quantity'
        ? packedTotal === listedTotal
        : isSameWeight(packedTotal, listedTotal);
    return isSame
      ? []
      : [
          mismatch(
            document,
            `lines.${field}`,
            field === 'quantity' ? 'quantity' : 'net weight',
            listedTotal,
            `${packedTotal} inside the packages`,
            item,
          ),
        ];
  });
};

export const checkPackedContents = (documents: TradeDocument[]) =>
  documents
    .filter(({ packages, lines }) => packages.length > 0 && lines.length > 0)
    .flatMap((document) => [
      ...comparePacked(document, 'quantity'),
      ...comparePacked(document, 'netWeightKg'),
    ]);

const isOverweight = ({ contents, grossWeightKg }: PackageGroup) =>
  sumDecimals(contents.map(({ netWeightKg }) => parseDecimal(netWeightKg))) >
  parseDecimal(grossWeightKg);

export const checkGrossOverNet = (documents: TradeDocument[]) =>
  documents.flatMap((document): RuleFinding[] => {
    const { netWeightKg, grossWeightKg } = document;
    const isTotalWrong =
      netWeightKg !== undefined &&
      grossWeightKg !== undefined &&
      parseDecimal(netWeightKg) > parseDecimal(grossWeightKg);
    return isTotalWrong || document.packages.some(isOverweight)
      ? [
          {
            severity: 'error',
            field: 'grossWeightKg',
            message: `The ${DOCUMENT_TITLES[document.kind]} shows goods heavier than the goods with their packaging.`,
            values: [
              {
                document: document.kind,
                value: grossWeightKg ?? 'per package',
              },
            ],
            likelyWrong: document.kind,
          },
        ]
      : [];
  });

const FOB_DEDUCTIONS: Partial<
  Record<
    NonNullable<TradeDocument['incotermCode']>,
    ('freightAmount' | 'insuranceAmount')[]
  >
> = {
  FCA: [],
  FOB: [],
  CFR: ['freightAmount'],
  CPT: ['freightAmount'],
  CIF: ['freightAmount', 'insuranceAmount'],
  CIP: ['freightAmount', 'insuranceAmount'],
};

// EXW and the D terms leave inland or import costs unstated, so no FOB value can be derived.
export const fobAmount = (
  document: Pick<
    TradeDocument,
    'incotermCode' | 'totalAmount' | 'freightAmount' | 'insuranceAmount'
  >,
): Decimal | undefined => {
  const deductions =
    document.incotermCode === undefined
      ? undefined
      : FOB_DEDUCTIONS[document.incotermCode];
  if (deductions === undefined || document.totalAmount === undefined)
    return undefined;
  const charges = deductions.map((field) => document[field]);
  if (!charges.every((charge) => charge !== undefined)) return undefined;
  const value =
    parseDecimal(document.totalAmount) - sumDecimals(charges.map(parseDecimal));
  return value > 0n ? value : undefined;
};

const needsCharges = ({ incotermCode }: TradeDocument) =>
  incotermCode !== undefined && (FOB_DEDUCTIONS[incotermCode]?.length ?? 0) > 0;

const checkStatedCharges = (documents: TradeDocument[]): RuleFinding[] =>
  documents
    .filter(
      (document) =>
        (document.kind === 'commercialInvoice' ||
          document.kind === 'customsDeclaration') &&
        document.totalAmount !== undefined &&
        needsCharges(document) &&
        fobAmount(document) === undefined,
    )
    .map((document) => ({
      // Only the declaration form demands the charges; an invoice may keep them inside the price.
      severity: document.kind === 'customsDeclaration' ? 'error' : 'warning',
      field: 'freightAmount',
      message: `The ${DOCUMENT_TITLES[document.kind]} is priced ${document.incotermCode} but does not show usable freight or insurance figures, so the FOB value cannot be worked out.`,
      values: [
        { document: document.kind, value: document.freightAmount ?? 'missing' },
      ],
    }));

const checkStatedFob = (documents: TradeDocument[]): RuleFinding[] => {
  const invoice = documents.find(({ kind }) => kind === 'commercialInvoice');
  const calculated = invoice === undefined ? undefined : fobAmount(invoice);
  if (calculated === undefined) return [];
  return documents.flatMap((document) =>
    document.fobAmount === undefined ||
    parseDecimal(document.fobAmount) === calculated
      ? []
      : [
          {
            severity: 'error',
            field: 'fobAmount',
            message: `The ${DOCUMENT_TITLES[document.kind]} gives an FOB value of ${document.fobAmount}, but the invoice works out to ${formatDecimal(calculated)}.`,
            values: [
              { document: document.kind, value: document.fobAmount },
              {
                document: 'commercialInvoice',
                value: formatDecimal(calculated),
              },
            ],
          },
        ],
  );
};

export const checkFobValue = (documents: TradeDocument[]) => [
  ...checkStatedCharges(documents),
  ...checkStatedFob(documents),
];

export const packageTotal = (
  packages: PackageGroup[],
  field: 'grossWeightKg' | 'netWeightKg',
): Decimal =>
  sumPackages(packages, ({ grossWeightKg, contents }) =>
    field === 'grossWeightKg'
      ? parseDecimal(grossWeightKg)
      : sumDecimals(
          contents.map(({ netWeightKg }) => parseDecimal(netWeightKg)),
        ),
  );

export const percentageOf = (value: Decimal, percent: number): Decimal =>
  multiplyDecimals(value, parseDecimal(percent.toFixed(2))) / 100n;
