import { Select } from '@/ui/input/components/Select';
import { useLingui } from '@lingui/react/macro';
import { Controller, useFormContext } from 'react-hook-form';
import { IndexType } from '~/generated-metadata/graphql';
import { type SettingsObjectNewIndexFormValues } from '~/pages/settings/data-model/new-index/SettingsObjectNewIndexFormValues';

import styles from './SettingsObjectIndexOptionsForm.module.css';

export const SettingsObjectIndexOptionsForm = () => {
  const { t } = useLingui();
  const { control } = useFormContext<SettingsObjectNewIndexFormValues>();

  const indexTypeOptions = [
    {
      value: IndexType.BTREE,
      label: t`BTREE (default, good for sorting and equality)`,
    },
    {
      value: IndexType.GIN,
      label: t`GIN (full-text search and JSONB)`,
    },
  ];

  return (
    <div className={styles.content}>
      <div>
        <div className={styles.fieldLabel}>{t`Type`}</div>
        <Controller
          name="indexType"
          control={control}
          render={({ field: { value, onChange } }) => (
            <Select
              dropdownId="settings-object-new-index-type"
              value={value}
              options={indexTypeOptions}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </div>
    </div>
  );
};
