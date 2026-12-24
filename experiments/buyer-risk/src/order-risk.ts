import { evaluateCredit } from './credit';
import { findListedOwnership, OWNERSHIP_RULE_BASIS_POINTS } from './ownership';
import { getScreeningName, screenName, type ListMatch } from './screening';
import type {
  Decision,
  Hold,
  ListRule,
  ListSnapshot,
  OrderRisk,
  OrderRiskInput,
  Party,
} from './types';

const HOUR_IN_MILLISECONDS = 3_600_000;

// An unfamiliar list still stops the order; it just goes to a person.
const UNKNOWN_LIST_RULE: ListRule = {
  effect: 'review',
  ownershipRuleFrom: null,
};

const NO_CREDIT_FACTS = { exposureMinor: null, score: null };

const describeParty = (party: Party): readonly string[] => [
  party.id,
  party.name,
  party.latinName ?? '',
  party.countryCode,
];

const findDecision = (
  hold: Hold,
  { decisions, order, now }: OrderRiskInput,
): Decision | null => {
  const latest = decisions
    .filter((decision) => decision.holdKey === hold.key)
    .sort((left, right) => left.decidedAt.localeCompare(right.decidedAt))
    .at(-1);

  if (latest === undefined || latest.outcome === 'withdrawn') return null;
  // Rechecked here because a match decision can be reused on a later order.
  if (latest.actorId === order.requestedBy) return null;
  if (!hold.releasableBy.includes(latest.actorRole)) return null;
  if (!hold.outcomes.includes(latest.outcome)) return null;
  if (latest.licence !== null && latest.licence.expiresOn < now.slice(0, 10)) {
    return null;
  }
  if (
    hold.exposureMinor !== null &&
    hold.exposureMinor > (latest.approvedExposureMinor ?? -1)
  ) {
    return null;
  }

  return latest;
};

const checkLists = ({
  snapshots,
  policy,
  now,
}: OrderRiskInput): readonly Hold[] => {
  const buildHold = (
    kind: 'list-missing' | 'list-stale',
    source: string,
    summary: string,
  ): Hold => ({
    ...NO_CREDIT_FACTS,
    key: JSON.stringify([kind, source]),
    kind,
    partyId: null,
    source,
    summary,
    releasableBy: [],
    outcomes: [],
  });
  const sources = new Set([
    ...policy.requiredSources,
    ...snapshots.map((snapshot) => snapshot.source),
  ]);

  return [...sources].flatMap((source) => {
    const snapshot = snapshots.find((candidate) => candidate.source === source);

    if (snapshot === undefined || snapshot.entries.length === 0) {
      return [
        buildHold('list-missing', source, `The ${source} list is not loaded.`),
      ];
    }

    const ageHours =
      (Date.parse(now) - Date.parse(snapshot.fetchedAt)) / HOUR_IN_MILLISECONDS;

    // Written so that an unreadable date counts as stale.
    return ageHours <= policy.maximumListAgeHours
      ? []
      : [
          buildHold(
            'list-stale',
            source,
            `The ${source} list is older than ${policy.maximumListAgeHours} hours.`,
          ),
        ];
  });
};

const buildMatchHold = (
  party: Party,
  snapshot: ListSnapshot,
  match: ListMatch,
): Hold => ({
  key: JSON.stringify([
    'possible-match',
    describeParty(party),
    snapshot.source,
    match.entry.id,
    match.entry.name,
    [...match.entry.aliases].sort(),
    [...match.entry.countryCodes].sort(),
  ]),
  kind: 'possible-match',
  partyId: party.id,
  source: snapshot.source,
  summary: `${party.name} looks like "${match.matchedName}" on the ${snapshot.source} list.`,
  score: match.score,
  exposureMinor: null,
  releasableBy: ['compliance'],
  outcomes: ['different-party', 'same-party'],
});

const buildListedHold = (
  kind: 'listed-party' | 'owned-by-listed-party',
  party: Party,
  source: string,
  rule: ListRule,
  orderId: string,
  facts: unknown,
): Hold => ({
  ...NO_CREDIT_FACTS,
  key: JSON.stringify([
    kind,
    orderId,
    describeParty(party),
    source,
    rule,
    facts,
  ]),
  kind,
  partyId: party.id,
  source,
  summary:
    kind === 'listed-party'
      ? `${party.name} is confirmed as listed on ${source}.`
      : `${party.name} is owned 50% or more by parties on ${source}.`,
  releasableBy: rule.effect === 'blocked' ? [] : ['compliance'],
  outcomes:
    rule.effect === 'blocked'
      ? []
      : rule.effect === 'licence'
        ? ['licensed']
        : ['accepted'],
});

