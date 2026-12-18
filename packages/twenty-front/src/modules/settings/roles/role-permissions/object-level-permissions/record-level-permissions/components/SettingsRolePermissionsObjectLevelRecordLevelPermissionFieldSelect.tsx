import { AdvancedFilterFieldSelectDropdownButtonClickableSelect } from '@/object-record/advanced-filter/components/AdvancedFilterFieldSelectDropdownButtonClickableSelect';
import { DEFAULT_ADVANCED_FILTER_DROPDOWN_OFFSET } from '@/object-record/advanced-filter/constants/DefaultAdvancedFilterDropdownOffset';
import { useAdvancedFilterFieldSelectDropdown } from '@/object-record/advanced-filter/hooks/useAdvancedFilterFieldSelectDropdown';
import { objectFilterDropdownIsSelectingCompositeFieldComponentState } from '@/object-record/object-filter-dropdown/states/objectFilterDropdownIsSelectingCompositeFieldComponentState';
import { SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectFieldMenu } from '@/settings/roles/role-permissions/object-level-permissions/record-level-permissions/components/SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectFieldMenu';
import { SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectSubFieldMenu } from '@/settings/roles/role-permissions/object-level-permissions/record-level-permissions/components/SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectSubFieldMenu';
import { Dropdown } from '@/ui/layout/dropdown/components/Dropdown';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';

import styles from './SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelect.module.css';

type SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectProps = {
  recordFilterId: string;
};

export const SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelect =
  ({
    recordFilterId,
  }: SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectProps) => {
    const { advancedFilterFieldSelectDropdownId } =
      useAdvancedFilterFieldSelectDropdown(recordFilterId);

    const [objectFilterDropdownIsSelectingCompositeField] =
      useAtomComponentState(
        objectFilterDropdownIsSelectingCompositeFieldComponentState,
      );

    return (
      <div className={styles.container}>
        <Dropdown
          dropdownId={advancedFilterFieldSelectDropdownId}
          clickableComponent={
            <AdvancedFilterFieldSelectDropdownButtonClickableSelect
              recordFilterId={recordFilterId}
            />
          }
          dropdownComponents={
            objectFilterDropdownIsSelectingCompositeField ? (
              <SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectSubFieldMenu
                recordFilterId={recordFilterId}
              />
            ) : (
              <SettingsRolePermissionsObjectLevelRecordLevelPermissionFieldSelectFieldMenu
                recordFilterId={recordFilterId}
              />
            )
          }
          dropdownOffset={DEFAULT_ADVANCED_FILTER_DROPDOWN_OFFSET}
          dropdownPlacement="bottom-start"
        />
      </div>
    );
  };
