import { t } from '@lingui/core/macro';

import { isDefined, isNonEmptyArray } from 'twenty-shared/utils';

import { SettingsAdminChatsTable } from '@/settings/admin-panel/chats/components/SettingsAdminChatsTable';
import { type AdminChatThreadListItem } from '@/settings/admin-panel/chats/types/AdminChatThreadListItem';
import { SettingsEmptyPlaceholder } from '@/settings/components/SettingsEmptyPlaceholder';

import styles from './SettingsAdminChatsContent.module.css';

type SettingsAdminChatsContentProps = {
  threads: AdminChatThreadListItem[];
  loading: boolean;
  error?: Error;
};

export const SettingsAdminChatsContent = ({
  threads,
  loading,
  error,
}: SettingsAdminChatsContentProps) => {
  if (isDefined(error)) {
    return (
      <SettingsEmptyPlaceholder>{t`Failed to load chats. Please try again.`}</SettingsEmptyPlaceholder>
    );
  }

  if (loading && !isNonEmptyArray(threads)) {
    return (
      <SettingsEmptyPlaceholder>{t`Loading chats...`}</SettingsEmptyPlaceholder>
    );
  }

  if (!isNonEmptyArray(threads)) {
    return (
      <SettingsEmptyPlaceholder>{t`No chats found`}</SettingsEmptyPlaceholder>
    );
  }

  return (
    <div className={styles.tableContainer}>
      <SettingsAdminChatsTable threads={threads} />
    </div>
  );
};
