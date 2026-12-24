import type {
  CostKind,
  DealTerms,
  Incoterm,
  QuoteIssue,
  SupplierQuoteTerms,
  TradeCost,
} from './dealCostContract';

const TO_PORT: readonly CostKind[] = [
  'inland-freight',
  'export-clearance',
  'origin-terminal',
];
const TO_DESTINATION: readonly CostKind[] = [
  ...TO_PORT,
  'main-freight',
  'destination-charges',
];

// Incoterms 2020. D terms leave insurance to the seller's judgement, so it is not listed there.
const SELLER_PAYS: Record<Incoterm, readonly CostKind[]> = {
  EXW: [],
  FCA: ['inland-freight', 'export-clearance'],
  FAS: ['inland-freight', 'export-clearance'],
  FOB: TO_PORT,
  CFR: [...TO_PORT, 'main-freight'],
  CIF: [...TO_PORT, 'main-freight', 'insurance'],
  CPT: [...TO_PORT, 'main-freight'],
  CIP: [...TO_PORT, 'main-freight', 'insurance'],
  DAP: TO_DESTINATION,
  DPU: TO_DESTINATION,
  DDP: [...TO_DESTINATION, 'import-duty'],
};

const BUYER_PAYS_UNDER_F_TERMS: readonly CostKind[] = [
  'main-freight',
  'insurance',
  'destination-charges',
  'import-duty',
];

const buyerPays = (incoterm: Incoterm): readonly CostKind[] => {
  if (['EXW', 'FCA', 'FAS', 'FOB'].includes(incoterm))
    return BUYER_PAYS_UNDER_F_TERMS;
  return incoterm === 'DDP' ? [] : ['import-duty'];
};

// Costs past the export port are removed before comparing with the bank rate.
export const isPastExportPort = (kind: CostKind) =>
  BUYER_PAYS_UNDER_F_TERMS.includes(kind);

// A cost the supplier already covers is dropped from the shared deal costs for that supplier.
export const costsForQuote = (
  deal: DealTerms,
  quote: SupplierQuoteTerms,
): TradeCost[] => [
  ...deal.costs.filter((cost) => !quote.coveredCosts.includes(cost.kind)),
  ...quote.costs,
];

const costIssue = (
  code: 'COST_MISSING' | 'COST_PAID_BY_BUYER',
  costKind: CostKind,
): QuoteIssue => ({
  code,
  severity: 'blocker',
  costKind,
  date: null,
  amountCnyMinor: null,
});

export const costIssues = (
  incoterm: Incoterm,
  coveredCosts: readonly CostKind[],
  costs: readonly TradeCost[],
): QuoteIssue[] => {
  const known = new Set([...coveredCosts, ...costs.map((cost) => cost.kind)]);
  const entered = new Set(
    costs.filter((cost) => cost.amountMinor > 0).map((cost) => cost.kind),
  );
  return [
    ...SELLER_PAYS[incoterm]
      .filter((kind) => !known.has(kind))
      .map((kind) => costIssue('COST_MISSING', kind)),
    ...buyerPays(incoterm)
      .filter((kind) => entered.has(kind))
      .map((kind) => costIssue('COST_PAID_BY_BUYER', kind)),
  ];
};
