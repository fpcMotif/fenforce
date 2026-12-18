import { t } from '@lingui/core/macro';
import { useContext } from 'react';
import { capitalize } from 'twenty-shared/utils';

import { AdvancedFilterLogicalOperatorDropdown } from '@/object-record/advanced-filter/components/AdvancedFilterLogicalOperatorDropdown';
import { ADVANCED_FILTER_LOGICAL_OPERATOR_OPTIONS } from '@/object-record/advanced-filter/constants/AdvancedFilterLogicalOperatorOptions';
import { DEFAULT_ADVANCED_FILTER_DROPDOWN_OFFSET } from '@/object-record/advanced-filter/constants/DefaultAdvancedFilterDropdownOffset';
import { AdvancedFilterContext } from '@/object-record/advanced-filter/states/context/AdvancedFilterContext';
import { type RecordFilterGroup } from '@/object-record/record-filter-group/types/RecordFilterGroup';
import { Select } from '@/ui/input/components/Select';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';

import styles from './SettingsRolePermissionsObjectLevelRecordLevelPermissionLogicalOperatorCell.module.css';

type SettingsRolePermissionsObjectLevelRecordLevelPermissionLogicalOperatorCellProps =
  {
    index: number;
    recordFilterGroup: RecordFilterGroup;
  };

export const SettingsRolePermissionsObjectLevelRecordLevelPermissionLogicalOperatorCell =
  ({
    index,
    recordFilterGroup,
  }: SettingsRolePermissionsObjectLevelRecordLevelPermissionLogicalOperatorCellProps) => {
    const { readonly } = useContext(AdvancedFilterContext);

    return (
      <div className={styles.container}>
        {index === 0 ? (
          <div className={styles.text}>{t`Where`}</div>
        ) : index === 1 ? (
          readonly ? (
            <Select
              dropdownWidth={GenericDropdownContentWidth.Narrow}
              dropdownId={`advanced-filter-logical-operator-${recordFilterGroup.id}`}
              value={recordFilterGroup.logicalOperator}
              options={ADVANCED_FILTER_LOGICAL_OPERATOR_OPTIONS}
              dropdownOffset={DEFAULT_ADVANCED_FILTER_DROPDOWN_OFFSET}
              disabled
            />
          ) : (
            <AdvancedFilterLogicalOperatorDropdown
              recordFilterGroup={recordFilterGroup}
            />
          )
        ) : (
          <div className={styles.text}>
            {capitalize(recordFilterGroup.logicalOperator.toLowerCase())}
          </div>
        )}
      </div>
    );
  };
