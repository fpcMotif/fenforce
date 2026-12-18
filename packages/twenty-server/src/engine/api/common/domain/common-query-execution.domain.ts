import {
  type CommonQueryComplexityEvaluation,
  type CommonQueryComplexityInput,
  type CommonReplicaRouting,
} from 'src/engine/api/common/domain/common-query-execution.port';

export const computeBaseQueryComplexity = (
  relationFieldsCount: number | undefined,
): number => 1 + (relationFieldsCount ?? 0);

export const evaluateQueryComplexity = ({
  relationFieldsCount,
  hasAtLeastTwoNestedOneToManyRelations,
  maximumComplexity,
}: CommonQueryComplexityInput): CommonQueryComplexityEvaluation => {
  if (hasAtLeastTwoNestedOneToManyRelations) {
    return {
      ok: false,
      code: 'NESTED_ONE_TO_MANY_LIMIT_EXCEEDED',
      maximumComplexity,
    };
  }

  const complexity = computeBaseQueryComplexity(relationFieldsCount);

  if (complexity > maximumComplexity) {
    return {
      ok: false,
      code: 'COMPLEXITY_LIMIT_EXCEEDED',
      complexity,
      maximumComplexity,
    };
  }

  return { ok: true, complexity };
};

export const resolveReplicaRouting = (
  isReadOnly: boolean,
): CommonReplicaRouting => ({
  useReplica: isReadOnly,
});

export const stripExcludedFieldsFromRecord = <
  TRecord extends Record<string, unknown>,
>(
  record: TRecord,
  isFieldExcluded: (fieldName: string) => boolean,
): Partial<TRecord> => {
  const filteredRecord: Record<string, unknown> = {};

  for (const [fieldName, value] of Object.entries(record)) {
    if (isFieldExcluded(fieldName)) {
      continue;
    }

    filteredRecord[fieldName] = value;
  }

  return filteredRecord as Partial<TRecord>;
};
