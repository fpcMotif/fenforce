import type { DocumentKind } from './schema';

export type FindingValue = { document: DocumentKind; value: string };

export type Finding = {
  ruleId: string;
  severity: 'error' | 'warning';
  field: string;
  item?: string;
  message: string;
  basis: string;
  values: FindingValue[];
  likelyWrong?: DocumentKind;
};

export type RuleFinding = Omit<Finding, 'ruleId' | 'basis'> & {
  basis?: string;
};

export type UncheckedField = {
  document: DocumentKind;
  field: string;
  reason: string;
};

export const DOCUMENT_TITLES: Record<DocumentKind, string> = {
  commercialInvoice: 'commercial invoice',
  packingList: 'packing list',
  customsDeclaration: 'customs declaration',
  certificateOfOrigin: 'certificate of origin',
  billOfLading: 'bill of lading',
};

export type Presented = { document: DocumentKind; value: string };

const describeValues = (values: Presented[]) =>
  values
    .map(({ document, value }) => `${DOCUMENT_TITLES[document]} says ${value}`)
    .join('; ');

export const findDisagreement = (
  label: string,
  field: string,
  presented: Presented[],
  isSame: (first: string, second: string) => boolean,
  item?: string,
): RuleFinding[] => {
  const agreements = presented.map(
    ({ value }) =>
      presented.filter((other) => isSame(value, other.value)).length,
  );
  if (agreements.every((count) => count === presented.length)) return [];
  const fewest = Math.min(...agreements);
  const isAlone = agreements.filter((count) => count === fewest).length === 1;
  // Two papers cannot outvote each other, so only name a culprit when others agree.
  const likelyWrong =
    presented.length > 2 && isAlone
      ? presented[agreements.indexOf(fewest)]?.document
      : undefined;
  return [
    {
      severity: 'error',
      field,
      message: `${label}${item === undefined ? '' : ` for ${item}`} differs: ${describeValues(presented)}.`,
      values: presented,
      ...(item === undefined ? {} : { item }),
      ...(likelyWrong === undefined ? {} : { likelyWrong }),
    },
  ];
};
