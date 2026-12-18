import { Fragment } from 'react';
import { type IconComponent } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsStatsGrid.module.css';

export type SettingsStatRow = {
  Icon: IconComponent;
  label: string;
  value: string;
};

type SettingsStatsGridProps = {
  columns: SettingsStatRow[][];
};

type StatRowProps = SettingsStatRow;

const StatRow = ({ Icon, label, value }: StatRowProps) => {
  const theme = useTheme();
  return (
    <div className={styles.row}>
      <Icon size={theme.icon.size.md} color={theme.font.color.tertiary} />
      <div className={styles.label}>{label}</div>
      <div className={styles.value}>{value}</div>
    </div>
  );
};

export const SettingsStatsGrid = ({ columns }: SettingsStatsGridProps) => (
  <div className={styles.container}>
    {columns.map((column, index) => (
      <Fragment key={index}>
        {index > 0 && <div className={styles.divider} />}
        <div className={styles.column}>
          {column.map((stat) => (
            <StatRow
              key={stat.label}
              Icon={stat.Icon}
              label={stat.label}
              value={stat.value}
            />
          ))}
        </div>
      </Fragment>
    ))}
  </div>
);
