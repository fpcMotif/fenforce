import {
  PermissionFlagType,
  SystemPermissionFlag,
} from 'twenty-shared/constants';

import { TOOL_PERMISSION_FLAGS } from 'src/engine/metadata-modules/permissions/constants/tool-permission-flags';
import {
  type PermissionFlagsMap,
  type PermissionsEvaluationPort,
  type RolePermissionSnapshot,
  type RoleSetSelection,
} from 'src/engine/metadata-modules/permissions/domain/permissions.port';

export const isToolPermissionFlag = (feature: string): boolean =>
  TOOL_PERMISSION_FLAGS.includes(feature);

export const createDefaultPermissionFlags = (): PermissionFlagsMap => ({
  [PermissionFlagType.API_KEYS_AND_WEBHOOKS]: false,
  [PermissionFlagType.WORKSPACE]: false,
  [PermissionFlagType.WORKSPACE_MEMBERS]: false,
  [PermissionFlagType.ROLES]: false,
  [PermissionFlagType.DATA_MODEL]: false,
  [PermissionFlagType.SECURITY]: false,
  [PermissionFlagType.WORKFLOWS]: false,
  [PermissionFlagType.APPLICATIONS]: false,
  [PermissionFlagType.LAYOUTS]: false,
  [PermissionFlagType.VIEWS]: false,
  [PermissionFlagType.BILLING]: false,
  [PermissionFlagType.AI_SETTINGS]: false,
  [PermissionFlagType.AI]: false,
  [PermissionFlagType.UPLOAD_FILE]: false,
  [PermissionFlagType.DOWNLOAD_FILE]: false,
  [PermissionFlagType.SEND_EMAIL_TOOL]: false,
  [PermissionFlagType.CREATE_CALENDAR_EVENT_TOOL]: false,
  [PermissionFlagType.HTTP_REQUEST_TOOL]: false,
  [PermissionFlagType.CODE_INTERPRETER_TOOL]: false,
  [PermissionFlagType.IMPORT_CSV]: false,
  [PermissionFlagType.EXPORT_CSV]: false,
  [PermissionFlagType.CONNECTED_ACCOUNTS]: false,
  [PermissionFlagType.IMPERSONATE]: false,
  [PermissionFlagType.SSO_BYPASS]: false,
  [PermissionFlagType.PROFILE_INFORMATION]: false,
  [PermissionFlagType.MARKETPLACE_APPS]: false,
});

export const roleSnapshotHasPermissionFlag = (
  role: RolePermissionSnapshot,
  flag: PermissionFlagType,
): boolean => {
  const flagUniversalIdentifier = SystemPermissionFlag[flag];

  return role.grantedFlagUniversalIdentifiers.includes(flagUniversalIdentifier);
};

export const evaluateRoleFlagPermission = (
  role: RolePermissionSnapshot,
  flag: PermissionFlagType,
): boolean => {
  const hasBasePermission = isToolPermissionFlag(flag)
    ? role.canAccessAllTools
    : role.canUpdateAllSettings;

  if (hasBasePermission === true) {
    return true;
  }

  return roleSnapshotHasPermissionFlag(role, flag);
};

export const computePermissionFlagsForRole = (
  role: RolePermissionSnapshot,
): PermissionFlagsMap => {
  const defaults = createDefaultPermissionFlags();

  return Object.values(PermissionFlagType).reduce<PermissionFlagsMap>(
    (acc, feature) => ({
      ...acc,
      [feature]: evaluateRoleFlagPermission(role, feature),
    }),
    defaults,
  );
};

export const validateRoleIdsSelection = (roleIds: readonly string[]): void => {
  if (roleIds.length === 0) {
    throw new Error('No role IDs provided');
  }

  if (new Set(roleIds).size !== roleIds.length) {
    throw new Error('Duplicate role IDs provided');
  }
};

export const evaluateRoleSetPermission = (
  selection: RoleSetSelection,
  roles: readonly RolePermissionSnapshot[],
  flag: PermissionFlagType,
): boolean => {
  if ('shouldBypassPermissionChecks' in selection) {
    return true;
  }

  const useIntersection = 'intersectionOf' in selection;
  const checkRole = (role: RolePermissionSnapshot) =>
    evaluateRoleFlagPermission(role, flag);

  return useIntersection ? roles.every(checkRole) : roles.some(checkRole);
};

export const evaluateRoleSetToolPermission = (
  selection: RoleSetSelection,
  roles: readonly RolePermissionSnapshot[],
  flag: PermissionFlagType,
): boolean => {
  if ('shouldBypassPermissionChecks' in selection) {
    return true;
  }

  const useIntersection = 'intersectionOf' in selection;
  const checkRole = (role: RolePermissionSnapshot) =>
    role.canAccessAllTools === true ||
    roleSnapshotHasPermissionFlag(role, flag);

  return useIntersection ? roles.every(checkRole) : roles.some(checkRole);
};

export const createPermissionsEvaluationDomain =
  (): PermissionsEvaluationPort => ({
    isToolPermission: isToolPermissionFlag,
    createDefaultPermissionFlags,
    evaluateRolePermission: evaluateRoleFlagPermission,
    evaluateRoleSetPermission,
    evaluateRoleSetToolPermission,
  });
