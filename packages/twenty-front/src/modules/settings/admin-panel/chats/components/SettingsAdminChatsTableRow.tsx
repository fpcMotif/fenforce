import { t } from '@lingui/core/macro';

import { isNonEmptyString } from '@sniptt/guards';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { Tag } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';

import { SETTINGS_ADMIN_CHATS_TABLE_GRID } from '@/settings/admin-panel/chats/constants/SettingsAdminChatsTableGrid';
import { type AdminChatThreadListItem } from '@/settings/admin-panel/chats/types/AdminChatThreadListItem';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';

import styles from './SettingsAdminChatsTableRow.module.css';

type SettingsAdminChatsTableRowProps = {
  thread: AdminChatThreadListItem;
};

export const SettingsAdminChatsTableRow = ({
  thread,
}: SettingsAdminChatsTableRowProps) => {
  return (
    <TableRow
      to={getSettingsPath(SettingsPath.AdminPanelWorkspaceChatThread, {
        workspaceId: thread.workspaceId,
        threadId: thread.id,
      })}
      gridAutoColumns={SETTINGS_ADMIN_CHATS_TABLE_GRID}
      isClickable
    >
      <TableCell minWidth="0" overflow="hidden">
        <OverflowingTextWithTooltip
          text={
            isNonEmptyString(thread.workspaceDisplayName)
              ? thread.workspaceDisplayName
              : thread.workspaceId
          }
        />
      </TableCell>
      <TableCell minWidth="0" overflow="hidden">
        <OverflowingTextWithTooltip
          text={isNonEmptyString(thread.userEmail) ? thread.userEmail : '-'}
        />
      </TableCell>
      <TableCell
        color={themeCssVariables.font.color.primary}
        minWidth="0"
        overflow="hidden"
      >
        <OverflowingTextWithTooltip
          text={isNonEmptyString(thread.title) ? thread.title : t`Untitled`}
        />
      </TableCell>
      <TableCell align="right">{thread.messageCount}</TableCell>
      <TableCell align="right">
        {thread.userReplyCount === 0 ? (
          <span className={styles.zeroReplies}>{thread.userReplyCount}</span>
        ) : (
          thread.userReplyCount
        )}
      </TableCell>
      <TableCell minWidth="0" overflow="hidden">
        <div className={styles.flagsContainer}>
          {thread.hasError && <Tag color="red">{t`Error`}</Tag>}
          {isDefined(thread.deletedAt) && <Tag color="gray">{t`Archived`}</Tag>}
          {thread.isOnboardingThread && <Tag color="blue">{t`Onboarding`}</Tag>}
        </div>
      </TableCell>
      <TableCell align="right">
        {new Date(thread.createdAt).toLocaleDateString()}
      </TableCell>
    </TableRow>
  );
};
