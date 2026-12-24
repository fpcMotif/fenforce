import type { IncotermCode } from './schema';

const COMPANY_WORDS: Record<string, string> = {
  LIMITED: 'LTD',
  COMPANY: 'CO',
  CORPORATION: 'CORP',
  INCORPORATED: 'INC',
};

const UNIT_ALIASES: Record<string, string> = {
  PC: 'PCS',
  PIECE: 'PCS',
  PIECES: 'PCS',
  SET: 'SETS',
  KG: 'KGS',
  KILOGRAM: 'KGS',
  KILOGRAMS: 'KGS',
  PAIR: 'PAIRS',
  PRS: 'PAIRS',
  ROLL: 'ROLLS',
  METER: 'M',
  METERS: 'M',
  METRE: 'M',
  METRES: 'M',
};

const PLACE_NOISE = new Set(['PORT', 'OF', 'AIRPORT']);
const VESSEL_NOISE = new Set(['MV', 'V', 'VOY', 'VOYAGE', 'NO']);

export const words = (value: string): string[] =>
  value
    .normalize('NFKC')
    .toUpperCase()
    .replaceAll('&', ' AND ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');

export const normalizeText = (value: string) => words(value).join(' ');

export const normalizeCompany = (value: string) =>
  words(value)
    .map((word) => COMPANY_WORDS[word] ?? word)
    .join(' ');

export const normalizeUnit = (value: string) => {
  const unit = normalizeText(value);
  return UNIT_ALIASES[unit] ?? unit;
};

export const hsDigits = (value: string) => value.replaceAll('.', '');
export const hsSubheading = (value: string) => hsDigits(value).slice(0, 6);

// One paper prints "SHANGHAI" where another prints "SHANGHAI, CHINA".
const containsWords = (
  first: string,
  second: string,
  noise: ReadonlySet<string>,
) => {
  const firstWords = words(first).filter((word) => !noise.has(word));
  const secondWords = words(second).filter((word) => !noise.has(word));
  const [shorter, longer] =
    firstWords.length < secondWords.length
      ? [firstWords, secondWords]
      : [secondWords, firstWords];
  return shorter.length > 0 && shorter.every((word) => longer.includes(word));
};

export const isSamePlace = (first: string, second: string) =>
  containsWords(first, second, PLACE_NOISE);

export const isSameVessel = (first: string, second: string) =>
  containsWords(first, second, VESSEL_NOISE);

const LINKING_WORDS = new Set(['AND', 'OF', 'THE', 'WITH', 'FOR']);

// "MUGS" on one paper and "mug" on the next describe the same goods.
const goodsWords = (value: string) =>
  words(value)
    .filter((word) => !LINKING_WORDS.has(word))
    .map((word) => (word.length > 3 ? word.replace(/S$/, '') : word));

export const sharesWord = (first: string, second: string) => {
  const secondWords = new Set(goodsWords(second));
  return goodsWords(first).some((word) => secondWords.has(word));
};

export const includesAllWords = (text: string, required: string) => {
  const present = new Set(goodsWords(text));
  return goodsWords(required).every((word) => present.has(word));
};

// A bank-financed bill of lading is often made out "to order", which names no buyer.
export const isOrderConsignee = (value: string) =>
  normalizeText(value).startsWith('TO ORDER') ||
  normalizeText(value).startsWith('TO THE ORDER');

const DECLARATION_TERMS: Partial<Record<IncotermCode, IncotermCode>> = {
  EXW: 'EXW',
  FCA: 'FOB',
  FAS: 'FOB',
  FOB: 'FOB',
  CPT: 'CFR',
  CFR: 'CFR',
  CIP: 'CIF',
  CIF: 'CIF',
};

export const declarationTerm = (code: IncotermCode) => DECLARATION_TERMS[code];
