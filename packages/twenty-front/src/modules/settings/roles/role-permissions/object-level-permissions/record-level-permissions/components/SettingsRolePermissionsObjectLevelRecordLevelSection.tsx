import { t } from '@lingui/core/macro';
import { Section } from 'twenty-ui/components';
import { IconArrowUp, IconLock } from 'twenty-ui/icon';
import { Card } from 'twenty-ui/primitives/surfaces';

import { billingState } from '@/client-config/states/billingState';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsOptionCardContentButton } from '@/settings/components/SettingsOptions/SettingsOptionCardContentButton';
import { SettingsRolePermissionsObjectLevelRecordLevelPermissionFilterBuilder } from '@/settings/roles/role-permissions/object-level-permissions/record-level-permissions/components/SettingsRolePermissionsObjectLevelRecordLevelPermissionFilterBuilder';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { SettingsPath } from 'twenty-shared/types';
import { Button } from 'twenty-ui/primitives/input';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { OrganizationAdornment } from '~/pages/settings/enterprise/components/OrganizationAdornment';

import styles from './SettingsRolePermissionsObjectLevelRecordLevelSection.module.css';

type SettingsRolePermissionsObjectLevelRecordLevelSectionProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
  roleId: string;
  hasOrganizationPlan: boolean;
};

export const SettingsRolePermissionsObjectLevelRecordLevelSection = ({
  objectMetadataItem,
  roleId,
  hasOrganizationPlan,
}: SettingsRolePermissionsObjectLevelRecordLevelSectionProps) => {
  const navigateSettings = useNavigateSettings();
  const billing = useAtomStateValue(billingState);
  const isBillingEnabled = billing?.isBillingEnabled ?? false;

  if (!hasOrganizationPlan) {
    return (
      <Section.Root>
        <Section.Header
          title={t`Record-level`}
          description={t`Ability to filter the records a user can interact with`}
          adornment={<OrganizationAdornment />}
        />
        <div className={styles.cardContainer}>
          <Card.Root rounded>
            <SettingsOptionCardContentButton
              Icon={IconLock}
              title={t`Upgrade to access`}
              description={t`This feature is part of the Organization plan`}
              Button={
                <Button
                  size="sm"
                  startIcon={<IconArrowUp />}
                  onClick={() =>
                    navigateSettings(
                      isBillingEnabled
                        ? SettingsPath.BillingPlans
                        : SettingsPath.AdminPanelOrganization,
                    )
                  }
                  variant="solid"
                  color="accent"
                >{t`Upgrade`}</Button>
              }
            />
          </Card.Root>
        </div>
      </Section.Root>
    );
  }

  return (
    <Section.Root>
      <Section.Header
        title={t`Record-level`}
        description={t`Ability to filter the records a user can interact with.`}
      />
      <div className={styles.content}>
        <SettingsRolePermissionsObjectLevelRecordLevelPermissionFilterBuilder
          roleId={roleId}
          objectMetadataItem={objectMetadataItem}
        />
      </div>
    </Section.Root>
  );
};
