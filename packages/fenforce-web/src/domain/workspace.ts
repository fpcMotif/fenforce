import { isNonEmptyString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Data, Option, Schema } from 'effect';

const MembershipRoleSchema = Schema.Literals([
  'admin',
  'member',
  'seller',
  'manager',
]);

export type MembershipRole = typeof MembershipRoleSchema.Type;

export const BootstrapWorkspaceRoleSchema = Schema.Literals([
  'manager',
  'seller',
  'admin',
]);

export type BootstrapWorkspaceRole = typeof BootstrapWorkspaceRoleSchema.Type;

export const WorkspaceSummarySchema = Schema.Struct({
  workspaceId: Schema.String,
  name: Schema.String,
  role: MembershipRoleSchema,
});

export type WorkspaceSummary = typeof WorkspaceSummarySchema.Type;

export const WorkspaceListPageSchema = Schema.Struct({
  items: Schema.Array(WorkspaceSummarySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export type WorkspaceListPage = typeof WorkspaceListPageSchema.Type;

const ConvexPaginationPageSchema = Schema.Struct({
  page: Schema.Array(WorkspaceSummarySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.String,
});

export class WorkspaceActionError extends Data.TaggedError(
  'WorkspaceActionError',
)<{
  readonly reason: string;
}> {}

export const MAX_WORKSPACE_NAME_LENGTH = 120;

export const isSalesRole = (role: MembershipRole): boolean =>
  role === 'seller' || role === 'manager';

export const isBootstrapWorkspaceRole = (
  value: string,
): value is BootstrapWorkspaceRole =>
  value === 'manager' || value === 'seller' || value === 'admin';

export const validateWorkspaceName = (
  rawName: string,
): Option.Option<string> => {
  const trimmed = rawName.trim();

  if (
    !isNonEmptyString(trimmed) ||
    trimmed.length > MAX_WORKSPACE_NAME_LENGTH
  ) {
    return Option.none();
  }

  return Option.some(trimmed);
};

export const decodeWorkspaceSummary = (
  raw: Value | null | undefined,
): Option.Option<WorkspaceSummary> => {
  if (raw === null || raw === undefined) {
    return Option.none();
  }

  const decoded = Schema.decodeUnknownOption(WorkspaceSummarySchema)(raw);

  if (Option.isNone(decoded)) {
    return Option.none();
  }

  const { workspaceId, name, role } = decoded.value;

  if (!isNonEmptyString(workspaceId) || !isNonEmptyString(name)) {
    return Option.none();
  }

  return Option.some({ workspaceId, name, role });
};

export const decodeWorkspaceListPage = (
  raw: Value | null | undefined,
): Option.Option<WorkspaceListPage> => {
  if (raw === null || raw === undefined) {
    return Option.none();
  }

  const decoded = Schema.decodeUnknownOption(ConvexPaginationPageSchema)(raw);

  if (Option.isNone(decoded)) {
    return Option.none();
  }

  return Option.some({
    items: decoded.value.page,
    isDone: decoded.value.isDone,
    continueCursor: decoded.value.continueCursor,
  });
};
