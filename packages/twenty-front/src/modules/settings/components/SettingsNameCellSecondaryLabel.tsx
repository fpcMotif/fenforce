import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsNameCellSecondaryLabel.module.css';
type StyledSettingsNameCellSecondaryLabelProps = ComponentProps<'span'>;
const StyledSettingsNameCellSecondaryLabel = ({
  className,
  ...props
}: StyledSettingsNameCellSecondaryLabelProps) => (
  <span
    className={clsx(styles.settingsNameCellSecondaryLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsNameCellSecondaryLabel =
  StyledSettingsNameCellSecondaryLabel;
