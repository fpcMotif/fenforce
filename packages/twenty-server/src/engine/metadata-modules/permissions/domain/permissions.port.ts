import { type PermissionFlagType } from 'twenty-shared/constants';

export type PermissionFlagsMap = Record<PermissionFlagType, boolean>;

export type RolePermissionSnapshot = {
  id: string;
  canAccessAllTools: boolean;
  canUpdateAllSettings: boolean;
  grantedFlagUniversalIdentifiers: readonly string[];
};

export type RoleSetSelection =
  | { shouldBypassPermissionChecks: true }
  | { intersectionOf: string[] }
  | { unionOf: string[] };

export type PermissionsEvaluationPort = {
  isToolPermission(flag: string): boolean;
  createDefaultPermissionFlags(): PermissionFlagsMap;
  evaluateRolePermission(
    role: RolePermissionSnapshot,
    flag: PermissionFlagType,
  ): boolean;
  evaluateRoleSetPermission(
    selection: RoleSetSelection,
    roles: readonly RolePermissionSnapshot[],
    flag: PermissionFlagType,
  ): boolean;
  evaluateRoleSetToolPermission(
    selection: RoleSetSelection,
    roles: readonly RolePermissionSnapshot[],
    flag: PermissionFlagType,
  ): boolean;
};
