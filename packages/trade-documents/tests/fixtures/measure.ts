import { checkDocuments, RULE_IDS, type CheckReport } from '../../index';
import {
  createDocumentSets,
  createHarmlessVariants,
  type DocumentSet,
} from './document-sets';
import { plantErrors, type PlantedError } from './planted-errors';

export const checkSet = (
  { name: _name, ...request }: DocumentSet,
  enabledRules = RULE_IDS,
): CheckReport =>
  checkDocuments({
    ...request,
    skipRules: RULE_IDS.filter((id) => !enabledRules.includes(id)),
  });

const isNamedAsUnchecked = (
  { notCompared }: CheckReport,
  { document, field }: PlantedError,
) =>
  notCompared.some(
    (unchecked) =>
      unchecked.document === document &&
      (unchecked.field === field ||
        (unchecked.field === 'lines' && field.startsWith('lines.'))),
  );

export type Measurement = {
  planted: number;
  caught: number;
  namedAsUnchecked: PlantedError[];
  silentlyMissed: PlantedError[];
};

const measure = (
  errors: PlantedError[],
  enabledRules: string[],
): Measurement => {
  const missed = errors
    .map((error) => ({
      error,
      report: checkSet(error.documentSet, enabledRules),
    }))
    .filter(({ report }) => report.findings.length === 0);
  return {
    planted: errors.length,
    caught: errors.length - missed.length,
    namedAsUnchecked: missed
      .filter(({ error, report }) => isNamedAsUnchecked(report, error))
      .map(({ error }) => error),
    silentlyMissed: missed
      .filter(({ error, report }) => !isNamedAsUnchecked(report, error))
      .map(({ error }) => error),
  };
};

const PLANTED = createDocumentSets().flatMap(plantErrors);
const WRONG_VALUES = PLANTED.filter(({ mistake }) => mistake !== 'left out');
const LEFT_OUT = PLANTED.filter(({ mistake }) => mistake === 'left out');

export const measureWrongValues = (enabledRules = RULE_IDS) =>
  measure(WRONG_VALUES, enabledRules);
export const measureLeftOut = (enabledRules = RULE_IDS) =>
  measure(LEFT_OUT, enabledRules);

export const HARMLESS_SETS = [
  ...createDocumentSets(),
  ...createHarmlessVariants(),
];

export const findFalseAlarms = (enabledRules = RULE_IDS) =>
  HARMLESS_SETS.filter(
    (documentSet) => checkSet(documentSet, enabledRules).findings.length > 0,
  ).map(({ name }) => name);
