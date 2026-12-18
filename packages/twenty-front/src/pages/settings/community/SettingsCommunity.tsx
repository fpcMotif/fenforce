import { SettingsCard } from '@/settings/components/SettingsCard';
import { SettingsDiscoveryHeroCard } from '@/settings/components/SettingsDiscoveryHeroCard';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsLabContent } from '@/settings/lab/components/SettingsLabContent';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { t } from '@lingui/core/macro';
import { Section } from 'twenty-ui/components';
import {
  IconBrandX,
  IconBriefcase,
  IconTransform,
  type IconComponent,
  useIcons,
} from 'twenty-ui/icon';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';
import coverDark from '~/pages/settings/community/assets/cover-dark.png';
import coverLight from '~/pages/settings/community/assets/cover-light.png';

import styles from './SettingsCommunity.module.css';

const SETTINGS_COMMUNITY_HERO_INSTANCE_ID_PREFIX = 'settings-community-hero';

type SettingsCommunityLink = {
  href: string;
  Icon: IconComponent;
  iconColor: string;
  cardTitle: string;
};

export const SettingsCommunity = () => {
  const theme = useTheme();
  const { getIcon } = useIcons();
  const IconBrandDiscord = getIcon('IconBrandDiscord');

  const socialLinks: SettingsCommunityLink[] = [
    {
      href: 'https://discord.com/invite/cx5n4Jzs57',
      Icon: IconBrandDiscord,
      iconColor: themeCssVariables.color.blue9,
      cardTitle: t`Join our Discord`,
    },
    {
      href: 'https://x.com/twentycrm',
      Icon: IconBrandX,
      iconColor: themeCssVariables.font.color.primary,
      cardTitle: t`Follow us on X`,
    },
  ];

  return (
    <SettingsPageLayout
      title={t`Community`}
      links={[
        {
          children: t`Other`,
          href: getSettingsPath(SettingsPath.Community),
        },
        { children: t`Community` },
      ]}
    >
      <SettingsPageContainer>
        <Section.Root>
          <SettingsDiscoveryHeroCard
            lightSrc={coverLight}
            darkSrc={coverDark}
            instanceIdPrefix={SETTINGS_COMMUNITY_HERO_INSTANCE_ID_PREFIX}
            tabs={[]}
          />
        </Section.Root>

        <Section.Root>
          <Section.Header
            title={t`Join the community`}
            description={t`Stay up to date with product news and community updates.`}
          />
          <div className={styles.cardsGrid}>
            {socialLinks.map(({ href, Icon, iconColor, cardTitle }) => (
              <a
                className={styles.cardLink}
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <SettingsCard
                  Icon={
                    <Icon
                      size={theme.icon.size.md}
                      stroke={theme.icon.stroke.sm}
                    />
                  }
                  iconColor={iconColor}
                  title={cardTitle}
                />
              </a>
            ))}
          </div>
        </Section.Root>

        <Section.Root>
          <Section.Header
            title={t`Partners`}
            description={t`Hire a partner to help you implement and customize Twenty.`}
          />
          <a
            className={styles.cardLink}
            href="https://twenty.com/partners/list"
            target="_blank"
            rel="noopener noreferrer"
          >
            <SettingsCard
              Icon={
                <IconBriefcase
                  size={theme.icon.size.md}
                  stroke={theme.icon.stroke.sm}
                />
              }
              title={t`Browse partners`}
            />
          </a>
        </Section.Root>

        <Section.Root>
          <Section.Header
            title={t`Features`}
            description={t`Try our upcoming features. Note they are still in beta. Please bear with us and report any issues you find.`}
          />
          <div className={styles.featuresContent}>
            <SettingsLabContent />
            <a
              className={styles.cardLink}
              href="https://twenty.com/releases"
              target="_blank"
              rel="noopener noreferrer"
            >
              <SettingsCard
                Icon={
                  <IconTransform
                    size={theme.icon.size.md}
                    stroke={theme.icon.stroke.sm}
                  />
                }
                title={t`Read changelog`}
              />
            </a>
          </div>
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
