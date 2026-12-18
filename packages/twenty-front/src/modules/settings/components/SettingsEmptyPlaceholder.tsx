import { type CSSProperties, type ReactNode } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsEmptyPlaceholder.module.css';

type ThemeSpacingKey = keyof typeof themeCssVariables.spacing;

type SettingsEmptyPlaceholderProps = {
  children: ReactNode;
  padding?: ThemeSpacingKey;
  textAlign?: 'left' | 'center' | 'right';
};

export const SettingsEmptyPlaceholder = ({
  children,
  padding = '8',
  textAlign = 'center',
}: SettingsEmptyPlaceholderProps) => {
  return (
    <div
      className={styles.placeholder}
      style={
        {
          '--settings-empty-placeholder-padding':
            themeCssVariables.spacing[padding],
          '--settings-empty-placeholder-text-align': textAlign,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
};
