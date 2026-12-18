import { t } from '@lingui/core/macro';

import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { SearchInput, Section } from 'twenty-ui/components';
import { IconDotsVertical } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { AI_ADMIN_PATH } from '@/settings/admin-panel/ai/constants/AiAdminPath';
import { SettingsAdminChatsContent } from '@/settings/admin-panel/chats/components/SettingsAdminChatsContent';
import { SettingsAdminChatsFilterDropdown } from '@/settings/admin-panel/chats/components/SettingsAdminChatsFilterDropdown';
import { useAdminChatThreads } from '@/settings/admin-panel/chats/hooks/useAdminChatThreads';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';

import styles from './SettingsAdminChats.module.css';

export const SettingsAdminChats = () => {
  const {
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    threads,
    totalCount,
    hasMore,
    loading,
    isShowMoreDisabled,
    error,
    handleShowMore,
  } = useAdminChatThreads();

  return (
    <SettingsPageLayout
      links={[
        {
          children: t`Other`,
          href: getSettingsPath(SettingsPath.AdminPanel),
        },
        {
          children: t`Admin Panel - AI`,
          href: AI_ADMIN_PATH,
        },
        {
          children: t`Chats`,
        },
      ]}
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`Chats`}
            description={t`Browse AI chat threads across all workspaces (${totalCount} matching)`}
          />
          <SearchInput
            placeholder={t`Search by workspace, user email or thread id...`}
            value={searchQuery}
            onChange={setSearchQuery}
            filterDropdown={(filterButton) => (
              <SettingsAdminChatsFilterDropdown
                filterButton={filterButton}
                filters={filters}
                onFiltersChange={setFilters}
              />
            )}
          />
          <SettingsAdminChatsContent
            threads={threads}
            loading={loading}
            error={error}
          />
          {hasMore && !isDefined(error) && (
            <div className={styles.showMoreContainer}>
              <Button
                startIcon={<IconDotsVertical />}
                onClick={handleShowMore}
                disabled={isShowMoreDisabled}
                size="sm"
                variant="outline"
              >{t`Show more`}</Button>
            </div>
          )}
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
