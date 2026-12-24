import { isArray, isNonEmptyString, isObject, isString } from '@sniptt/guards';

import type { ListEntry, ListSnapshot } from './types';

const MAXIMUM_SHRINK_RATIO = 0.2;

const readStrings = (value: unknown): readonly string[] =>
  isArray(value) ? value.filter(isNonEmptyString) : [];

const readCountryCodes = (addresses: unknown): readonly string[] => {
  if (!isArray(addresses)) return [];

  const codes = addresses.flatMap((address: unknown) =>
    isObject(address) &&
    'country' in address &&
    isNonEmptyString(address.country)
      ? [address.country]
      : [],
  );

  return [...new Set(codes)];
};

// "Entity List (EL) - Bureau of Industry and Security" becomes "EL".
const readSourceCode = (source: string): string =>
  /\(([A-Z]+)\)/.exec(source)?.[1] ?? source;

const parseEntry = (value: unknown): ListEntry => {
  if (
    !isObject(value) ||
    !('id' in value) ||
    !isNonEmptyString(value.id) ||
    !('name' in value) ||
    !isNonEmptyString(value.name) ||
    !('source' in value) ||
    !isNonEmptyString(value.source)
  ) {
    throw new Error('Screening list entry has no id, name or source');
  }

  return {
    id: value.id,
    source: readSourceCode(value.source),
    name: value.name,
    aliases: readStrings('alt_names' in value ? value.alt_names : []),
    countryCodes: readCountryCodes('addresses' in value ? value.addresses : []),
    url:
      'source_list_url' in value && isString(value.source_list_url)
        ? value.source_list_url
        : null,
  };
};

// Throws on any unreadable entry: skipping one would silently clear a buyer.
export const parseConsolidatedScreeningList = (
  payload: unknown,
  fetchedAt: string,
): readonly ListSnapshot[] => {
  if (
    !isObject(payload) ||
    !('results' in payload) ||
    !isArray(payload.results) ||
    payload.results.length === 0
  ) {
    throw new Error('Screening list download has no results');
  }

  const entriesBySource = new Map<string, ListEntry[]>();

  for (const entry of payload.results.map(parseEntry)) {
    const entries = entriesBySource.get(entry.source) ?? [];

    entries.push(entry);
    entriesBySource.set(entry.source, entries);
  }

  return [...entriesBySource].map(([source, entries]) => ({
    source,
    fetchedAt,
    entries,
  }));
};

// A truncated download looks like many parties being removed at once. Keeping
// the old list lets it go stale, which holds orders instead of clearing them.
export const acceptListUpdate = (
  previous: readonly ListSnapshot[],
  next: readonly ListSnapshot[],
): readonly ListSnapshot[] => {
  const nextBySource = new Map(
    next.map((snapshot) => [snapshot.source, snapshot]),
  );
  const kept = previous.map((snapshot) => {
    const candidate = nextBySource.get(snapshot.source);

    nextBySource.delete(snapshot.source);

    return candidate !== undefined &&
      candidate.entries.length >=
        snapshot.entries.length * (1 - MAXIMUM_SHRINK_RATIO)
      ? candidate
      : snapshot;
  });

  return [...kept, ...nextBySource.values()];
};
