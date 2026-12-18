import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './SubscriptionInfoContainer.module.css';
type StyledSubscriptionInfoContainerProps = ComponentProps<'div'>;
const StyledSubscriptionInfoContainer = ({
  className,
  ...props
}: StyledSubscriptionInfoContainerProps) => (
  <div
    className={clsx(styles.subscriptionInfoContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export { StyledSubscriptionInfoContainer as SubscriptionInfoContainer };
