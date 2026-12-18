import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef } from 'react';

import styles from './SettingsDataModelTableBodyContainer.module.css';

type StyledSettingsDataModelTableBodyContainerProps =
  ComponentPropsWithoutRef<'div'>;
export const StyledSettingsDataModelTableBodyContainer = ({
  className,
  ...props
}: StyledSettingsDataModelTableBodyContainerProps) => (
  <div
    className={clsx(styles.tableBodyContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
