import { SettingsOptionCardContentSwitch } from '@/settings/components/SettingsOptions/SettingsOptionCardContentSwitch';
import { SettingsRolePermissionsSettingsTableHeader } from '@/settings/roles/role-permissions/permission-flags/components/SettingsRolePermissionsSettingsTableHeader';
import { SettingsRolePermissionsSettingsTableRow } from '@/settings/roles/role-permissions/permission-flags/components/SettingsRolePermissionsSettingsTableRow';
import { useSettingsRolePermissionFlagConfig } from '@/settings/roles/role-permissions/permission-flags/hooks/useSettingsRolePermissionFlagConfig';
import { useRolePermissionFlagConfig } from '@/settings/roles/role-permissions/permission-flags/hooks/useRolePermissionFlagConfig';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useSetAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useSetAtomFamilyState';
import { t } from '@lingui/core/macro';
import { Section } from 'twenty-ui/components';
import { IconSettings } from 'twenty-ui/icon';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';
import { Card } from 'twenty-ui/primitives/surfaces';

import styles from './SettingsRolePermissionsSettingsSection.module.css';

type SettingsRolePermissionsSettingsSectionProps = {
  roleId: string;
  isEditable: boolean;
};

export const SettingsRolePermissionsSettingsSection = ({
  roleId,
  isEditable,
}: SettingsRolePermissionsSettingsSectionProps) => {
  const settingsDraftRole = useAtomFamilyStateValue(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const setSettingsDraftRole = useSetAtomFamilyState(
    settingsDraftRoleFamilyState,
    roleId,
  );

  const standardSettingsPermissionsConfig = useSettingsRolePermissionFlagConfig(
    {
      assignmentCapabilities: {
        canBeAssignedToAgents: settingsDraftRole.canBeAssignedToAgents,
        canBeAssignedToUsers: settingsDraftRole.canBeAssignedToUsers,
        canBeAssignedToApiKeys: settingsDraftRole.canBeAssignedToApiKeys,
      },
    },
  );

  const settingsPermissionsConfig = useRolePermissionFlagConfig({
    permissionType: 'settings',
    standardPermissionsConfig: standardSettingsPermissionsConfig,
  });

  const shouldShowAllAccessToggle =
    !settingsDraftRole.canBeAssignedToAgents ||
    settingsDraftRole.canBeAssignedToUsers;

  return (
    <Section.Root>
      <Section.Header title={t`Layout`} description={t`Layout permissions`} />
      {shouldShowAllAccessToggle && (
        <div className={styles.cardContainer}>
          <Card.Root rounded>
            <SettingsOptionCardContentSwitch
              Icon={IconSettings}
              title={t`Layout All Access`}
              description={t`Full access to layout permissions`}
              checked={settingsDraftRole.canUpdateAllSettings}
              disabled={!isEditable}
              onChange={() => {
                setSettingsDraftRole({
                  ...settingsDraftRole,
                  canUpdateAllSettings: !settingsDraftRole.canUpdateAllSettings,
                });
              }}
            />
          </Card.Root>
        </div>
      )}
      <AnimatedExpandableContainer
        isExpanded={
          !shouldShowAllAccessToggle || !settingsDraftRole.canUpdateAllSettings
        }
        dimension="height"
        animationDurations={{
          opacity: 0.2,
          size: 0.4,
        }}
        mode="scroll-height"
        containAnimation={false}
      >
        <div className={styles.table}>
          <SettingsRolePermissionsSettingsTableHeader
            roleId={roleId}
            settingsPermissionsConfig={settingsPermissionsConfig}
            isEditable={isEditable}
          />
          <div className={styles.tableRows}>
            {settingsPermissionsConfig.map((permission) => (
              <SettingsRolePermissionsSettingsTableRow
                key={permission.key}
                roleId={roleId}
                permission={permission}
                isEditable={isEditable}
              />
            ))}
          </div>
        </div>
      </AnimatedExpandableContainer>
    </Section.Root>
  );
};
