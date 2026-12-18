import { isDefined } from 'twenty-shared/utils';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { useIcons } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsDataModelOverviewFieldWithoutRelation.module.css';

type ObjectFieldRowWithoutRelationProps = {
  field: FieldMetadataItem;
};

export const ObjectFieldRowWithoutRelation = ({
  field,
}: ObjectFieldRowWithoutRelationProps) => {
  const theme = useTheme();
  const { getIcon } = useIcons();

  const Icon = getIcon(field?.icon);

  return (
    <div className={styles.row}>
      {isDefined(Icon) && <Icon size={theme.icon.size.md} />}
      <div className={styles.fieldName}>{field.label}</div>
    </div>
  );
};
