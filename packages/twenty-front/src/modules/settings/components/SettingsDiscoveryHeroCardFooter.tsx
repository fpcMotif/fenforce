import { type ReactNode } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { type IconComponent } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsDiscoveryHeroCardFooter.module.css';

type SettingsDiscoveryHeroCardFooterProps = {
  Icon: IconComponent;
  title: ReactNode;
  description?: string;
  action?: ReactNode;
};

export const SettingsDiscoveryHeroCardFooter = ({
  Icon,
  title,
  description,
  action,
}: SettingsDiscoveryHeroCardFooterProps) => {
  const theme = useTheme();

  return (
    <div className={styles.content}>
      <div className={styles.iconContainer}>
        <div className={styles.icon}>
          <Icon
            size={theme.icon.size.lg}
            color={theme.IllustrationIcon.color.gray}
            stroke={theme.icon.stroke.md}
          />
        </div>
      </div>
      <div className={styles.textContainer}>
        <div className={styles.title}>{title}</div>
        {description && (
          <div className={styles.description}>
            <OverflowingTextWithTooltip text={description} />
          </div>
        )}
      </div>
      {isDefined(action) && (
        <div className={styles.actionContainer}>{action}</div>
      )}
    </div>
  );
};
