import { t } from '@lingui/core/macro';

import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { isNonEmptyArray } from 'twenty-shared/utils';
import { Card } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';
import { AgentMessageRole } from '~/generated-admin/graphql';

import { ChatReferenceNavigationEnabledContext } from '@/ai/contexts/ChatReferenceNavigationEnabledContext';
import { SettingsAdminChatMessage } from '@/settings/admin-panel/components/SettingsAdminChatMessage';
import { type AdminChatThreadMessage } from '@/settings/admin-panel/types/AdminChatThreadMessage';
import { isRenderableAdminChatMessagePart } from '@/settings/admin-panel/utils/isRenderableAdminChatMessagePart';

import styles from './SettingsAdminChatThreadMessageList.module.css';

type SettingsAdminChatThreadMessageListProps = {
  messages: AdminChatThreadMessage[];
};

export const SettingsAdminChatThreadMessageList = ({
  messages,
}: SettingsAdminChatThreadMessageListProps) => {
  const visibleMessages = messages.filter(
    (message) =>
      message.role !== AgentMessageRole.SYSTEM &&
      message.parts.some(isRenderableAdminChatMessagePart),
  );

  if (!isNonEmptyArray(visibleMessages)) {
    return (
      <Card.Root rounded>
        <TableRow gridTemplateColumns="1fr">
          <TableCell
            color={themeCssVariables.font.color.tertiary}
            align="center"
          >
            {t`No messages found.`}
          </TableCell>
        </TableRow>
      </Card.Root>
    );
  }

  return (
    <ChatReferenceNavigationEnabledContext.Provider value={false}>
      <div className={styles.messagesContainer}>
        {visibleMessages.map((message) => (
          <SettingsAdminChatMessage key={message.id} message={message} />
        ))}
      </div>
    </ChatReferenceNavigationEnabledContext.Provider>
  );
};
