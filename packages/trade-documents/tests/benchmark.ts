import type { TradeDocument } from '../index';
import {
  findFalseAlarms,
  HARMLESS_SETS,
  measureLeftOut,
  measureWrongValues,
} from './fixtures/measure';

type Round = { idea: string; rules: string[] };

const KEPT_ROUNDS: Round[] = [
  {
    idea: 'Compare company names, ignoring Ltd/Limited',
    rules: ['party-names'],
  },
  {
    idea: 'Compare invoice, contract and credit numbers',
    rules: ['reference-numbers'],
  },
  { idea: 'Compare currency and total', rules: ['currency', 'total-amount'] },
  { idea: 'Compare package counts', rules: ['package-count'] },
  {
    idea: 'Compare weights, allowing rounding',
    rules: ['weights', 'line-weights'],
  },
  {
    idea: 'Compare volume and shipping marks',
    rules: ['volume', 'shipping-marks'],
  },
  {
    idea: 'Compare delivery term, ports, vessel, date',
    rules: ['delivery-terms', 'route'],
  },
  {
    idea: 'Match items, quantities and units',
    rules: ['line-items', 'line-quantities', 'line-units'],
  },
  {
    idea: 'Match item amounts and descriptions',
    rules: ['line-amounts', 'line-descriptions'],
  },
  {
    idea: 'Match HS codes and origin per item',
    rules: ['line-hs-codes', 'line-origins'],
  },
  {
    idea: 'Redo the invoice arithmetic',
    rules: ['line-arithmetic', 'amount-totals'],
  },
  {
    idea: 'Add up what is inside the packages',
    rules: ['package-totals', 'packed-contents', 'gross-over-net'],
  },
  {
    idea: 'Work out FOB from CIF and origin rules',
    rules: ['charges-and-fob', 'fob-value', 'origin-certificate'],
  },
  {
    idea: 'Check HS format, 2028 edition, past codes',
    rules: ['hs-code-format', 'hs-edition', 'hs-code-history'],
  },
  {
    idea: 'Require the fields customs asks for',
    rules: ['required-fields', 'document-set'],
  },
  {
    idea: 'Check credit limits, dates and transport',
    rules: ['letter-of-credit', 'date-order', 'term-and-transport'],
  },
];

const readField =
  (field: 'exporterName' | 'grossWeightKg') => (document: TradeDocument) =>
    document[field] === undefined ? [] : [document[field]];
const readLines =
  (field: 'description' | 'hsCode') => (document: TradeDocument) => {
    const values = document.lines.flatMap((line) => line[field] ?? []);
    return values.length === 0 ? [] : [[...new Set(values)].toSorted().join()];
  };

const REJECTED_ROUNDS: {
  idea: string;
  read: (document: TradeDocument) => string[];
}[] = [
  {
    idea: 'Demand letter-for-letter company names',
    read: readField('exporterName'),
  },
  { idea: 'Demand identical gross weights', read: readField('grossWeightKg') },
  { idea: 'Demand identical goods wording', read: readLines('description') },
  { idea: 'Demand identical full HS codes', read: readLines('hsCode') },
];

const row = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`;

const harmless = HARMLESS_SETS.length;
console.log(
  row([
    'Round',
    'Idea',
    'Wrong values caught so far',
    'Blanks caught so far',
    'False alarms',
    'Result',
  ]),
);
console.log(row(['---', '---', '---', '---', '---', '---']));
let enabledRules: string[] = [];
let previous = 0;
let previousBlanks = 0;
for (const [index, { idea, rules }] of KEPT_ROUNDS.entries()) {
  enabledRules = [...enabledRules, ...rules];
  const { caught, planted } = measureWrongValues(enabledRules);
  const blanks = measureLeftOut(enabledRules);
  const falseAlarms = findFalseAlarms(enabledRules).length;
  console.log(
    row([
      index + 1,
      idea,
      `${caught} of ${planted} (+${caught - previous})`,
      `${blanks.caught} of ${blanks.planted} (+${blanks.caught - previousBlanks})`,
      `${falseAlarms} of ${harmless}`,
      'kept',
    ]),
  );
  previous = caught;
  previousBlanks = blanks.caught;
}
for (const [index, { idea, read }] of REJECTED_ROUNDS.entries()) {
  const falseAlarms = HARMLESS_SETS.filter(
    ({ documents }) => new Set(documents.flatMap(read)).size > 1,
  ).length;
  console.log(
    row([
      KEPT_ROUNDS.length + index + 1,
      idea,
      'not added',
      'not added',
      `${falseAlarms} of ${harmless}`,
      'rejected',
    ]),
  );
}

const wrongValues = measureWrongValues();
const leftOut = measureLeftOut();
console.log(
  `\nWrong values: ${wrongValues.planted} planted, ${wrongValues.caught} caught, ${wrongValues.namedAsUnchecked.length} named as unchecked, ${wrongValues.silentlyMissed.length} silent.`,
);
console.log(
  `Fields left out: ${leftOut.planted} planted, ${leftOut.caught} caught.`,
);
console.log('\nSilent misses:');
for (const { name } of wrongValues.silentlyMissed) console.log(`- ${name}`);
