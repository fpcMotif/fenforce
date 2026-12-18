# Legacy dependency patch retirement tracker

This document tracks the custom dependency patches pinned in root [`package.json`](../../package.json) (`patchedDependencies`) for `@nestjs/graphql@13.4.5` and `typeorm@0.3.31`, records the server callers that still require each patch, and defines the criteria for retiring each patch as callers cross extracted domain port boundaries.

## 1. `@nestjs/graphql@13.4.5` (`patches/@nestjs-graphql-npm-13.4.5-2bf8ea7c63.patch`)

### Why the patch exists
Twenty mounts three separate GraphQL schemas (`core`, `metadata`, `admin`) inside the same NestJS process. The patch extends `@nestjs/graphql` with:
- `GqlModuleOptions.resolverSchemaScope?: 'core' | 'metadata' | 'admin'`
- `RESOLVER_SCHEMA_SCOPE` metadata filtering in `ResolversExplorerService`
- Reachable-type graph pruning (`computeReachableTypes`) in `GraphQLSchemaFactory` and `TypeDefinitionsGenerator`
- Link-cache-only clearing in `TypeDefinitionsStorage.clear()` so generating multiple schemas in one process does not wipe previously registered type maps

### Callers still requiring this patch
- `packages/twenty-server/src/engine/api/graphql/graphql-config/constants/resolver-schema-scope-key.constant.ts` (`RESOLVER_SCHEMA_SCOPE_KEY`)
- `packages/twenty-server/src/engine/api/graphql/graphql-config/decorators/core-resolver.decorator.ts`
- `packages/twenty-server/src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator.ts`
- `packages/twenty-server/src/engine/api/graphql/graphql-config/decorators/admin-resolver.decorator.ts`
- `packages/twenty-server/src/engine/api/graphql/graphql-config/graphql-config.service.ts` (`resolverSchemaScope: 'core'`)
- `packages/twenty-server/src/engine/api/graphql/metadata.module-factory.ts` (`resolverSchemaScope: 'metadata'`)
- `packages/twenty-server/src/engine/api/graphql/admin-panel.module-factory.ts` (`resolverSchemaScope: 'admin'`)

### Removal criteria
Remove `patches/@nestjs-graphql-npm-13.4.5-2bf8ea7c63.patch` and its `patchedDependencies` entry once **either**:
1. All three GraphQL compatibility endpoints (`core`, `metadata`, `admin`) are retired or served through standalone schema adapters backed by Convex and extracted domain ports (no multi-schema NestJS `@nestjs/graphql` code-first generation in the same process), **or**
2. Upstream `@nestjs/graphql` supports native per-schema resolver scoping and multi-schema type-definition isolation and all seven caller files above are migrated to the upstream option.

## 2. `typeorm@0.3.31` (`packages/twenty-server/patches/typeorm+0.3.31.patch`)

### Why the patch exists
The patch modifies two TypeORM internals:
1. `common/PickKeysByType.d.ts`: excludes `null` before checking property assignability (`Exclude<T[P], null> extends U`) so TypeORM query methods accept nullable columns (such as `increment`, `decrement`, `maximum`).
2. `query-builder/result/DeleteResult.d.ts` and `DeleteResult.js`: adds `generatedMaps: ObjectLiteral[]` to `DeleteResult` so delete queries with `RETURNING` expose hydrated entity-shaped records consistently with `InsertResult` and `UpdateResult`.

### Callers still requiring this patch
- ORM repository adapters:
  - `packages/twenty-server/src/engine/twenty-orm/repository/workspace-repository.ts` (populates `generatedMaps` on insert/update/delete results)
  - `packages/twenty-server/src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository.ts` (reads `generatedMaps` from `upsert` and delegates `maximum`/`increment`/`decrement` to TypeORM `Repository`)
- Common query runners:
  - `packages/twenty-server/src/engine/api/common/common-query-runners/common-create-many-query-runner/common-create-many-query-runner.service.ts` (accumulates `generatedMaps` across insert/update batches)
- Domain modules still consuming TypeORM mutation results directly:
  - `packages/twenty-server/src/modules/emailing/services/message-campaign-lifecycle.service.ts`
  - `packages/twenty-server/src/modules/emailing/services/message-campaign-batch-delivery.service.ts`
  - `packages/twenty-server/src/modules/emailing/services/message-campaign-delivery.service.ts`
  - `packages/twenty-server/src/modules/emailing/services/message-campaign-delivery-feedback.service.ts`
  - `packages/twenty-server/src/modules/workflow/workflow-builder/workflow-version/workflow-version.workspace-service.ts`
  - `packages/twenty-server/src/modules/workflow/common/query-hooks/workflow-create-many.post-query.hook.ts`

### Removal criteria
Remove `packages/twenty-server/patches/typeorm+0.3.31.patch` and its `patchedDependencies` entry once:
1. All callers above cross the `WorkspaceOrmPort` / `WorkspaceScopedRepositoryPort` boundary and consume plain domain `WorkspaceMutationResult<TRecord>` (`{ affectedCount, generatedRecords }`) instead of TypeORM's `DeleteResult.generatedMaps`.
2. No `twenty-server` caller invokes TypeORM `Repository.maximum`, `increment`, or `decrement` with nullable-column keys relying on the patched `PickKeysByType` definition (verified by `tsc --noEmit` without the patch applied).
