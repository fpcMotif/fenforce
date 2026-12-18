import { clsx } from 'clsx';
import { type ComponentPropsWithoutRef, type CSSProperties } from 'react';

import styles from './StyledSettingsSelectGroup.module.css';

type StyledSettingsSelectGroupProps = ComponentPropsWithoutRef<'div'> & {
  controlWidth: number;
};

export const StyledSettingsSelectGroup = ({
  className,
  controlWidth,
  style,
  ...props
}: StyledSettingsSelectGroupProps) => (
  <div
    className={clsx(styles.selectGroup, className)}
    style={
      {
        ...style,
        '--settings-select-control-width': `${controlWidth}px`,
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
