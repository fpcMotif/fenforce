export const INCOTERMS = [
  'EXW',
  'FCA',
  'FAS',
  'FOB',
  'CFR',
  'CIF',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
  'DDP',
] as const;

export type Incoterm = (typeof INCOTERMS)[number];

export const TRANSPORT_MODES = [
  'seaBulk',
  'seaContainer',
  'air',
  'road',
  'rail',
  'courier',
] as const;

export type TransportMode = (typeof TRANSPORT_MODES)[number];

export const CHARGE_KINDS = [
  'originInland',
  'exportClearance',
  'originHandling',
  'mainFreight',
  'destinationHandling',
  'destinationInland',
  'destinationUnloading',
  'importClearance',
  'importDuty',
] as const;

export type ChargeKind = (typeof CHARGE_KINDS)[number];

export const CHARGE_LABELS: Record<ChargeKind, string> = {
  originInland: 'transport to the port or terminal',
  exportClearance: 'export clearance',
  originHandling: 'loading and terminal handling at origin',
  mainFreight: 'main freight',
  destinationHandling: 'terminal handling at destination',
  destinationInland: 'delivery from the port to the buyer',
  destinationUnloading: 'unloading at destination',
  importClearance: 'import clearance',
  importDuty: 'import duty and taxes',
};

type IncotermRule = {
  sellerPays: readonly ChargeKind[];
  // Covered only when the seller's carriage contract happens to include them.
  sellerMayPay: readonly ChargeKind[];
  waterOnly: boolean;
  containerAlternative: Incoterm | null;
  insurance: 'clausesA' | 'clausesC' | null;
};

const TO_PORT = ['originInland', 'exportClearance'] as const;
const TO_BOARD = [...TO_PORT, 'originHandling'] as const;
const TO_CARRIAGE_END = [...TO_BOARD, 'mainFreight'] as const;
const TO_DOOR = [
  ...TO_CARRIAGE_END,
  'destinationHandling',
  'destinationInland',
] as const;

const ANY_MODE = {
  waterOnly: false,
  containerAlternative: null,
  insurance: null,
} as const;

export const INCOTERM_RULES: Record<Incoterm, IncotermRule> = {
  EXW: { ...ANY_MODE, sellerPays: [], sellerMayPay: [] },
  FCA: {
    ...ANY_MODE,
    sellerPays: ['exportClearance'],
    sellerMayPay: ['originInland'],
  },
  FAS: {
    sellerPays: TO_PORT,
    sellerMayPay: [],
    waterOnly: true,
    containerAlternative: 'FCA',
    insurance: null,
  },
  FOB: {
    sellerPays: TO_BOARD,
    sellerMayPay: [],
    waterOnly: true,
    containerAlternative: 'FCA',
    insurance: null,
  },
  CFR: {
    sellerPays: TO_CARRIAGE_END,
    sellerMayPay: ['destinationHandling'],
    waterOnly: true,
    containerAlternative: 'CPT',
    insurance: null,
  },
  CIF: {
    sellerPays: TO_CARRIAGE_END,
    sellerMayPay: ['destinationHandling'],
    waterOnly: true,
    containerAlternative: 'CIP',
    insurance: 'clausesC',
  },
  CPT: {
    ...ANY_MODE,
    sellerPays: TO_CARRIAGE_END,
    sellerMayPay: ['destinationHandling', 'destinationInland'],
  },
  CIP: {
    ...ANY_MODE,
    sellerPays: TO_CARRIAGE_END,
    sellerMayPay: ['destinationHandling', 'destinationInland'],
    insurance: 'clausesA',
  },
  DAP: { ...ANY_MODE, sellerPays: TO_DOOR, sellerMayPay: [] },
  DPU: {
    ...ANY_MODE,
    sellerPays: [...TO_DOOR, 'destinationUnloading'],
    sellerMayPay: [],
  },
  DDP: {
    ...ANY_MODE,
    sellerPays: [...TO_DOOR, 'importClearance', 'importDuty'],
    sellerMayPay: [],
  },
};

export const isChargeAllowed = (incoterm: Incoterm, kind: ChargeKind) => {
  const rule = INCOTERM_RULES[incoterm];

  return rule.sellerPays.includes(kind) || rule.sellerMayPay.includes(kind);
};

export const isWaterTransport = (mode: TransportMode) =>
  mode === 'seaBulk' || mode === 'seaContainer';
