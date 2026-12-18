import React from 'react';
import { IconCheck } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SubscriptionBenefit.module.css';
type SubscriptionBenefitProps = {
  children: React.ReactNode;
};
export const SubscriptionBenefit = ({ children }: SubscriptionBenefitProps) => {
  const theme = useTheme();

  return (
    <div className={styles.benefitContainer}>
      <div className={styles.checkContainer}>
        <IconCheck color={theme.grayScale.gray11} size={14} />
      </div>
      {children}
    </div>
  );
};
