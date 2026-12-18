import {
  PermissionFlagType,
  SystemPermissionFlag,
} from 'twenty-shared/constants';

import {
  computePermissionFlagsForRole,
  createPermissionsEvaluationDomain,
  evaluateRoleFlagPermission,
  evaluateRoleSetPermission,
  evaluateRoleSetToolPermission,
  validateRoleIdsSelection,
} from 'src/engine/metadata-modules/permissions/domain/permissions-evaluation.domain';
import { type RolePermissionSnapshot } from 'src/engine/metadata-modules/permissions/domain/permissions.port';

describe('permissions pure domain core', () => {
  const adminRole: RolePermissionSnapshot = {
    id: 'role-admin',
    canAccessAllTools: true,
    canUpdateAllSettings: true,
    grantedFlagUniversalIdentifiers: [],
  };

  const restrictedRole: RolePermissionSnapshot = {
    id: 'role-restricted',
    canAccessAllTools: false,
    canUpdateAllSettings: false,
    grantedFlagUniversalIdentifiers: [
      SystemPermissionFlag[PermissionFlagType.WORKFLOWS],
      SystemPermissionFlag[PermissionFlagType.SEND_EMAIL_TOOL],
    ],
  };

  it('evaluates settings and tool flags with base permission fallbacks', () => {
    expect(
      evaluateRoleFlagPermission(adminRole, PermissionFlagType.SECURITY),
    ).toBe(true);
    expect(
      evaluateRoleFlagPermission(restrictedRole, PermissionFlagType.WORKFLOWS),
    ).toBe(true);
    expect(
      evaluateRoleFlagPermission(restrictedRole, PermissionFlagType.SECURITY),
    ).toBe(false);
    expect(
      evaluateRoleFlagPermission(
        restrictedRole,
        PermissionFlagType.SEND_EMAIL_TOOL,
      ),
    ).toBe(true);
  });

  it('preserves role intersection, union, and bypass semantics', () => {
    expect(
      evaluateRoleSetPermission(
        { intersectionOf: ['role-admin', 'role-restricted'] },
        [adminRole, restrictedRole],
        PermissionFlagType.SECURITY,
      ),
    ).toBe(false);

    expect(
      evaluateRoleSetPermission(
        { intersectionOf: ['role-admin', 'role-restricted'] },
        [adminRole, restrictedRole],
        PermissionFlagType.WORKFLOWS,
      ),
    ).toBe(true);

    expect(
      evaluateRoleSetPermission(
        { unionOf: ['role-admin', 'role-restricted'] },
        [adminRole, restrictedRole],
        PermissionFlagType.SECURITY,
      ),
    ).toBe(true);

    expect(
      evaluateRoleSetPermission(
        { shouldBypassPermissionChecks: true },
        [],
        PermissionFlagType.SECURITY,
      ),
    ).toBe(true);
  });

  it('evaluates tool permissions and computes full flag maps', () => {
    expect(
      evaluateRoleSetToolPermission(
        { intersectionOf: ['role-admin', 'role-restricted'] },
        [adminRole, restrictedRole],
        PermissionFlagType.HTTP_REQUEST_TOOL,
      ),
    ).toBe(false);

    expect(
      evaluateRoleSetToolPermission(
        { intersectionOf: ['role-admin', 'role-restricted'] },
        [adminRole, restrictedRole],
        PermissionFlagType.SEND_EMAIL_TOOL,
      ),
    ).toBe(true);

    const flags = computePermissionFlagsForRole(restrictedRole);

    expect(flags[PermissionFlagType.WORKFLOWS]).toBe(true);
    expect(flags[PermissionFlagType.SECURITY]).toBe(false);
  });

  it('rejects empty or duplicate role id lists', () => {
    expect(() => validateRoleIdsSelection([])).toThrow('No role IDs provided');
    expect(() => validateRoleIdsSelection(['r-1', 'r-1'])).toThrow(
      'Duplicate role IDs provided',
    );
    expect(() => validateRoleIdsSelection(['r-1', 'r-2'])).not.toThrow();

    const port = createPermissionsEvaluationDomain();

    expect(port.isToolPermission(PermissionFlagType.SEND_EMAIL_TOOL)).toBe(
      true,
    );
  });
});
