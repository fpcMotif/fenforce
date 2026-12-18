import { isDefined } from 'twenty-shared/utils';
import {
  type DeepPartial,
  type DeleteResult,
  type EntityManager,
  type FindManyOptions,
  type FindOneOptions,
  type FindOptionsWhere,
  type InsertResult,
  Not,
  type Repository,
  type SelectQueryBuilder,
  type UpdateResult,
} from 'typeorm';
import { type QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { type UpsertOptions } from 'typeorm/repository/UpsertOptions';

import {
  assertWorkspaceId,
  extractUpsertConflictTargetFilters,
  mergeWorkspaceIdIntoWhereClauses,
  prependWorkspaceIdToCriteria,
  stampWorkspaceIdOnRecordOrRecords,
} from 'src/engine/twenty-orm/domain/workspace-scoped-repository.domain';
import { type WorkspaceRecordMap } from 'src/engine/twenty-orm/domain/workspace-orm.port';
import { type WorkspaceScopedEntity } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-entity.type';

// For workspace-data entities, use WorkspaceRepository instead.
export class WorkspaceScopedRepository<T extends WorkspaceScopedEntity> {
  constructor(private readonly repository: Repository<T>) {}

  findOne(workspaceId: string, options: FindOneOptions<T>): Promise<T | null> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.findOne({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options.where),
    });
  }

  findOneOrFail(workspaceId: string, options: FindOneOptions<T>): Promise<T> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.findOneOrFail({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options.where),
    });
  }

  findOneBy(
    workspaceId: string,
    where: FindOptionsWhere<T>,
  ): Promise<T | null> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.findOneBy(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, where),
    );
  }

  find(workspaceId: string, options?: FindManyOptions<T>): Promise<T[]> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.find({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options?.where),
    });
  }

  count(workspaceId: string, options?: FindManyOptions<T>): Promise<number> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.count({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options?.where),
    });
  }

  findAndCount(
    workspaceId: string,
    options?: FindManyOptions<T>,
  ): Promise<[T[], number]> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.findAndCount({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options?.where),
    });
  }

  exists(workspaceId: string, options?: FindManyOptions<T>): Promise<boolean> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.exists({
      ...options,
      where: this.mergeWorkspaceIdIntoWhere(workspaceId, options?.where),
    });
  }

  existsBy(workspaceId: string, where: FindOptionsWhere<T>): Promise<boolean> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.existsBy(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, where),
    );
  }

  maximum(
    workspaceId: string,
    columnName: string,
    where?: FindOptionsWhere<T>,
  ): Promise<number | null> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.maximum(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      columnName as any,
      where
        ? this.mergeWorkspaceIdIntoCriteria(workspaceId, where)
        : ({ workspaceId } as FindOptionsWhere<T>),
    );
  }

  update(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
    partialEntity: QueryDeepPartialEntity<T>,
  ): Promise<UpdateResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.update(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria),
      partialEntity,
    );
  }

  increment(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
    propertyPath: string,
    value: number | string,
  ): Promise<UpdateResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.increment(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria),
      propertyPath,
      value,
    );
  }

  decrement(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
    propertyPath: string,
    value: number | string,
  ): Promise<UpdateResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.decrement(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria),
      propertyPath,
      value,
    );
  }

  delete(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
  ): Promise<DeleteResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.delete(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria),
    );
  }

  async deleteAndReturn(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
  ): Promise<T[]> {
    this.assertWorkspaceId(workspaceId);

    const { raw } = await this.repository
      .createQueryBuilder()
      .delete()
      .from(this.repository.target)
      .where(this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria))
      .returning('*')
      .execute();

    return ((raw ?? []) as Record<string, unknown>[]).map((row) =>
      this.repository.create(this.hydrateRawRow(row)),
    );
  }

  // DELETE ... RETURNING hands back raw driver output, which skips the
  // hydration a find would do, so column transformers have to be applied by
  // hand: a bigint column would otherwise read back as a string.
  private hydrateRawRow(row: Record<string, unknown>): DeepPartial<T> {
    const { driver } = this.repository.manager.connection;

    return Object.fromEntries(
      this.repository.metadata.columns.map((column) => [
        column.propertyName,
        driver.prepareHydratedValue(row[column.databaseName], column),
      ]),
    ) as DeepPartial<T>;
  }

  softDelete(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
  ): Promise<UpdateResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.softDelete(
      this.mergeWorkspaceIdIntoCriteria(workspaceId, criteria),
    );
  }

  // save / saveMany / softRemove / recover / remove are intentionally absent.
  // TypeORM's entity-based methods use only the primary key in the WHERE
  // clause, so stamping workspaceId on the entity object does not add an
  // AND workspace_id = ? guard to the SQL. A leaked entity id could act on a
  // row from a different workspace and silently reassign its workspaceId.
  // The criteria-based methods either cannot target an existing row or
  // always carry workspaceId in the WHERE clause.

  insert(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[],
  ): Promise<InsertResult> {
    this.assertWorkspaceId(workspaceId);

    return this.repository.insert(
      this.stampWorkspaceIdOnEntities(workspaceId, entity),
    );
  }

  async insertAndReturnOne(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T>,
  ): Promise<T> {
    this.assertWorkspaceId(workspaceId);

    const { raw } = await this.repository
      .createQueryBuilder()
      .insert()
      .values(
        this.stampWorkspaceIdOnEntities(
          workspaceId,
          entity,
        ) as QueryDeepPartialEntity<T>,
      )
      .returning('*')
      .execute();

    const [persistedRow] = raw as DeepPartial<T>[];

    if (!isDefined(persistedRow)) {
      throw new Error(
        'WorkspaceScopedRepository.insertAndReturnOne: insert returned no row.',
      );
    }

    return this.repository.create(persistedRow);
  }

  async upsert(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[],
    conflictPathsOrOptions: string[] | UpsertOptions<T>,
  ): Promise<InsertResult> {
    this.assertWorkspaceId(workspaceId);

    await this.assertConflictTargetsBelongToWorkspace(
      workspaceId,
      entity,
      conflictPathsOrOptions,
    );

    return this.repository.upsert(
      this.stampWorkspaceIdOnEntities(workspaceId, entity),
      conflictPathsOrOptions,
    );
  }

  async upsertAndReturnOne(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T>,
    conflictPaths: string[],
  ): Promise<T> {
    this.assertWorkspaceId(workspaceId);

    await this.assertConflictTargetsBelongToWorkspace(
      workspaceId,
      entity,
      conflictPaths,
    );

    const { generatedMaps } = await this.repository.upsert(
      this.stampWorkspaceIdOnEntities(workspaceId, entity),
      { conflictPaths, returning: '*' },
    );

    const [persistedRow] = generatedMaps;

    if (!isDefined(persistedRow)) {
      throw new Error(
        'WorkspaceScopedRepository.upsertAndReturnOne: upsert returned no row.',
      );
    }

    return this.repository.create(persistedRow as DeepPartial<T>);
  }

  // Escape hatch. Caller MUST add the workspaceId predicate themselves.
  createQueryBuilder(alias?: string): SelectQueryBuilder<T> {
    return this.repository.createQueryBuilder(alias);
  }

  createScopedQueryBuilder(
    workspaceId: string,
    alias: string,
  ): SelectQueryBuilder<T> {
    this.assertWorkspaceId(workspaceId);

    return this.repository
      .createQueryBuilder(alias)
      .where(`${alias}.workspaceId = :workspaceId`, { workspaceId });
  }

  withManager(manager: EntityManager): WorkspaceScopedRepository<T> {
    return new WorkspaceScopedRepository<T>(
      manager.getRepository(this.repository.target),
    );
  }

  private assertWorkspaceId(workspaceId: string): void {
    assertWorkspaceId(workspaceId);
  }

  private mergeWorkspaceIdIntoWhere(
    workspaceId: string,
    where: FindOneOptions<T>['where'] | undefined,
  ): FindOptionsWhere<T> | FindOptionsWhere<T>[] {
    return mergeWorkspaceIdIntoWhereClauses(
      workspaceId,
      where as WorkspaceRecordMap | WorkspaceRecordMap[] | undefined,
    ) as FindOptionsWhere<T> | FindOptionsWhere<T>[];
  }

  private mergeWorkspaceIdIntoCriteria(
    workspaceId: string,
    criteria: FindOptionsWhere<T>,
  ): FindOptionsWhere<T> {
    return prependWorkspaceIdToCriteria(
      workspaceId,
      criteria as WorkspaceRecordMap,
    ) as FindOptionsWhere<T>;
  }

  // ON CONFLICT matches on the conflict target alone. When that target does
  // not contain workspaceId, a row from another workspace can satisfy it and
  // the DO UPDATE would overwrite that row and reassign its workspaceId.
  private async assertConflictTargetsBelongToWorkspace(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[],
    conflictPathsOrOptions: string[] | UpsertOptions<T>,
  ): Promise<void> {
    const conflictPaths = Array.isArray(conflictPathsOrOptions)
      ? conflictPathsOrOptions
      : (conflictPathsOrOptions.conflictPaths ?? []);

    const conflictPathNames = Array.isArray(conflictPaths)
      ? conflictPaths
      : Object.keys(conflictPaths);

    const conflictTargets = extractUpsertConflictTargetFilters(
      entity as WorkspaceRecordMap | WorkspaceRecordMap[],
      conflictPathNames,
    ) as FindOptionsWhere<T>[];

    if (conflictTargets.length === 0) {
      return;
    }

    const foreignRow = await this.repository.findOne({
      where: conflictTargets.map((target) => ({
        ...target,
        workspaceId: Not(workspaceId),
      })),
      withDeleted: true,
    });

    if (isDefined(foreignRow)) {
      throw new Error(
        `WorkspaceScopedRepository: upsert conflict target (${conflictPathNames.join(', ')}) matches a row owned by another workspace.`,
      );
    }
  }

  private stampWorkspaceIdOnEntities(
    workspaceId: string,
    entity: QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[],
  ): QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[] {
    return stampWorkspaceIdOnRecordOrRecords(
      workspaceId,
      entity as WorkspaceRecordMap | WorkspaceRecordMap[],
    ) as QueryDeepPartialEntity<T> | QueryDeepPartialEntity<T>[];
  }
}
