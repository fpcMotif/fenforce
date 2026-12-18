export type WorkspaceEntityRecord = object;

export type WorkspaceRecordMap = Record<string, unknown>;

export type WorkspaceRepositoryOptions = {
  useReplica?: boolean;
  shouldSkipEventEmission?: boolean;
};

export type WorkspaceMutationResult<
  TRecord extends WorkspaceEntityRecord = WorkspaceRecordMap,
> = {
  affectedCount: number | null;
  generatedRecords: TRecord[];
};

export type WorkspaceScopedCriteria<
  TRecord extends WorkspaceRecordMap = WorkspaceRecordMap,
> = Partial<Record<keyof TRecord & string, unknown>>;

export type WorkspaceScopedQueryOptions<
  TRecord extends WorkspaceRecordMap = WorkspaceRecordMap,
> = {
  where?: WorkspaceScopedCriteria<TRecord> | WorkspaceScopedCriteria<TRecord>[];
  take?: number;
  skip?: number;
  withDeleted?: boolean;
};

export type WorkspaceScopedRepositoryPort<
  TRecord extends WorkspaceRecordMap = WorkspaceRecordMap,
> = {
  findOne(
    workspaceId: string,
    options: WorkspaceScopedQueryOptions<TRecord>,
  ): Promise<TRecord | null>;
  find(
    workspaceId: string,
    options?: WorkspaceScopedQueryOptions<TRecord>,
  ): Promise<TRecord[]>;
  count(
    workspaceId: string,
    options?: WorkspaceScopedQueryOptions<TRecord>,
  ): Promise<number>;
  exists(
    workspaceId: string,
    options?: WorkspaceScopedQueryOptions<TRecord>,
  ): Promise<boolean>;
};

export type WorkspaceTransactionScopePort<TRepository = unknown> = {
  getRepository<TRecord extends WorkspaceEntityRecord = WorkspaceEntityRecord>(
    objectMetadataName: string,
    permissionOptions?: unknown,
  ): TRepository;
  afterCommit(callback: () => Promise<void> | void): void;
};

export type WorkspaceOrmPort<
  TRepository = unknown,
  TAuthContext = unknown,
  TTransactionScope extends WorkspaceTransactionScopePort<TRepository> =
    WorkspaceTransactionScopePort<TRepository>,
> = {
  getRepository<TRecord extends WorkspaceEntityRecord = WorkspaceEntityRecord>(
    objectMetadataName: string,
    permissionOptions?: unknown,
    repositoryOptions?: WorkspaceRepositoryOptions,
  ): TRepository;
  runInWorkspaceTransaction<TResult>(
    work: (transactionScope: TTransactionScope) => Promise<TResult>,
  ): Promise<TResult>;
  executeInWorkspaceContext<TResult>(
    fn: () => TResult | Promise<TResult>,
    authContext?: TAuthContext,
    options?: { lite?: boolean },
  ): Promise<TResult>;
};
