const LEGAL_FORM_TOKENS = new Set(
  'ltd limited llc llp inc incorporated corp corporation co company plc gmbh ag sa sarl srl spa bv nv oy ab as pte pty sdn bhd jsc ojsc pjsc ooo oao zao fze fzco fzc dmcc kk the and'.split(
    ' ',
  ),
);

// Words shared by thousands of unrelated trading firms carry little identity.
const COMMON_BUSINESS_TOKENS = new Set(
  'trading trade international intl group holding holdings industries industrial industry import export general global services service shipping logistics enterprise enterprises commercial technology technologies'.split(
    ' ',
  ),
);

const COMMON_TOKEN_WEIGHT = 0.2;
const MINIMUM_TOKEN_SIMILARITY = 0.75;
const CONTAINED_NAME_SCORE = 0.92;

const UNDECOMPOSED_LETTERS: Readonly<Record<string, string>> = {
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
};

export type PreparedName = {
  tokens: readonly string[];
  joined: string;
};

export const isReadableName = (name: string): boolean => {
  const letters = name.match(/\p{L}/gu) ?? [];

  return (
    letters.length > 0 &&
    letters.every((letter) => /\p{Script=Latin}/u.test(letter))
  );
};

export const prepareName = (name: string): PreparedName => {
  const allTokens = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[øłđßæœı]/g, (letter) => UNDECOMPOSED_LETTERS[letter] ?? letter)
    .replace(/[.'’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((token) => token.length > 0);
  const identifyingTokens = allTokens.filter(
    (token) => !LEGAL_FORM_TOKENS.has(token),
  );
  const tokens = identifyingTokens.length > 0 ? identifyingTokens : allTokens;

  return { tokens, joined: tokens.join('') };
};

let distanceRow = new Uint16Array(64);

// Returns 0 below `minimum`. Giving up early keeps a full-list check fast.
const editSimilarity = (
  left: string,
  right: string,
  minimum: number,
): number => {
  if (left === right) return 1;

  const longest = Math.max(left.length, right.length);
  const maximumDistance = Math.floor((1 - minimum) * longest + 1e-9);

  if (Math.abs(left.length - right.length) > maximumDistance) return 0;

  // One reused row instead of a new array per letter: this runs hundreds of
  // thousands of times per screened name.
  if (distanceRow.length <= right.length) {
    distanceRow = new Uint16Array(right.length * 2 + 1);
  }
  for (let j = 0; j <= right.length; j++) distanceRow[j] = j;

  for (let i = 1; i <= left.length; i++) {
    const letter = left.charCodeAt(i - 1);
    let diagonal = i - 1;
    let previous = i;
    let rowMinimum = i;

    distanceRow[0] = i;

    for (let j = 1; j <= right.length; j++) {
      const above = distanceRow[j] ?? 0;
      const distance = Math.min(
        above + 1,
        previous + 1,
        diagonal + (letter === right.charCodeAt(j - 1) ? 0 : 1),
      );

      diagonal = above;
      previous = distance;
      distanceRow[j] = distance;
      if (distance < rowMinimum) rowMinimum = distance;
    }

    if (rowMinimum > maximumDistance) return 0;
  }

  const distance = distanceRow[right.length] ?? longest;

  return distance > maximumDistance ? 0 : 1 - distance / longest;
};

const tokenWeight = (token: string): number =>
  COMMON_BUSINESS_TOKENS.has(token) ? COMMON_TOKEN_WEIGHT : 1;

const totalWeight = (tokens: readonly string[]): number =>
  tokens.reduce((total, token) => total + tokenWeight(token), 0);

const matchedWeight = (
  shorter: readonly string[],
  longer: readonly string[],
): number => {
  const remaining = [...longer];
  let matched = 0;

  for (const token of shorter) {
    let bestIndex = -1;
    let bestSimilarity = MINIMUM_TOKEN_SIMILARITY;

    remaining.forEach((candidate, index) => {
      const similarity = editSimilarity(token, candidate, bestSimilarity);

      if (similarity >= bestSimilarity) {
        bestSimilarity = similarity;
        bestIndex = index;
      }
    });

    if (bestIndex === -1) continue;

    const [candidate = token] = remaining.splice(bestIndex, 1);

    matched +=
      Math.min(tokenWeight(token), tokenWeight(candidate)) * bestSimilarity;
  }

  return matched;
};

// Scores below `threshold` are only a lower bound.
export const nameSimilarity = (
  left: PreparedName,
  right: PreparedName,
  threshold: number,
): number => {
  if (left.joined.length === 0 || right.joined.length === 0) return 0;

  const [shorter, longer] =
    totalWeight(left.tokens) <= totalWeight(right.tokens)
      ? [left.tokens, right.tokens]
      : [right.tokens, left.tokens];
  const matched = matchedWeight(shorter, longer);
  const shorterWeight = totalWeight(shorter);
  const overlap = (2 * matched) / (shorterWeight + totalWeight(longer));
  const identifyingCount = shorter.filter(
    (token) => tokenWeight(token) === 1,
  ).length;
  // One shared word is too weak on its own: "Atlas" is inside many names.
  const containment =
    identifyingCount >= 2
      ? (matched / shorterWeight) * CONTAINED_NAME_SCORE
      : 0;
  const joined = editSimilarity(left.joined, right.joined, threshold);

  return Math.max(overlap, containment, joined);
};
