import {
  StyledSettingsCardContent,
  StyledSettingsCardThirdLine,
  StyledSettingsCardTitle,
} from '@/settings/components/SettingsOptions/SettingsCardContentBase';
import { t } from '@lingui/core/macro';
import { Link } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { Card } from 'twenty-ui/primitives/surfaces';
import { type MarketplaceApp } from '~/generated-metadata/graphql';
import { getApplicationDescriptionSummary } from '~/pages/settings/applications/utils/getApplicationDescriptionSummary';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

import styles from './SettingsAvailableApplicationCard.module.css';

type SettingsAvailableApplicationCardProps = {
  application: MarketplaceApp;
};

export const SettingsAvailableApplicationCard = ({
  application,
}: SettingsAvailableApplicationCardProps) => {
  const descriptionSummary = getApplicationDescriptionSummary(
    application.description,
  );

  return (
    <div className={styles.linkContainer}>
      <Link
        to={getSettingsPath(SettingsPath.AvailableApplicationDetail, {
          availableApplicationId: application.id,
        })}
      >
        <Card.Root rounded fullWidth>
          <StyledSettingsCardContent alignItems="flex-start" fullHeight>
            <Avatar
              src={getAbsoluteImageUrl(application.logoUrl || null)}
              name={application.name}
              colorSeed={application.name}
              size="lg"
              shape="square"
            />
            <div>
              <StyledSettingsCardTitle>
                {application.name}
              </StyledSettingsCardTitle>
              <div className={styles.description}>{descriptionSummary}</div>
              <StyledSettingsCardThirdLine>
                {t`by {author}`} {application.author}
              </StyledSettingsCardThirdLine>
            </div>
          </StyledSettingsCardContent>
        </Card.Root>
      </Link>
    </div>
  );
};
