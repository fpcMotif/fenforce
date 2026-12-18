import {
  computeBaseQueryComplexity,
  evaluateQueryComplexity,
  resolveReplicaRouting,
  stripExcludedFieldsFromRecord,
} from 'src/engine/api/common/domain/common-query-execution.domain';

describe('api/common pure domain core', () => {
  it('computes base query complexity and enforces complexity limits', () => {
    expect(computeBaseQueryComplexity(undefined)).toBe(1);
    expect(computeBaseQueryComplexity(4)).toBe(5);

    expect(
      evaluateQueryComplexity({
        relationFieldsCount: 2,
        hasAtLeastTwoNestedOneToManyRelations: true,
        maximumComplexity: 10,
      }),
    ).toEqual({
      ok: false,
      code: 'NESTED_ONE_TO_MANY_LIMIT_EXCEEDED',
      maximumComplexity: 10,
    });

    expect(
      evaluateQueryComplexity({
        relationFieldsCount: 10,
        hasAtLeastTwoNestedOneToManyRelations: false,
        maximumComplexity: 10,
      }),
    ).toEqual({
      ok: false,
      code: 'COMPLEXITY_LIMIT_EXCEEDED',
      complexity: 11,
      maximumComplexity: 10,
    });

    expect(
      evaluateQueryComplexity({
        relationFieldsCount: 3,
        hasAtLeastTwoNestedOneToManyRelations: false,
        maximumComplexity: 10,
      }),
    ).toEqual({ ok: true, complexity: 4 });
  });

  it('routes read-only runners to replica and write runners to primary', () => {
    expect(resolveReplicaRouting(true)).toEqual({ useReplica: true });
    expect(resolveReplicaRouting(false)).toEqual({ useReplica: false });
  });

  it('strips relation fields while preserving scalar column fields', () => {
    const record = {
      id: 'rec-1',
      name: 'Acme',
      company: { id: 'comp-1' },
      companyId: 'comp-1',
    };

    expect(
      stripExcludedFieldsFromRecord(record, (field) => field === 'company'),
    ).toEqual({
      id: 'rec-1',
      name: 'Acme',
      companyId: 'comp-1',
    });
  });
});
