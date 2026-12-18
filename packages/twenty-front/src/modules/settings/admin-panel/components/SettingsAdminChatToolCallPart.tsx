import { t } from '@lingui/core/macro';
import { useState, type ComponentProps, type CSSProperties } from 'react';

import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';
import { JsonTree } from 'twenty-ui/components';
import { IconChevronDown, IconChevronUp, IconTool } from 'twenty-ui/icon';
import { Tag } from 'twenty-ui/primitives/data-display';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';
import { themeCssVariables } from 'twenty-ui/theme';

import { type AdminChatThreadMessagePart } from '@/settings/admin-panel/types/AdminChatThreadMessagePart';
import { getAdminToolDisplayName } from '@/settings/admin-panel/utils/getAdminToolDisplayName';
import { parseAdminToolJson } from '@/settings/admin-panel/utils/parseAdminToolJson';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { clsx } from 'clsx';

import styles from './SettingsAdminChatToolCallPart.module.css';

type SettingsAdminChatToolCallPartProps = {
  part: AdminChatThreadMessagePart;
};
type StyledContainerProps = ComponentProps<'div'>;
const StyledContainer = ({ className, ...props }: StyledContainerProps) => (
  <div
    className={clsx(styles.container, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledToggleRowProps = ComponentProps<'button'>;
const StyledToggleRow = ({ className, ...props }: StyledToggleRowProps) => (
  <button
    className={clsx(styles.toggleRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledToolLabelProps = ComponentProps<'span'>;
const StyledToolLabel = ({ className, ...props }: StyledToolLabelProps) => (
  <span
    className={clsx(styles.toolLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledRightContentProps = ComponentProps<'span'>;
const StyledRightContent = ({
  className,
  ...props
}: StyledRightContentProps) => (
  <span
    className={clsx(styles.rightContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTabContainerProps = ComponentProps<'div'>;
const StyledTabContainer = ({
  className,
  ...props
}: StyledTabContainerProps) => (
  <div
    className={clsx(styles.tabContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTabProps = ComponentProps<'button'> & { isActive: boolean };
const StyledTab = ({
  className,
  style,
  isActive,
  ...props
}: StyledTabProps) => (
  <button
    className={clsx(styles.tab, className)}
    style={
      {
        ...style,
        '--tab-1': (({ isActive }) =>
          isActive ? themeCssVariables.font.color.primary : 'transparent')({
          isActive,
          ...props,
        } as { isActive: boolean }),
        '--tab-2': (({ isActive }) =>
          isActive
            ? themeCssVariables.font.color.primary
            : themeCssVariables.font.color.tertiary)({ isActive, ...props } as {
          isActive: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledJsonTreeContainerProps = ComponentProps<'div'>;
const StyledJsonTreeContainer = ({
  className,
  ...props
}: StyledJsonTreeContainerProps) => (
  <div
    className={clsx(styles.jsonTreeContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledErrorMessageProps = ComponentProps<'div'>;
const StyledErrorMessage = ({
  className,
  ...props
}: StyledErrorMessageProps) => (
  <div
    className={clsx(styles.errorMessage, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledEmptyTabLabelProps = ComponentProps<'div'>;
const StyledEmptyTabLabel = ({
  className,
  ...props
}: StyledEmptyTabLabelProps) => (
  <div
    className={clsx(styles.emptyTabLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAdminChatToolCallPart = ({
  part,
}: SettingsAdminChatToolCallPartProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'output' | 'input'>(
    isDefined(part.toolOutput) ? 'output' : 'input',
  );
  const { copyToClipboard } = useCopyToClipboard();

  const toolName = getAdminToolDisplayName(part);

  const hasToolError =
    part.state === 'output-error' || isNonEmptyString(part.errorMessage);

  const activeJsonValue = parseAdminToolJson(
    activeTab === 'output' ? part.toolOutput : part.toolInput,
  );

  return (
    <StyledContainer>
      <StyledToggleRow
        aria-expanded={isExpanded}
        onClick={() =>
          setIsExpanded((previousIsExpanded) => !previousIsExpanded)
        }
      >
        <StyledToolLabel>
          <IconTool size={14} />
          {toolName}
          {hasToolError && <Tag color="red">{t`Failed`}</Tag>}
        </StyledToolLabel>
        <StyledRightContent>
          {isExpanded ? (
            <IconChevronUp size={14} />
          ) : (
            <IconChevronDown size={14} />
          )}
        </StyledRightContent>
      </StyledToggleRow>
      <AnimatedExpandableContainer isExpanded={isExpanded} mode="fit-content">
        <StyledTabContainer>
          <StyledTab
            isActive={activeTab === 'output'}
            onClick={() => setActiveTab('output')}
          >
            {t`Output`}
          </StyledTab>
          <StyledTab
            isActive={activeTab === 'input'}
            onClick={() => setActiveTab('input')}
          >
            {t`Input`}
          </StyledTab>
        </StyledTabContainer>
        {isDefined(activeJsonValue) ? (
          <StyledJsonTreeContainer>
            <JsonTree
              value={activeJsonValue}
              shouldExpandNodeInitially={() => false}
              emptyArrayLabel={t`Empty Array`}
              emptyObjectLabel={t`Empty Object`}
              emptyStringLabel={t`[empty string]`}
              arrowButtonCollapsedLabel={t`Expand`}
              arrowButtonExpandedLabel={t`Collapse`}
              onNodeValueClick={copyToClipboard}
            />
          </StyledJsonTreeContainer>
        ) : (
          <StyledEmptyTabLabel>
            {activeTab === 'output' ? t`No output` : t`No input`}
          </StyledEmptyTabLabel>
        )}
        {isNonEmptyString(part.errorMessage) && (
          <StyledErrorMessage>{part.errorMessage}</StyledErrorMessage>
        )}
      </AnimatedExpandableContainer>
    </StyledContainer>
  );
};