const screenAgainstList = (
  input: OrderRiskInput,
  snapshot: ListSnapshot,
): readonly Hold[] => {
  const { order, parties, ownership, policy, now } = input;
  const rule = policy.listRules[snapshot.source] ?? UNKNOWN_LIST_RULE;
  const holds: Hold[] = [];
  const listedPartyIds = new Set<string>();

  for (const party of parties) {
    const name = getScreeningName(party);

    if (name === null) continue;

    for (const match of screenName(name, snapshot, policy.matchThreshold)) {
      const matchHold = buildMatchHold(party, snapshot, match);
      const decision = findDecision(matchHold, input);

      if (decision === null) {
        holds.push(matchHold);
      } else if (decision.outcome === 'same-party') {
        listedPartyIds.add(party.id);
      }
    }
  }

  const { treatedAsListed, listedBasisPoints } = findListedOwnership(
    listedPartyIds,
    ownership,
  );
  const isOwnershipRuleActive =
    rule.ownershipRuleFrom !== null &&
    rule.ownershipRuleFrom <= now.slice(0, 10);

  for (const party of parties) {
    if (party.role === 'owner') continue;

    if (listedPartyIds.has(party.id)) {
      holds.push(
        buildListedHold(
          'listed-party',
          party,
          snapshot.source,
          rule,
          order.id,
          null,
        ),
      );
      continue;
    }

    const basisPoints = listedBasisPoints.get(party.id) ?? 0;

    if (basisPoints === 0) continue;

    if (isOwnershipRuleActive && treatedAsListed.has(party.id)) {
      holds.push(
        buildListedHold(
          'owned-by-listed-party',
          party,
          snapshot.source,
          rule,
          order.id,
          basisPoints,
        ),
      );
      continue;
    }

    holds.push({
      ...NO_CREDIT_FACTS,
      key: JSON.stringify([
        'listed-owner',
        order.id,
        describeParty(party),
        snapshot.source,
        basisPoints,
        isOwnershipRuleActive,
      ]),
      kind: 'listed-owner',
      partyId: party.id,
      source: snapshot.source,
      summary:
        basisPoints >= OWNERSHIP_RULE_BASIS_POINTS
          ? `${party.name} is ${basisPoints / 100}% owned by parties on ${snapshot.source}. That list has no ownership rule in force today.`
          : `${party.name} is ${basisPoints / 100}% owned by parties on ${snapshot.source}.`,
      releasableBy: ['compliance'],
      outcomes: ['accepted'],
    });
  }

  return holds;
};

const checkParties = ({
  order,
  parties,
  policy,
}: OrderRiskInput): readonly Hold[] =>
  parties.flatMap((party) => {
    const holds: Hold[] = [];
    const base = { ...NO_CREDIT_FACTS, partyId: party.id, source: null };

    if (getScreeningName(party) === null) {
      holds.push({
        ...base,
        key: JSON.stringify(['name-unreadable', describeParty(party)]),
        kind: 'name-unreadable',
        summary: `${party.name} needs its registered name in Latin letters before it can be screened.`,
        releasableBy: [],
        outcomes: [],
      });
    }

    if (policy.restrictedCountryCodes.includes(party.countryCode)) {
      holds.push({
        ...base,
        key: JSON.stringify([
          'restricted-country',
          order.id,
          describeParty(party),
        ]),
        kind: 'restricted-country',
        summary: `${party.name} is in a restricted country (${party.countryCode}).`,
        releasableBy: ['compliance'],
        outcomes: ['licensed'],
      });
    }

    return holds;
  });

const assertValidInput = ({ parties, ownership }: OrderRiskInput): void => {
  const partyIds = new Set(parties.map((party) => party.id));

  if (partyIds.size !== parties.length) {
    throw new Error('Party ids must be unique');
  }
  if (!parties.some((party) => party.role === 'buyer')) {
    throw new Error('An order needs a buyer');
  }
  for (const stake of ownership) {
    // An owner left out of `parties` would never be screened.
    if (!partyIds.has(stake.ownerId) || !partyIds.has(stake.ownedId)) {
      throw new Error('Every owner must also be listed as a party');
    }
    if (
      !Number.isInteger(stake.basisPoints) ||
      stake.basisPoints <= 0 ||
      stake.basisPoints > 10_000
    ) {
      throw new Error('A stake must be between 1 and 10000 basis points');
    }
  }
};

export const evaluateOrderRisk = (input: OrderRiskInput): OrderRisk => {
  assertValidInput(input);

  const credit = evaluateCredit(
    input.order,
    input.creditAccount,
    input.policy,
    input.now,
  );
  const holds = [
    ...checkLists(input),
    ...checkParties(input),
    ...input.snapshots.flatMap((snapshot) =>
      screenAgainstList(input, snapshot),
    ),
    ...credit.holds,
  ].filter((hold) => findDecision(hold, input) === null);
  const isBlocked = holds.some(
    (hold) =>
      (hold.kind === 'listed-party' || hold.kind === 'owned-by-listed-party') &&
      hold.releasableBy.length === 0,
  );

  return {
    status: isBlocked ? 'blocked' : holds.length > 0 ? 'held' : 'clear',
    checkedAt: input.now,
    holds,
    exposureMinor: credit.exposureMinor,
  };
};
