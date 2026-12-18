import { t } from '@lingui/core/macro';
import { Section } from 'twenty-ui/components';
import { IconFolder } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsMessageFoldersEmptyStateCard.module.css';

export const SettingsMessageFoldersEmptyStateCard = () => {
  const theme = useTheme();

  return (
    <Section.Root>
      <div className={styles.emptyState}>
        <IconFolder size={theme.icon.size.md} />
        <div>{t`No folders found for this account`}</div>
      </div>
    </Section.Root>
  );
};
