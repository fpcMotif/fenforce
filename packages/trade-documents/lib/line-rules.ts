import { formatDecimal, parseDecimal, sumDecimals } from './decimal';
import {
  DOCUMENT_TITLES,
  findDisagreement,
  type Presented,
  type RuleFinding,
  type UncheckedField,
} from './finding';
import { hsSubheading, normalizeUnit, sharesWord } from './normalize';
import type { DocumentLine, TradeDocument } from './schema';
import { isSameWeight } from './shared-fact-rules';

type LineKey = 'itemCode' | 'hsCode';
type LineGroup = Map<string, DocumentLine[]>;
type LineField = 'quantity' | 'amount' | 'netWeightKg';

const canGroupBy = (documents: TradeDocument[], key: LineKey) =>
  documents.every(({ lines }) =>
    lines.every((line) => line[key] !== undefined),
  );

const groupLines = (lines: DocumentLine[], key: LineKey): LineGroup => {
  const groups: LineGroup = new Map();
  for (const line of lines) {
    const value = line[key];
    if (value === undefined) continue;
    const groupKey = key === 'hsCode' ? hsSubheading(value) : value;
    groups.set(groupKey, [...(groups.get(groupKey) ?? []), line]);
  }
  return groups;
};

const withLines = (documents: TradeDocument[]) =>
  documents.filter(({ lines }) => lines.length > 0);

type Comparison = { document: TradeDocument; key: LineKey; groups: LineGroup };

// Customs brokers merge lines that share a tariff code, so papers without item codes compare by code.
const comparisonsFor = (documents: TradeDocument[], key: LineKey) =>
  withLines(documents)
    .filter((document) => canGroupBy([document], key))
    .map(
      (document): Comparison => ({
        document,
        key,
        groups: groupLines(document.lines, key),
      }),
    );

const comparisonSets = (documents: TradeDocument[]): Comparison[][] => {
  const byItem = comparisonsFor(documents, 'itemCode');
  const byCode = comparisonsFor(documents, 'hsCode');
  const hasMergedPaper = byCode.some(
    ({ document }) => !canGroupBy([document], 'itemCode'),
  );
  return hasMergedPaper ? [byItem, byCode] : [byItem];
};

const groupKeys = (comparisons: Comparison[]) => [
  ...new Set(comparisons.flatMap(({ groups }) => [...groups.keys()])),
];

const describeItem = (key: LineKey, value: string) =>
  key === 'itemCode' ? `item ${value}` : `HS ${value}`;

const compareGroups = (
  documents: TradeDocument[],
  compare: (
    item: string,
    entries: { document: TradeDocument; lines: DocumentLine[] }[],
  ) => RuleFinding[],
): RuleFinding[] =>
  comparisonSets(documents).flatMap((comparisons) =>
    groupKeys(comparisons).flatMap((groupKey) =>
      compare(
        describeItem(comparisons[0]?.key ?? 'itemCode', groupKey),
        comparisons.flatMap(({ document, groups }) => {
          const lines = groups.get(groupKey);
          return lines === undefined ? [] : [{ document, lines }];
        }),
      ),
    ),
  );

export const checkSameItems = (documents: TradeDocument[]): RuleFinding[] =>
  comparisonSets(documents).flatMap((comparisons) =>
    groupKeys(comparisons).flatMap((groupKey) =>
      comparisons
        .filter(({ groups }) => !groups.has(groupKey))
        .map(
          ({ document, key }): RuleFinding => ({
            severity: 'error',
            field: `lines.${key}`,
            item: describeItem(key, groupKey),
            message: `The ${DOCUMENT_TITLES[document.kind]} has no line for ${describeItem(key, groupKey)}, but another document does.`,
            values: [{ document: document.kind, value: 'missing' }],
          }),
        ),
    ),
  );

const sumField = (lines: DocumentLine[], field: LineField) => {
  const values = lines.map((line) => line[field]);
  return values.every((value) => value !== undefined)
    ? formatDecimal(sumDecimals(values.map(parseDecimal)))
    : undefined;
};

const presentLines = (
  entries: { document: TradeDocument; lines: DocumentLine[] }[],
  read: (lines: DocumentLine[]) => string | undefined,
): Presented[] =>
  entries.flatMap(({ document, lines }) => {
    const value = read(lines);
    return value === undefined ? [] : [{ document: document.kind, value }];
  });

const readDistinct = (
  lines: DocumentLine[],
  read: (line: DocumentLine) => string | undefined,
) => {
  const values = lines.map(read);
  return values.every((value) => value !== undefined)
    ? [...new Set(values)].toSorted().join(' + ')
    : undefined;
};

const isIdentical = (first: string, second: string) => first === second;

export const checkLineQuantities = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'Quantity',
      'lines.quantity',
      presentLines(entries, (lines) => sumField(lines, 'quantity')),
      isIdentical,
      item,
    ),
  );

export const checkLineUnits = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'Unit',
      'lines.unit',
      presentLines(entries, (lines) =>
        readDistinct(lines, ({ unit }) =>
          unit === undefined ? undefined : normalizeUnit(unit),
        ),
      ),
      isIdentical,
      item,
    ),
  );

export const checkLineAmounts = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'Amount',
      'lines.amount',
      presentLines(entries, (lines) => sumField(lines, 'amount')),
      isIdentical,
      item,
    ),
  );

export const checkLineWeights = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'Net weight',
      'lines.netWeightKg',
      presentLines(entries, (lines) => sumField(lines, 'netWeightKg')),
      isSameWeight,
      item,
    ),
  );

export const checkLineOrigins = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'Country of origin',
      'lines.originCountry',
      presentLines(entries, (lines) =>
        readDistinct(lines, ({ originCountry }) => originCountry),
      ),
      isIdentical,
      item,
    ),
  );

// Importing and exporting tariffs share only the first six digits.
export const checkLineCodes = (documents: TradeDocument[]) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      'HS code',
      'lines.hsCode',
      presentLines(entries, (lines) =>
        readDistinct(lines, ({ hsCode }) =>
          hsCode === undefined ? undefined : hsSubheading(hsCode),
        ),
      ),
      isIdentical,
      item,
    ),
  );

const checkDescriptionField = (
  documents: TradeDocument[],
  field: 'description' | 'descriptionZh',
  isSame: (first: string, second: string) => boolean,
) =>
  compareGroups(documents, (item, entries) =>
    findDisagreement(
      field === 'description' ? 'Description' : 'Chinese description',
      `lines.${field}`,
      presentLines(entries, (lines) =>
        readDistinct(lines, (line) => line[field]),
      ),
      isSame,
      item,
    ).map((finding): RuleFinding => ({ ...finding, severity: 'warning' })),
  );

export const checkLineDescriptions = (documents: TradeDocument[]) => [
  ...checkDescriptionField(documents, 'description', sharesWord),
  ...checkDescriptionField(documents, 'descriptionZh', isIdentical),
];

export const findUncomparedLines = (
  documents: TradeDocument[],
): UncheckedField[] => {
  const listed = withLines(documents);
  return listed.flatMap((document): UncheckedField[] => {
    const isComparable = (['itemCode', 'hsCode'] as const).some(
      (key) =>
        canGroupBy([document], key) &&
        listed.some((other) => other !== document && canGroupBy([other], key)),
    );
    return isComparable
      ? []
      : [
          {
            document: document.kind,
            field: 'lines',
            reason:
              'Its lines have no item codes or HS codes shared with another document',
          },
        ];
  });
};
