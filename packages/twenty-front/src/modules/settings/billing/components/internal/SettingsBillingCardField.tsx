import { type ReactNode } from 'react';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { type TablerIconsProps } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsBillingCardField.module.css';

type BillingFieldRowProps = {
  Icon: (props: TablerIconsProps) => ReactNode;
  label: string;
  children: ReactNode;
};

export const BillingFieldRow = ({
  Icon,
  label,
  children,
}: BillingFieldRowProps) => {
  const theme = useTheme();

  return (
    <div className={styles.billingFieldRow}>
      <div className={styles.billingFieldLabel}>
        <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        <OverflowingTextWithTooltip text={label} />
      </div>
      <div className={styles.billingFieldValue}>{children}</div>
    </div>
  );
};

export type ScheduledBillingChangeFieldProps = {
  Icon: (props: TablerIconsProps) => ReactNode;
  label: string;
  value: string;
};

export const ScheduledBillingChangeField = ({
  Icon,
  label,
  value,
}: ScheduledBillingChangeFieldProps) => {
  const theme = useTheme();

  return (
    <div className={styles.scheduledChangeItem}>
      <div className={styles.billingFieldLabel}>
        <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        <OverflowingTextWithTooltip text={label} />
      </div>
      <div className={styles.billingFieldValue}>{value}</div>
    </div>
  );
};
