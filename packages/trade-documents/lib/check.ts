import {
  checkAmountTotals,
  checkFobValue,
  checkGrossOverNet,
  checkLineProducts,
  checkPackageTotals,
  checkPackedContents,
} from './arithmetic-rules';
import {
  checkClassificationHistory,
  checkCodeEdition,
  checkCodeFormat,
  checkDateOrder,
  checkDocumentSet,
  checkLetterOfCredit,
  checkOriginCertificate,
  checkRequiredFields,
  checkTermAndTransport,
} from './customs-rules';
import type { Finding, RuleFinding, UncheckedField } from './finding';
import {
  checkLineAmounts,
  checkLineCodes,
  checkLineDescriptions,
  checkLineOrigins,
  checkLineQuantities,
  checkLineUnits,
  checkLineWeights,
  checkSameItems,
  findUncomparedLines,
} from './line-rules';
import {
  checkRequestSchema,
  type CheckRequest,
  type CheckRequestInput,
  type TradeDocument,
} from './schema';
import {
  checkSharedFacts,
  findReadByEyeFields,
  findSingleSourceFields,
  SHARED_FACTS,
} from './shared-fact-rules';

export type CheckReport = {
  status: 'blocked' | 'review' | 'consistent' | 'insufficient';
  findings: Finding[];
  notCompared: UncheckedField[];
};

type Rule = {
  id: string;
  basis: string;
  check: (documents: TradeDocument[], request: CheckRequest) => RuleFinding[];
};

const LINE_BASIS = 'UCP 600 art. 14(d) and China customs form rules';
const ARITHMETIC = 'Arithmetic';
const ASSUMED = 'Assumed trade practice';

const SHARED_FACT_RULES: Rule[] = [
  ...new Map(SHARED_FACTS.map(({ ruleId, basis }) => [ruleId, basis])),
].map(([id, basis]) => ({ id, basis, check: checkSharedFacts(id) }));

const RULES: Rule[] = [
  ...SHARED_FACT_RULES,
  { id: 'line-items', basis: LINE_BASIS, check: checkSameItems },
  { id: 'line-quantities', basis: LINE_BASIS, check: checkLineQuantities },
  { id: 'line-units', basis: LINE_BASIS, check: checkLineUnits },
  { id: 'line-amounts', basis: LINE_BASIS, check: checkLineAmounts },
  { id: 'line-weights', basis: LINE_BASIS, check: checkLineWeights },
  { id: 'line-origins', basis: LINE_BASIS, check: checkLineOrigins },
  {
    id: 'line-hs-codes',
    basis: 'WCO Harmonized System',
    check: checkLineCodes,
  },
  {
    id: 'line-descriptions',
    basis: 'UCP 600 art. 14(e)',
    check: checkLineDescriptions,
  },
  { id: 'line-arithmetic', basis: ARITHMETIC, check: checkLineProducts },
  { id: 'amount-totals', basis: ARITHMETIC, check: checkAmountTotals },
  { id: 'package-totals', basis: ARITHMETIC, check: checkPackageTotals },
  { id: 'packed-contents', basis: ARITHMETIC, check: checkPackedContents },
  { id: 'gross-over-net', basis: ARITHMETIC, check: checkGrossOverNet },
  { id: 'fob-value', basis: 'RCEP Annex 3B', check: checkFobValue },
  {
    id: 'hs-code-format',
    basis: 'WCO Harmonized System and GACC 2019 No. 18',
    check: checkCodeFormat,
  },
  { id: 'hs-code-history', basis: ASSUMED, check: checkClassificationHistory },
  {
    id: 'hs-edition',
    basis: 'HS 2028, in force 1 January 2028',
    check: checkCodeEdition,
  },
  {
    id: 'origin-certificate',
    basis: 'RCEP Annex 3B',
    check: checkOriginCertificate,
  },
  {
    id: 'term-and-transport',
    basis: 'Incoterms 2020',
    check: checkTermAndTransport,
  },
  { id: 'date-order', basis: ASSUMED, check: checkDateOrder },
  {
    id: 'required-fields',
    basis: '19 CFR 141.86, RCEP Annex 3B and GACC 2019 No. 18',
    check: checkRequiredFields,
  },
  { id: 'document-set', basis: ASSUMED, check: checkDocumentSet },
  {
    id: 'letter-of-credit',
    basis: 'Terms of the credit, UCP 600 art. 18 and 30',
    check: checkLetterOfCredit,
  },
];

export const RULE_IDS: string[] = RULES.map(({ id }) => id);

const reportStatus = (
  documents: TradeDocument[],
  findings: Finding[],
): CheckReport['status'] => {
  if (findings.some(({ severity }) => severity === 'error')) return 'blocked';
  // One paper has nothing to disagree with, and that must not read as a pass.
  if (documents.length < 2) return 'insufficient';
  return findings.length > 0 ? 'review' : 'consistent';
};

export const checkDocuments = (input: CheckRequestInput): CheckReport => {
  const request = checkRequestSchema.parse(input);
  const unknownRule = request.skipRules.find((id) => !RULE_IDS.includes(id));
  if (unknownRule !== undefined)
    throw new Error(`Unknown rule "${unknownRule}"`);
  const { documents } = request;
  const findings = RULES.filter(
    ({ id }) => !request.skipRules.includes(id),
  ).flatMap(({ id, basis, check }) =>
    check(documents, request).map((finding) => ({
      ruleId: id,
      basis,
      ...finding,
    })),
  );
  return {
    status: reportStatus(documents, findings),
    findings,
    notCompared: [
      ...findSingleSourceFields(documents),
      ...findUncomparedLines(documents),
      ...findReadByEyeFields(documents),
    ],
  };
};
