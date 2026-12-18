import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef } from 'react';

import styles from './SettingsBillingFieldLabel.module.css';

type StyledSettingsBillingFieldLabelProps = ComponentPropsWithoutRef<'span'>;
export const StyledSettingsBillingFieldLabel = ({
  className,
  ...props
}: StyledSettingsBillingFieldLabelProps) => (
  <span
    className={clsx(styles.fieldLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
