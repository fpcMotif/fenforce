import { SettingsCard } from '@/settings/components/SettingsCard';
import { UndecoratedLink } from '@/ui/navigation/link/components/UndecoratedLink/UndecoratedLink';
import { useLingui } from '@lingui/react/macro';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { IconCalendarEvent, IconMailCog } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsAccountsSettingsSection.module.css';

export const SettingsAccountsSettingsSection = () => {
  const theme = useTheme();
  const { t } = useLingui();
  return (
    <Section.Root>
      <Section.Header
        title={t`Settings`}
        description={t`Configure your emails and calendar settings.`}
      />
      <div className={styles.cardsContainer}>
        <div className={styles.cardLinkSlot}>
          <UndecoratedLink to={getSettingsPath(SettingsPath.AccountsEmails)}>
            <SettingsCard
              Icon={
                <IconMailCog
                  size={theme.icon.size.lg}
                  stroke={theme.icon.stroke.sm}
                />
              }
              title={t`Emails`}
              description={t`Set email visibility, manage your blocklist and more.`}
            />
          </UndecoratedLink>
        </div>
        <div className={styles.cardLinkSlot}>
          <UndecoratedLink to={getSettingsPath(SettingsPath.AccountsCalendars)}>
            <SettingsCard
              Icon={
                <IconCalendarEvent
                  size={theme.icon.size.lg}
                  stroke={theme.icon.stroke.sm}
                />
              }
              title={t`Calendar`}
              description={t`Configure and customize your calendar preferences.`}
            />
          </UndecoratedLink>
        </div>
      </div>
    </Section.Root>
  );
};
