import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isDefined } from 'twenty-shared/utils';
import { IconChevronRight, type IconComponent } from 'twenty-ui/icon';
import { Card } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsListItemCardContent.module.css';

type SettingsListItemCardContentProps = {
  label: string;
  description?: string;
  divider?: boolean;
  LeftIcon?: IconComponent;
  LeftIconColor?: string;
  onClick?: () => void;
  rightComponent: ReactNode;
  to?: string;
};

export const SettingsListItemCardContent = ({
  label,
  description,
  divider,
  LeftIcon,
  LeftIconColor,
  onClick,
  rightComponent,
  to,
}: SettingsListItemCardContentProps) => {
  const theme = useTheme();
  const isInteractive = isDefined(onClick) || isDefined(to);

  const content = (
    <div className={styles.rowContainer}>
      <Card.Content
        onClick={onClick}
        divider={divider}
        isClickable={isInteractive}
        hasHoverHighlight={isInteractive}
      >
        {!!LeftIcon && (
          <LeftIcon
            size={theme.icon.size.md}
            color={LeftIconColor ?? 'currentColor'}
          />
        )}
        <div className={styles.content}>
          <span className={styles.label}>{label}</span>
          {!!description && (
            <span className={styles.description}>{description}</span>
          )}
        </div>
        <div className={styles.rightContainer}>
          {rightComponent}
          {!!to && (
            <IconChevronRight
              size={theme.icon.size.md}
              color={theme.font.color.tertiary}
            />
          )}
        </div>
      </Card.Content>
    </div>
  );

  if (isDefined(to)) {
    return (
      <div className={styles.linkContainer}>
        <Link to={to}>{content}</Link>
      </div>
    );
  }

  return content;
};
