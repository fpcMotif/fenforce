import { ASSUMED_POLICY } from './policy';
import type {
  Actor,
  ListEntry,
  ListSnapshot,
  OrderRiskInput,
  Party,
} from './types';

// All companies, people and list entries here are invented.
export const NOW = '2026-12-24T12:00:00Z';

export const SELLER: Actor = { id: 'seller-1', kind: 'person', role: 'seller' };
export const COMPLIANCE: Actor = {
  id: 'compliance-1',
  kind: 'person',
  role: 'compliance',
};
export const CREDIT_MANAGER: Actor = {
  id: 'credit-1',
  kind: 'person',
  role: 'credit-manager',
};
export const FINANCE_DIRECTOR: Actor = {
  id: 'finance-1',
  kind: 'person',
  role: 'finance-director',
};

const listEntry = (
  source: string,
  id: string,
  name: string,
  aliases: readonly string[] = [],
): ListEntry => ({ id, source, name, aliases, countryCodes: [], url: null });

export const buildSnapshots = (
  fetchedAt = '2026-12-24T10:00:00Z',
): readonly ListSnapshot[] => [
  {
    source: 'SDN',
    fetchedAt,
    entries: [
      listEntry('SDN', 'sdn-1', 'Velmarin Ostrava Shipping LLC', [
        'VOS Maritime',
      ]),
      listEntry('SDN', 'sdn-2', 'Dravenko, Mikhal Yusufovich'),
    ],
  },
  {
    source: 'EL',
    fetchedAt,
    entries: [listEntry('EL', 'el-1', 'Zhongtaro Precision Microsystems Co')],
  },
  {
    source: 'MEU',
    fetchedAt,
    entries: [listEntry('MEU', 'meu-1', 'Kestrovia Aeroworks')],
  },
  {
    source: 'DPL',
    fetchedAt,
    entries: [listEntry('DPL', 'dpl-1', 'Ormandel Fastener Exports')],
  },
  {
    source: 'UVL',
    fetchedAt,
    entries: [listEntry('UVL', 'uvl-1', 'Pellworth Lumina Components')],
  },
];

export const party = (name: string, overrides: Partial<Party> = {}): Party => ({
  id: 'buyer-1',
  role: 'buyer',
  name,
  countryCode: 'DE',
  ...overrides,
});

export const buildInput = (
  overrides: Partial<OrderRiskInput> = {},
): OrderRiskInput => ({
  order: {
    id: 'order-1',
    requestedBy: SELLER.id,
    currency: 'USD',
    amountMinor: 2_000_000,
    securedMinor: 0,
  },
  parties: [party('Hallbrook Garden Furniture GmbH')],
  ownership: [],
  creditAccount: {
    currency: 'USD',
    limitMinor: 10_000_000,
    invoices: [],
    openOrders: [],
  },
  snapshots: buildSnapshots(),
  decisions: [],
  policy: ASSUMED_POLICY,
  now: NOW,
  ...overrides,
});
