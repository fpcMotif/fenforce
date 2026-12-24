import type { TradeDocument } from '../../index';
import type { DocumentSet } from './document-sets';

export type PlantedError = {
  name: string;
  document: TradeDocument['kind'];
  field: string;
  mistake: string;
  documentSet: DocumentSet;
};

type Mistake = { name: string; value: unknown };
type Path = (string | number)[];

const shiftDate = (value: string, days: number) => {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const changeDigit = (value: string, index: number) =>
  `${value.slice(0, index)}${(Number(value[index]) + 1) % 10}${value.slice(index + 1)}`;

const DECIMAL = /^\d+(\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const CHOICES: Record<string, [string, string]> = {
  incotermCode: ['CPT', 'CIP'],
  transportMode: ['rail', 'road'],
  hsEdition: ['2028', '2022'],
  originCriterion: ['WO', 'PE'],
  currency: ['CNY', 'GBP'],
  exporterCountry: ['KR', 'JP'],
  destinationCountry: ['NZ', 'FR'],
  originCountry: ['KR', 'JP'],
};

const stringMistakes = (field: string, value: string): Mistake[] => {
  const choices = CHOICES[field];
  if (choices !== undefined)
    return [
      {
        name: 'wrong choice',
        value: value === choices[0] ? choices[1] : choices[0],
      },
    ];
  if (field === 'hsCode')
    return [
      { name: 'wrong subheading digit', value: changeDigit(value, 5) },
      { name: 'wrong last digit', value: changeDigit(value, value.length - 1) },
    ];
  if (DATE.test(value))
    return [
      { name: 'one day late', value: shiftDate(value, 1) },
      { name: 'one month late', value: shiftDate(value, 30) },
    ];
  if (DECIMAL.test(value))
    return [
      { name: 'one digit wrong', value: changeDigit(value, 0) },
      { name: 'decimal point slipped', value: `${value.replace('.', '')}0` },
    ];
  return [{ name: 'other wording', value: `${value.slice(0, -2)}ZQ` }];
};

const mistakesFor = (field: string, value: unknown): Mistake[] => {
  const omitted = { name: 'left out', value: undefined };
  if (typeof value === 'number')
    return [{ name: 'off by one', value: value + 1 }, omitted];
  return typeof value === 'string'
    ? [...stringMistakes(field, value), omitted]
    : [];
};

const listLeaves = (value: unknown, path: Path = []): [Path, unknown][] => {
  if (Array.isArray(value))
    return value.flatMap((item, index) => listLeaves(item, [...path, index]));
  if (typeof value === 'object' && value !== null)
    return Object.entries(value).flatMap(([key, item]) =>
      listLeaves(item, [...path, key]),
    );
  return value === undefined ? [] : [[path, value]];
};

const replaceAt = (target: unknown, path: Path, value: unknown): unknown => {
  const [key, ...rest] = path;
  if (key === undefined) return value;
  if (Array.isArray(target))
    return target.map((item, index) =>
      index === key ? replaceAt(item, rest, value) : item,
    );
  const record = target as Record<string, unknown>;
  return { ...record, [key]: replaceAt(record[key], rest, value) };
};

const fieldName = (path: Path) =>
  path.filter((part) => typeof part === 'string').join('.');

// Package groups are measured on the factory floor and cannot be left blank by the schema.
const isPossible = (path: Path, mistake: Mistake) =>
  path[0] !== 'kind' &&
  !(path[0] === 'packages' && mistake.value === undefined);

// Mistakes are derived from field types, not from the rules, so the misses stay visible.
export const plantErrors = (documentSet: DocumentSet): PlantedError[] =>
  documentSet.documents.flatMap((document, documentIndex) =>
    listLeaves(document).flatMap(([path, value]) =>
      mistakesFor(String(path.at(-1)), value)
        .filter((mistake) => isPossible(path, mistake))
        .map((mistake) => ({
          name: `${documentSet.name}: ${document.kind} ${path.join('.')} ${mistake.name}`,
          document: document.kind,
          field: fieldName(path),
          mistake: mistake.name,
          documentSet: {
            ...documentSet,
            documents: documentSet.documents.map((other, index) =>
              index === documentIndex
                ? (replaceAt(document, path, mistake.value) as TradeDocument)
                : other,
            ),
          },
        })),
    ),
  );
