import {
  isReadableName,
  nameSimilarity,
  prepareName,
  type PreparedName,
} from './name-matching';
import type { ListEntry, ListSnapshot, Party } from './types';

export type ListMatch = {
  entry: ListEntry;
  matchedName: string;
  score: number;
};

type PreparedEntry = {
  entry: ListEntry;
  names: readonly { original: string; prepared: PreparedName }[];
};

const preparedEntriesBySnapshot = new WeakMap<
  ListSnapshot,
  readonly PreparedEntry[]
>();

const getPreparedEntries = (
  snapshot: ListSnapshot,
): readonly PreparedEntry[] => {
  const cached = preparedEntriesBySnapshot.get(snapshot);

  if (cached !== undefined) return cached;

  const prepared = snapshot.entries.map((entry) => ({
    entry,
    names: [entry.name, ...entry.aliases].map((original) => ({
      original,
      prepared: prepareName(original),
    })),
  }));

  preparedEntriesBySnapshot.set(snapshot, prepared);

  return prepared;
};

export const getScreeningName = (party: Party): string | null => {
  const name = party.latinName ?? party.name;

  return isReadableName(name) ? name : null;
};

export const screenName = (
  name: string,
  snapshot: ListSnapshot,
  threshold: number,
): readonly ListMatch[] => {
  const prepared = prepareName(name);
  const matches: ListMatch[] = [];

  for (const { entry, names } of getPreparedEntries(snapshot)) {
    let best: ListMatch | null = null;

    for (const candidate of names) {
      const score = nameSimilarity(prepared, candidate.prepared, threshold);

      if (score >= threshold && score > (best?.score ?? 0)) {
        best = { entry, matchedName: candidate.original, score };
      }
    }

    if (best !== null) matches.push(best);
  }

  return matches.sort((left, right) => right.score - left.score);
};
