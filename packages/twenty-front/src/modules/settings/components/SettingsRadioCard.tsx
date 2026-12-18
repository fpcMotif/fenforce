import { isNonEmptyString } from '@sniptt/guards';
import { useId } from 'react';
import { Card } from 'twenty-ui/primitives/surfaces';
import { type IconComponent } from 'twenty-ui/icon';
import { Radio } from 'twenty-ui/primitives/input';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsRadioCard.module.css';

type SettingsRadioCardProps = {
  value: string;
  title: string;
  description?: string;
  Icon?: IconComponent;
};

export const SettingsRadioCard = ({
  value,
  title,
  description,
  Icon,
}: SettingsRadioCardProps) => {
  const titleId = useId();
  const descriptionId = useId();
  const theme = useTheme();
  const hasDescription = isNonEmptyString(description);

  return (
    <label className={styles.radioCardContentContainer}>
      <Card.Content>
        {Icon && <Icon size={theme.icon.size.xl} color={theme.color.gray10} />}
        <span>
          {title && (
            <div className={styles.title} id={titleId}>
              {title}
            </div>
          )}
          {hasDescription && (
            <div className={styles.description} id={descriptionId}>
              {description}
            </div>
          )}
        </span>
        <span className={styles.radioContainer}>
          <Radio
            value={value}
            aria-labelledby={titleId}
            aria-describedby={hasDescription ? descriptionId : undefined}
          />
        </span>
      </Card.Content>
    </label>
  );
};
