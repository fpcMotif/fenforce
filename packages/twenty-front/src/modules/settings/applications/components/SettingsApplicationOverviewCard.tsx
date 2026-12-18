import { AppChip } from '@/applications/components/AppChip';
import { isNonEmptyString } from '@sniptt/guards';
import { type ReactNode } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Card } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsApplicationOverviewCard.module.css';

type SettingsApplicationOverviewCardProps = {
  applicationId?: string | null;
  logoUrl?: string | null;
  displayName: string;
  description?: string;
  coverImageUrl?: string;
  actions?: ReactNode;
};

export const SettingsApplicationOverviewCard = ({
  applicationId,
  logoUrl,
  displayName,
  description,
  coverImageUrl,
  actions,
}: SettingsApplicationOverviewCardProps) => {
  return (
    <Card.Root
      className={styles.card}
      rounded
      fullWidth
      backgroundColor={themeCssVariables.background.secondary}
    >
      <div className={styles.identity}>
        <AppChip
          applicationId={applicationId}
          logoUrl={logoUrl}
          fallbackApplicationData={{ name: displayName }}
          size="xl"
          chipOnly
        />
        <div className={styles.text}>
          <div className={styles.name}>{displayName}</div>
          {isNonEmptyString(description) && (
            <div className={styles.description}>{description}</div>
          )}
        </div>
        {isDefined(actions) && <div className={styles.actions}>{actions}</div>}
      </div>
      {isNonEmptyString(coverImageUrl) && (
        <div className={styles.cover}>
          <img
            className={styles.coverImage}
            src={coverImageUrl}
            alt=""
            aria-hidden
          />
        </div>
      )}
    </Card.Root>
  );
};
