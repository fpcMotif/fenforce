import { isDefined } from 'twenty-shared/utils';

import {
  type WorkspaceRecordMap,
  type WorkspaceScopedCriteria,
} from 'src/engine/twenty-orm/domain/workspace-orm.port';

// TypeORM drops `undefined` values from WHERE, which would emit an
// unscoped query.
export const assertWorkspaceId = (workspaceId: string): void => {
  if (workspaceId === undefined || workspaceId === null || workspaceId === '') {
    throw new Error(
      'WorkspaceScopedRepository: workspaceId must be a non-empty string.',
    );
  }
};

export const prependWorkspaceIdToCriteria = <
  TCriteria extends WorkspaceRecordMap,
>(
  workspaceId: string,
  clause: TCriteria,
): TCriteria => {
  if ('workspaceId' in clause) {
    throw new Error(
      'WorkspaceScopedRepository: do not include `workspaceId` in the WHERE clause — it is provided as the first argument and merged automatically.',
    );
  }

  return { workspaceId, ...clause };
};

export const mergeWorkspaceIdIntoWhereClauses = <
  TCriteria extends WorkspaceRecordMap,
>(
  workspaceId: string,
  where: TCriteria | TCriteria[] | undefined,
): TCriteria | TCriteria[] => {
  if (where === undefined) {
    return { workspaceId } as unknown as TCriteria;
  }

  if (Array.isArray(where)) {
    return where.map((clause) =>
      prependWorkspaceIdToCriteria(workspaceId, clause),
    );
  }

  return prependWorkspaceIdToCriteria(workspaceId, where);
};

export const stampWorkspaceIdOnRecordOrRecords = <
  TRecord extends WorkspaceRecordMap,
>(
  workspaceId: string,
  entity: TRecord | TRecord[],
): TRecord | TRecord[] => {
  if (Array.isArray(entity)) {
    return entity.map((item) => ({ ...item, workspaceId }));
  }

  return { ...entity, workspaceId };
};

export const extractUpsertConflictTargetFilters = <
  TRecord extends WorkspaceRecordMap,
>(
  entity: TRecord | TRecord[],
  conflictPathNames: string[],
): WorkspaceScopedCriteria<TRecord>[] => {
  if (
    conflictPathNames.length === 0 ||
    conflictPathNames.includes('workspaceId')
  ) {
    return [];
  }

  const entities = Array.isArray(entity) ? entity : [entity];

  return entities
    .map((item) =>
      conflictPathNames.reduce<WorkspaceScopedCriteria<TRecord>>(
        (target, path) => ({
          ...target,
          [path]: item[path],
        }),
        {},
      ),
    )
    .filter((target) =>
      Object.values(target).every((value) => isDefined(value)),
    );
};
