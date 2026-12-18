import { t } from '@lingui/core/macro';
import { clsx } from 'clsx';
import { type CSSProperties, type ReactNode } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { IconChevronRight } from 'twenty-ui/icon';
import { Pill } from 'twenty-ui/primitives/data-display';
import { Card } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsCard.module.css';

type SettingsCardProps = {
  description?: string;
  disabled?: boolean;
  soon?: boolean;
  Icon: ReactNode;
  iconColor?: string;
  onClick?: () => void;
  title: string;
  className?: string;
  Status?: ReactNode;
};

export const SettingsCard = ({
  description,
  soon,
  disabled = soon,
  Icon,
  iconColor,
  onClick,
  title,
  className,
  Status,
}: SettingsCardProps) => {
  const theme = useTheme();

  return (
    <div
      className={clsx(styles.cardWrapper, className)}
      data-disabled={disabled || undefined}
      data-clickable={Boolean(onClick) || undefined}
    >
      <Card.Root
        onClick={disabled ? undefined : onClick}
        rounded={true}
        fullWidth
      >
        <div className={styles.cardContentContainer}>
          <Card.Content>
            <div className={styles.header}>
              <div
                className={styles.iconContainer}
                data-disabled={disabled || undefined}
                style={
                  isDefined(iconColor)
                    ? ({
                        '--settings-card-icon-color': iconColor,
                      } as CSSProperties)
                    : undefined
                }
              >
                {Icon}
              </div>
              <div
                className={styles.title}
                data-disabled={disabled || undefined}
              >
                {title}
                {soon && <Pill label={t`Soon`} />}
              </div>
              {isDefined(Status) && Status}
              <span className={styles.iconChevronRightContainer}>
                <IconChevronRight size={theme.icon.size.sm} />
              </span>
            </div>
            {description && (
              <div className={styles.description}>{description}</div>
            )}
          </Card.Content>
        </div>
      </Card.Root>
    </div>
  );
};
