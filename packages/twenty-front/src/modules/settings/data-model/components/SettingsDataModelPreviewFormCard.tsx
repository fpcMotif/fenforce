import { type ReactNode } from 'react';

import { StyledFormCardTitle } from '@/settings/data-model/fields/components/StyledFormCardTitle';
import { Trans } from '@lingui/react/macro';
import { Card } from 'twenty-ui/primitives/surfaces';
import { isDefined } from 'twenty-shared/utils';

import styles from './SettingsDataModelPreviewFormCard.module.css';

type SettingsDataModelPreviewFormCardProps = {
  className?: string;
  preview: ReactNode;
  form?: ReactNode;
  disabled?: boolean;
};

export const SettingsDataModelPreviewFormCard = ({
  className,
  preview,
  form,
}: SettingsDataModelPreviewFormCardProps) => (
  <Card.Root className={className} fullWidth rounded>
    <div className={styles.previewContainerWrapper}>
      <Card.Content divider={isDefined(form)}>
        <StyledFormCardTitle>
          <Trans>Preview</Trans>
        </StyledFormCardTitle>
        {preview}
      </Card.Content>
    </div>
    {isDefined(form) && (
      <div className={styles.formContainerWrapper}>
        <Card.Content>{form}</Card.Content>
      </div>
    )}
  </Card.Root>
);
