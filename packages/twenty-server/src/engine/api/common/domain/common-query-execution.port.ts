export type CommonQueryComplexityInput = {
  relationFieldsCount: number;
  hasAtLeastTwoNestedOneToManyRelations: boolean;
  maximumComplexity: number;
};

export type CommonQueryComplexityEvaluation =
  | { ok: true; complexity: number }
  | {
      ok: false;
      code: 'NESTED_ONE_TO_MANY_LIMIT_EXCEEDED' | 'COMPLEXITY_LIMIT_EXCEEDED';
      complexity?: number;
      maximumComplexity: number;
    };

export type CommonReplicaRouting = {
  useReplica: boolean;
};

export type CommonQueryExecutionPort<
  TArgs = unknown,
  TContext = unknown,
  TResult = unknown,
> = {
  execute(args: TArgs, context: TContext): Promise<TResult>;
};
