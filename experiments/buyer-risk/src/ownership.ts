import type { OwnershipStake } from './types';

export const OWNERSHIP_RULE_BASIS_POINTS = 5000;

// Follows the worked examples in OFAC FAQ 401: a stake counts only when its
// holder is listed or is itself treated as listed, and such stakes add up.
export const findListedOwnership = (
  listedPartyIds: ReadonlySet<string>,
  stakes: readonly OwnershipStake[],
): {
  treatedAsListed: ReadonlySet<string>;
  listedBasisPoints: ReadonlyMap<string, number>;
} => {
  const treatedAsListed = new Set(listedPartyIds);
  let listedBasisPoints = new Map<string, number>();
  let hasChanged = true;

  while (hasChanged) {
    hasChanged = false;
    listedBasisPoints = new Map();

    for (const stake of stakes) {
      if (!treatedAsListed.has(stake.ownerId)) continue;
      listedBasisPoints.set(
        stake.ownedId,
        (listedBasisPoints.get(stake.ownedId) ?? 0) + stake.basisPoints,
      );
    }

    for (const [partyId, basisPoints] of listedBasisPoints) {
      if (
        basisPoints >= OWNERSHIP_RULE_BASIS_POINTS &&
        !treatedAsListed.has(partyId)
      ) {
        treatedAsListed.add(partyId);
        hasChanged = true;
      }
    }
  }

  return { treatedAsListed, listedBasisPoints };
};
