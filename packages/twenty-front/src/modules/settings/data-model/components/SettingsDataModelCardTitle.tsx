import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsDataModelCardTitle.module.css';
type StyledTitleProps = ComponentProps<'h3'>;
const StyledTitle = ({ className, ...props }: StyledTitleProps) => (
  <h3
    className={clsx(styles.title, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export { StyledTitle as SettingsDataModelCardTitle };
