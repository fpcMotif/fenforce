import { Link } from 'react-router-dom';

import { type SettingsFieldType } from '@/settings/data-model/types/SettingsFieldType';
import { getSettingsFieldTypeConfig } from '@/settings/data-model/utils/getSettingsFieldTypeConfig';
import { clsx } from 'clsx';
import { type IconComponent, IconTwentyStar } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsObjectFieldDataType.module.css';

type SettingsObjectFieldDataTypeProps = {
  to?: string;
  Icon?: IconComponent;
  label?: string;
  labelDetail?: string;
  value: SettingsFieldType;
  onClick?: (event: React.MouseEvent) => void;
};

export const SettingsObjectFieldDataType = ({
  to,
  value,
  Icon: IconFromProps,
  label: labelFromProps,
  labelDetail,
  onClick,
}: SettingsObjectFieldDataTypeProps) => {
  const theme = useTheme();
  const fieldTypeConfig = getSettingsFieldTypeConfig(value);
  const Icon: IconComponent =
    IconFromProps ?? fieldTypeConfig?.Icon ?? IconTwentyStar;
  const label = labelFromProps ?? fieldTypeConfig?.label;

  const content = (
    <>
      <div className={styles.iconWrapper}>
        <Icon size={theme.icon.size.sm} />
      </div>
      <div className={styles.labelContainer}>
        {label}{' '}
        <span className={styles.span}>{labelDetail && `· ${labelDetail}`}</span>
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        className={clsx(styles.dataType, styles.dataTypeLink)}
        to={to}
        onClick={onClick}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className={styles.dataType} onClick={onClick}>
      {content}
    </div>
  );
};
