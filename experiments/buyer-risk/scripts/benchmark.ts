import { isReadableName } from '../src/name-matching';
import { ASSUMED_POLICY } from '../src/policy';
import { screenName } from '../src/screening';
import type { ListSnapshot } from '../src/types';

const ENTRY_COUNT = 25_000;
const SAMPLE_COUNT = 60;
const SYLLABLES =
  'ba dor vel mar kin osh tra len zu fi gor han pel rad sim tov wen yar chu lo ne qua ri ste ul'.split(
    ' ',
  );
const TRADE_WORDS = 'trading shipping industries logistics group'.split(' ');
const LEGAL_FORMS = ['LLC', 'Co Ltd', 'GmbH', 'JSC'];

// Fixed seed, so every run measures the same names.
let seed = 20261224;

const random = (): number => {
  seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;

  return seed / 2 ** 32;
};

const pick = (values: readonly string[]): string =>
  values[Math.floor(random() * values.length)] ?? '';

const createWord = (): string =>
  Array.from({ length: 2 + Math.floor(random() * 2) }, () =>
    pick(SYLLABLES),
  ).join('');

const createName = (): string =>
  [createWord(), createWord(), pick(TRADE_WORDS), pick(LEGAL_FORMS)].join(' ');

const changeLetter = (name: string): string => {
  const index = Math.floor(random() * name.indexOf(' '));

  return `${name.slice(0, index)}${pick([...'aeiou'])}${name.slice(index + 1)}`;
};

const VARIANTS: Readonly<Record<string, (name: string) => string>> = {
  'same name': (name) => name,
  'capitals, no legal form': (name) =>
    name.toUpperCase().split(' ').slice(0, 3).join(' '),
  'words reordered': (name) => {
    const [first, second, ...rest] = name.split(' ');

    return [second, first, ...rest].join(' ');
  },
  'one letter changed': changeLetter,
  'words joined': (name) => name.replace(' ', ''),
  'trade word dropped': (name) => name.split(' ').slice(0, 2).join(' '),
};

const snapshot: ListSnapshot = {
  source: 'SDN',
  fetchedAt: '2026-12-24T00:00:00Z',
  entries: Array.from({ length: ENTRY_COUNT }, (_, index) => ({
    id: String(index),
    source: 'SDN',
    name: createName(),
    aliases: [],
    countryCodes: [],
    url: null,
  })),
};

const screen = (name: string) =>
  screenName(name, snapshot, ASSUMED_POLICY.matchThreshold);

screen('warm up');

const startedAt = performance.now();
let screenedCount = 0;

for (const [label, createVariant] of Object.entries(VARIANTS)) {
  let found = 0;

  for (let index = 0; index < SAMPLE_COUNT; index++) {
    const entry = snapshot.entries[index * 7];

    if (entry === undefined) throw new Error('Sample is outside the list');

    const variant = createVariant(entry.name);

    if (!isReadableName(variant)) throw new Error('Variant is unreadable');
    screenedCount++;
    if (screen(variant).some((match) => match.entry.id === entry.id)) found++;
  }

  console.log(`${label}: ${found}/${SAMPLE_COUNT} found`);
}

let falseAlarmCount = 0;

for (let index = 0; index < SAMPLE_COUNT; index++) {
  screenedCount++;
  if (screen(createName()).length > 0) falseAlarmCount++;
}

const averageMilliseconds = (performance.now() - startedAt) / screenedCount;

console.log(`unrelated names held: ${falseAlarmCount}/${SAMPLE_COUNT}`);
console.log(
  `${averageMilliseconds.toFixed(1)} ms per name against ${ENTRY_COUNT} entries`,
);
