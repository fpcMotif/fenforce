import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef } from 'react';

import styles from './SettingsBillingCard.module.css';

type StyledSettingsBillingCardProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsBillingCard = ({
  className,
  ...props
}: StyledSettingsBillingCardProps) => (
  <div
    className={clsx(styles.card, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type StyledSettingsBillingCardHeaderProps = ComponentPropsWithoutRef<'div'>;
export const StyledSettingsBillingCardHeader = ({
  className,
  ...props
}: StyledSettingsBillingCardHeaderProps) => (
  <div
    className={clsx(styles.cardHeader, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
