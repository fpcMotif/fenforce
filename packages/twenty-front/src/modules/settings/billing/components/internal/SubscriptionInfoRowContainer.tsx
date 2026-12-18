import { type IconComponent } from 'twenty-ui/icon';
import React from 'react';
import { t } from '@lingui/core/macro';
import { useTheme } from 'twenty-ui/theme';

import styles from './SubscriptionInfoRowContainer.module.css';

type SubscriptionInfoRowContainerProps = {
  Icon: IconComponent;
  label: string;
  currentValue: React.ReactNode;
  nextValue?: React.ReactNode;
};

export const SubscriptionInfoHeaderRow = ({ show }: { show: boolean }) => {
  if (!show) return null;
  return (
    <div className={styles.container}>
      <div />
      <div className={styles.headerText}>{t`Current`}</div>
      <div className={styles.headerText}>{t`Next`}</div>
    </div>
  );
};

export const SubscriptionInfoRowContainer = ({
  Icon,
  label,
  currentValue,
  nextValue,
}: SubscriptionInfoRowContainerProps) => {
  const theme = useTheme();

  return (
    <div className={styles.container}>
      <div className={styles.iconLabelContainer}>
        <Icon size={theme.icon.size.md} />
        <div className={styles.labelContainer}>{label}</div>
      </div>
      {currentValue}
      <div>{nextValue ?? ''}</div>
    </div>
  );
};
