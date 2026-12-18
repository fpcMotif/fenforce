import { t } from '@lingui/core/macro';

import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { LazyMarkdownRenderer } from '@/ai/components/LazyMarkdownRenderer';
import { SettingsAdminChatAskQuestionsPart } from '@/settings/admin-panel/components/SettingsAdminChatAskQuestionsPart';
import { SettingsAdminChatCollapsibleSection } from '@/settings/admin-panel/components/SettingsAdminChatCollapsibleSection';
import { SettingsAdminChatToolCallPart } from '@/settings/admin-panel/components/SettingsAdminChatToolCallPart';
import { type AdminChatThreadMessagePart } from '@/settings/admin-panel/types/AdminChatThreadMessagePart';
import { parseAdminAskQuestionsResult } from '@/settings/admin-panel/utils/parseAdminAskQuestionsResult';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAdminChatMessagePartRenderer.module.css';

type SettingsAdminChatMessagePartRendererProps = {
  part: AdminChatThreadMessagePart;
  isUserMessage: boolean;
};
type StyledTextContentProps = ComponentProps<'div'> & { isUser?: boolean };
const StyledTextContent = ({
  className,
  style,
  isUser,
  ...props
}: StyledTextContentProps) => (
  <div
    className={clsx(styles.textContent, className)}
    style={
      {
        ...style,
        '--text-content-1': (({ isUser }) =>
          isUser ? themeCssVariables.background.tertiary : 'transparent')({
          isUser,
          ...props,
        } as { isUser?: boolean }),
        '--text-content-2': (({ isUser }) =>
          isUser
            ? themeCssVariables.font.color.secondary
            : themeCssVariables.font.color.primary)({ isUser, ...props } as {
          isUser?: boolean;
        }),
        '--text-content-3': (({ isUser }) =>
          isUser
            ? themeCssVariables.font.weight.medium
            : themeCssVariables.font.weight.regular)({ isUser, ...props } as {
          isUser?: boolean;
        }),
        '--text-content-4': (({ isUser }) =>
          isUser ? `0 ${themeCssVariables.spacing[2]}` : '0')({
          isUser,
          ...props,
        } as { isUser?: boolean }),
        '--text-content-5': (({ isUser }) => (isUser ? 'pre-wrap' : 'normal'))({
          isUser,
          ...props,
        } as { isUser?: boolean }),
        '--text-content-6': (({ isUser }) => (isUser ? 'fit-content' : '100%'))(
          { isUser, ...props } as { isUser?: boolean },
        ),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledReasoningContentProps = ComponentProps<'div'>;
const StyledReasoningContent = ({
  className,
  ...props
}: StyledReasoningContentProps) => (
  <div
    className={clsx(styles.reasoningContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAdminChatMessagePartRenderer = ({
  part,
  isUserMessage,
}: SettingsAdminChatMessagePartRendererProps) => {
  if (part.type === 'text' && isNonEmptyString(part.textContent)) {
    return (
      <StyledTextContent isUser={isUserMessage}>
        {isUserMessage ? (
          part.textContent
        ) : (
          <LazyMarkdownRenderer text={part.textContent} />
        )}
      </StyledTextContent>
    );
  }

  if (part.type === 'reasoning' && isNonEmptyString(part.reasoningContent)) {
    return (
      <SettingsAdminChatCollapsibleSection label={t`Reasoning`}>
        <StyledReasoningContent>{part.reasoningContent}</StyledReasoningContent>
      </SettingsAdminChatCollapsibleSection>
    );
  }

  const askQuestionsResult = parseAdminAskQuestionsResult(part);

  if (isDefined(askQuestionsResult)) {
    return (
      <SettingsAdminChatAskQuestionsPart
        part={part}
        result={askQuestionsResult}
      />
    );
  }

  return <SettingsAdminChatToolCallPart part={part} />;
};
