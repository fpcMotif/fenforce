import { SettingsEmptyPlaceholder } from '@/settings/components/SettingsEmptyPlaceholder';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import {
  Dropdown,
  InlineBanner,
  SearchInput,
  Section,
  SettingsRow,
} from 'twenty-ui/components';
import { IconSparkles } from 'twenty-ui/icon';
import { useMarketplaceApps } from '~/modules/marketplace/hooks/useMarketplaceApps';
import { SettingsAvailableApplicationCard } from '~/pages/settings/applications/components/SettingsAvailableApplicationCard';

import styles from './SettingsApplicationsAvailableTab.module.css';

export const SettingsApplicationsAvailableTab = () => {
  const { t } = useLingui();
  const [searchTerm, setSearchTerm] = useState('');
  const [showVettedOnly, setShowVettedOnly] = useState(true);

  const { data: marketplaceApps, isLoading } = useMarketplaceApps();

  const textFilteredApplications = searchTerm
    ? marketplaceApps.filter((application) => {
        const lowerSearch = searchTerm.toLowerCase();

        return (
          application.name.toLowerCase().includes(lowerSearch) ||
          application.description.toLowerCase().includes(lowerSearch) ||
          application.author.toLowerCase().includes(lowerSearch)
        );
      })
    : marketplaceApps;

  const vettedApplications = textFilteredApplications.filter(
    (application) => application.isVetted,
  );

  const nonVettedApplications = textFilteredApplications.filter(
    (application) => !application.isVetted,
  );

  if (isLoading) {
    return (
      <Section.Root>
        <SettingsEmptyPlaceholder padding="4">{t`Loading applications...`}</SettingsEmptyPlaceholder>
      </Section.Root>
    );
  }

  const showNonVettedHint =
    showVettedOnly &&
    vettedApplications.length === 0 &&
    nonVettedApplications.length > 0;

  const hasNoApplications = textFilteredApplications.length === 0;

  return (
    <Section.Root>
      <div className={styles.searchInputContainer}>
        <SearchInput
          placeholder={t`Search an application`}
          value={searchTerm}
          onChange={setSearchTerm}
          filterDropdown={(filterButton) => (
            <DropdownRoot dropdownId="marketplace-filter-dropdown" type="panel">
              <Dropdown.Trigger render={filterButton} />
              <DropdownContent
                side="bottom"
                align="end"
                sideOffset={8}
                alignOffset={0}
              >
                <Dropdown.Section>
                  <SettingsRow
                    startIcon={<IconSparkles />}
                    onCheckedChange={() => setShowVettedOnly(!showVettedOnly)}
                    checked={showVettedOnly}
                  >{t`Vetted only`}</SettingsRow>
                </Dropdown.Section>
              </DropdownContent>
            </DropdownRoot>
          )}
        />
      </div>

      {hasNoApplications ||
      (showVettedOnly && vettedApplications.length === 0) ? (
        <SettingsEmptyPlaceholder padding="4">
          {showNonVettedHint
            ? t`No vetted applications found. ${nonVettedApplications.length} non-vetted result(s) available — `
            : t`No applications available`}
          {showNonVettedHint && (
            <button
              className={styles.hintLink}
              onClick={() => setShowVettedOnly(false)}
            >
              {t`show all`}
            </button>
          )}
        </SettingsEmptyPlaceholder>
      ) : (
        <div className={styles.contentContainer}>
          {vettedApplications.length > 0 && (
            <div className={styles.cardsGrid}>
              {vettedApplications.map((application) => (
                <SettingsAvailableApplicationCard
                  key={application.id}
                  application={application}
                />
              ))}
            </div>
          )}

          {!showVettedOnly && nonVettedApplications.length > 0 && (
            <div className={styles.notVettedContainer}>
              <InlineBanner
                color={'danger'}
                message={t`Applications below are not vetted. Use at your own risk.`}
              />
              <div className={styles.cardsGrid}>
                {nonVettedApplications.map((application) => (
                  <SettingsAvailableApplicationCard
                    key={application.id}
                    application={application}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Section.Root>
  );
};
