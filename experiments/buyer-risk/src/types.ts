export type Role =
  | 'seller'
  | 'credit-manager'
  | 'finance-director'
  | 'compliance';

export type Actor = {
  id: string;
  kind: 'person' | 'agent';
  role: Role;
};

export type Party = {
  id: string;
  role: 'buyer' | 'consignee' | 'end-user' | 'bank' | 'vessel' | 'owner';
  name: string;
  // Required for screening when `name` is not written in Latin letters.
  latinName?: string;
  countryCode: string;
};

export type OwnershipStake = {
  ownerId: string;
  ownedId: string;
  basisPoints: number;
};

export type ListEntry = {
  id: string;
  source: string;
  name: string;
  aliases: readonly string[];
  countryCodes: readonly string[];
  url: string | null;
};

export type ListSnapshot = {
  source: string;
  fetchedAt: string;
  entries: readonly ListEntry[];
};

export type ListRule = {
  effect: 'blocked' | 'licence' | 'review';
  // Date from which entities owned 50% or more by listed parties are treated
  // as listed. Null when the list carries no such rule.
  ownershipRuleFrom: string | null;
};

export type Order = {
  id: string;
  requestedBy: string;
  currency: string;
  amountMinor: number;
  // Part already covered by a deposit or a confirmed letter of credit.
  securedMinor: number;
};

export type CreditAccount = {
  currency: string;
  limitMinor: number;
  invoices: readonly { id: string; amountMinor: number; dueOn: string }[];
  // Unsecured value of accepted orders that are not invoiced yet.
  openOrders: readonly { orderId: string; unsecuredMinor: number }[];
};

export type RiskPolicy = {
  matchThreshold: number;
  maximumListAgeHours: number;
  requiredSources: readonly string[];
  listRules: Readonly<Record<string, ListRule>>;
  restrictedCountryCodes: readonly string[];
  creditManagerOverLimitBasisPoints: number;
  overdueGraceDays: number;
  overdueDirectorDays: number;
};

export type HoldKind =
  | 'list-missing'
  | 'list-stale'
  | 'name-unreadable'
  | 'restricted-country'
  | 'possible-match'
  | 'listed-party'
  | 'owned-by-listed-party'
  | 'listed-owner'
  | 'no-credit-limit'
  | 'currency-mismatch'
  | 'over-credit-limit'
  | 'invoice-overdue';

export type DecisionOutcome =
  | 'different-party'
  | 'same-party'
  | 'licensed'
  | 'accepted';

export type Hold = {
  // Built from the facts behind the hold, so a decision stops applying as soon
  // as one of those facts changes.
  key: string;
  kind: HoldKind;
  partyId: string | null;
  source: string | null;
  summary: string;
  score: number | null;
  exposureMinor: number | null;
  releasableBy: readonly Role[];
  outcomes: readonly DecisionOutcome[];
};

export type Decision = {
  holdKey: string;
  outcome: DecisionOutcome | 'withdrawn';
  actorId: string;
  actorRole: Role;
  reason: string;
  decidedAt: string;
  licence: { reference: string; expiresOn: string } | null;
  approvedExposureMinor: number | null;
};

export type OrderRiskInput = {
  order: Order;
  parties: readonly Party[];
  ownership: readonly OwnershipStake[];
  creditAccount: CreditAccount | null;
  snapshots: readonly ListSnapshot[];
  decisions: readonly Decision[];
  policy: RiskPolicy;
  now: string;
};

export type OrderRisk = {
  status: 'clear' | 'held' | 'blocked';
  checkedAt: string;
  holds: readonly Hold[];
  exposureMinor: number | null;
};
