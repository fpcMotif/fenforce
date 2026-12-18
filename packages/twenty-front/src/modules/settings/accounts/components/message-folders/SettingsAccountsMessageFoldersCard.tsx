import { type MessageFolder } from '@/accounts/types/MessageFolder';
import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { SettingsMessageFoldersEmptyStateCard } from '@/settings/accounts/components/message-folders/SettingsMessageFoldersEmptyStateCard';
import { SettingsMessageFoldersSkeletonLoader } from '@/settings/accounts/components/message-folders/SettingsMessageFoldersSkeletonLoader';
import { SettingsMessageFoldersTreeItem } from '@/settings/accounts/components/message-folders/SettingsMessageFoldersTreeItem';
import { computeMessageFolderTree } from '@/settings/accounts/components/message-folders/utils/computeMessageFolderTree';
import { computeToggleAllFoldersState } from '@/settings/accounts/components/message-folders/utils/computeToggleAllFoldersState';
import { useMyMessageFolders } from '@/settings/accounts/hooks/useMyMessageFolders';
import { useUpdateMessageFoldersSyncStatus } from '@/settings/accounts/hooks/useUpdateMessageFoldersSyncStatus';
import { settingsAccountsSelectedMessageChannelState } from '@/settings/accounts/states/settingsAccountsSelectedMessageChannelState';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';
import { Section, useToast } from 'twenty-ui/components';
import { Checkbox } from 'twenty-ui/primitives/input';
import { Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import styles from './SettingsAccountsMessageFoldersCard.module.css';

export const SettingsAccountsMessageFoldersCard = () => {
  const { t } = useLingui();
  const [search, setSearch] = useState('');

  const { enqueueToast } = useToast();

  const settingsAccountsSelectedMessageChannel = useAtomStateValue(
    settingsAccountsSelectedMessageChannelState,
  );

  const { updateMessageFoldersSyncStatus } =
    useUpdateMessageFoldersSyncStatus();

  const { messageFolders, loading } = useMyMessageFolders(
    settingsAccountsSelectedMessageChannel?.id,
  );

  const filteredMessageFolders = useMemo(() => {
    return messageFolders.filter((folder) =>
      folder.name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [messageFolders, search]);

  const folderTreeNodes = useMemo(() => {
    return computeMessageFolderTree(filteredMessageFolders);
  }, [filteredMessageFolders]);

  const { allSynced, messageFolderIds, targetSyncState } = useMemo(
    () => computeToggleAllFoldersState(messageFolders),
    [messageFolders],
  );

  const handleToggleAllFolders = async () => {
    if (messageFolderIds.length === 0) return;

    try {
      await updateMessageFoldersSyncStatus({
        messageFolderIds,
        isSynced: targetSyncState,
      });
    } catch (error) {
      enqueueToast(getToastOptionsFromError({ error }));
    }
  };

  const handleToggleFolder = async (folderToToggle: MessageFolder) => {
    const isSynced = !folderToToggle.isSynced;

    try {
      await updateMessageFoldersSyncStatus({
        messageFolderIds: [folderToToggle.id],
        isSynced,
      });
    } catch (error) {
      enqueueToast(getToastOptionsFromError({ error }));
    }
  };

  if (loading) {
    return (
      <Section.Root>
        <Table>
          <SettingsMessageFoldersSkeletonLoader />
        </Table>
      </Section.Root>
    );
  }

  if (messageFolders.length === 0) {
    return <SettingsMessageFoldersEmptyStateCard />;
  }

  return (
    <Section.Root>
      <Table>
        <div className={styles.searchInputContainer}>
          <SettingsTextInput
            placeholder={t`Search folders...`}
            value={search}
            onChange={setSearch}
            instanceId={'message-folders-search'}
          />
        </div>
        <span className={styles.labelContainer}>
          <Text className={styles.displayLabel}>{t`Folders`}</Text>
        </span>

        <div className={styles.sectionHeader}>
          <Text className={styles.displayLabel}>{t`Toggle all folders`}</Text>
          <TableCell
            align="right"
            padding={`0 ${themeCssVariables.spacing[1]} 0 ${themeCssVariables.spacing[2]}`}
          >
            <Checkbox
              checked={allSynced}
              onCheckedChange={() => handleToggleAllFolders()}
              size={'sm'}
            />
          </TableCell>
        </div>

        <div className={styles.foldersContainer}>
          <ul className={styles.treeList}>
            {folderTreeNodes.map((rootFolder) => (
              <SettingsMessageFoldersTreeItem
                key={rootFolder.folder.id}
                folderTreeNode={rootFolder}
                onToggleFolder={handleToggleFolder}
              />
            ))}
          </ul>
        </div>
      </Table>
    </Section.Root>
  );
};
