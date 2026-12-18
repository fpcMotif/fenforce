import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef } from 'react';

import styles from './StyledFormCardTitle.module.css';

type StyledFormCardTitleProps = ComponentPropsWithoutRef<'h3'>;
export const StyledFormCardTitle = ({
  className,
  ...props
}: StyledFormCardTitleProps) => (
  <h3
    className={clsx(styles.formCardTitle, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
