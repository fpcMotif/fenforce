import { v, type Infer } from 'convex/values';

import { costKindValidator, type QuoteEvaluation } from './dealCostContract';
import { BASIS_POINTS, multiplyDivide } from './dealCostMoney';

export const actualKindValidator = v.union(
  v.literal('revenue'),
  v.literal('refund'),
  v.literal('goods'),
  v.literal('finance'),
  costKindValidator,
);
type ActualKind = Infer<typeof actualKindValidator>;
type ActualEntry = {
  kind: ActualKind;
  amountCnyMinor: number;
  settled: boolean;
};

export const profitLineValidator = v.object({
  kind: actualKindValidator,
  plannedCnyMinor: v.number(),
  actualCnyMinor: v.number(),
  expectedCnyMinor: v.number(),
  profitEffectCnyMinor: v.number(),
  settled: v.boolean(),
});
type ProfitLine = Infer<typeof profitLineValidator>;

const INCOME_KINDS: readonly ActualKind[] = ['revenue', 'refund'];

// Until a line is settled the plan still stands, but a cost already over plan counts in full.
const expectedAmount = (
  kind: ActualKind,
  planned: number,
  actual: number,
  settled: boolean,
) => {
  if (settled) return actual;
  return INCOME_KINDS.includes(kind) ? planned : Math.max(planned, actual);
};

const totalFor = <TKind>(
  entries: readonly { kind: TKind; amountCnyMinor: number }[],
  kind: TKind,
) =>
  entries
    .filter((entry) => entry.kind === kind)
    .reduce((total, entry) => total + entry.amountCnyMinor, 0);

export const compareWithActuals = (
  plan: QuoteEvaluation,
  entries: readonly ActualEntry[],
) => {
  const planned: { kind: ActualKind; amountCnyMinor: number }[] = [
    { kind: 'revenue', amountCnyMinor: plan.revenueCnyMinor },
    { kind: 'goods', amountCnyMinor: plan.goodsCnyMinor },
    { kind: 'refund', amountCnyMinor: plan.refundCnyMinor },
    { kind: 'finance', amountCnyMinor: plan.financeCnyMinor },
    ...plan.costs,
  ];
  const kinds = [
    ...new Set([...planned, ...entries].map((entry) => entry.kind)),
  ];
  const lines = kinds.map((kind): ProfitLine => {
    const plannedCnyMinor = totalFor(planned, kind);
    const actualCnyMinor = totalFor(entries, kind);
    const recorded = entries.filter((entry) => entry.kind === kind);
    const settled =
      recorded.some((entry) => entry.settled) ||
      (plannedCnyMinor === 0 && recorded.length === 0);
    const expectedCnyMinor = expectedAmount(
      kind,
      plannedCnyMinor,
      actualCnyMinor,
      settled,
    );
    const change = expectedCnyMinor - plannedCnyMinor;
    return {
      kind,
      plannedCnyMinor,
      actualCnyMinor,
      expectedCnyMinor,
      profitEffectCnyMinor:
        change === 0 || INCOME_KINDS.includes(kind) ? change : -change,
      settled,
    };
  });
  const profitCnyMinor = lines.reduce(
    (total, line) => total + line.profitEffectCnyMinor,
    plan.profitCnyMinor,
  );
  const revenueCnyMinor =
    lines.find((line) => line.kind === 'revenue')?.expectedCnyMinor ?? 0;
  return {
    plannedProfitCnyMinor: plan.profitCnyMinor,
    profitCnyMinor,
    marginBasisPoints:
      revenueCnyMinor === 0
        ? null
        : multiplyDivide([profitCnyMinor, BASIS_POINTS], [revenueCnyMinor]),
    final: lines.every((line) => line.settled),
    lines,
  };
};
