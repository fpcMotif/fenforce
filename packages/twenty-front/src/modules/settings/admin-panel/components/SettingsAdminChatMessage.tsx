import { t } from '@lingui/core/macro';

import { SettingsAdminChatCollapsibleSection } from '@/settings/admin-panel/components/SettingsAdminChatCollapsibleSection';
import { SettingsAdminChatMessagePartRenderer } from '@/settings/admin-panel/components/SettingsAdminChatMessagePartRenderer';
import { type AdminChatThreadMessage } from '@/settings/admin-panel/types/AdminChatThreadMessage';
import { isRenderableAdminChatMessagePart } from '@/settings/admin-panel/utils/isRenderableAdminChatMessagePart';
import { AgentMessageRole } from '~/generated-admin/graphql';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAdminChatMessage.module.css';

type SettingsAdminChatMessageProps = {
  message: AdminChatThreadMessage;
};
type StyledMessageBubbleProps = ComponentProps<'div'> & { isUser?: boolean };
const StyledMessageBubble = ({
  className,
  style,
  isUser,
  ...props
}: StyledMessageBubbleProps) => (
  <div
    className={clsx(styles.messageBubble, className)}
    style={
      {
        ...style,
        '--message-bubble-1': (({ isUser }) =>
          isUser ? 'flex-end' : 'flex-start')({ isUser, ...props } as {
          isUser?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledRoleLabelProps = ComponentProps<'span'>;
const StyledRoleLabel = ({ className, ...props }: StyledRoleLabelProps) => (
  <span
    className={clsx(styles.roleLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTimestampProps = ComponentProps<'span'>;
const StyledTimestamp = ({ className, ...props }: StyledTimestampProps) => (
  <span
    className={clsx(styles.timestamp, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAdminChatMessage = ({
  message,
}: SettingsAdminChatMessageProps) => {
  const isUser = message.role === AgentMessageRole.USER;

  const renderableParts = message.parts
    .filter(isRenderableAdminChatMessagePart)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const messageBody = (
    <StyledMessageBubble isUser={isUser && !message.isHidden}>
      {!message.isHidden && <StyledRoleLabel>{message.role}</StyledRoleLabel>}
      {renderableParts.map((part) => (
        <SettingsAdminChatMessagePartRenderer
          key={part.orderIndex}
          part={part}
          isUserMessage={isUser}
        />
      ))}
      <StyledTimestamp>
        {new Date(message.createdAt).toLocaleString()}
      </StyledTimestamp>
    </StyledMessageBubble>
  );

  if (message.isHidden) {
    return (
      <SettingsAdminChatCollapsibleSection label={t`Kickoff prompt`}>
        {messageBody}
      </SettingsAdminChatCollapsibleSection>
    );
  }

  return messageBody;
};
