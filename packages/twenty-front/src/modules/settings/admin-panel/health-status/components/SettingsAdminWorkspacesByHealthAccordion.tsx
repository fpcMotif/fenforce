import { t } from '@lingui/core/macro';
import { useState, type ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { IconChevronDown, IconChevronRight } from 'twenty-ui/icon';
import { AnimatedExpandableContainer } from 'twenty-ui/primitives/layout';
import { Card } from 'twenty-ui/primitives/surfaces';
import { clsx } from 'clsx';

import styles from './SettingsAdminWorkspacesByHealthAccordion.module.css';
type StyledAccordionHeaderButtonProps = ComponentProps<'button'>;
const StyledAccordionHeaderButton = ({
  className,
  ...props
}: StyledAccordionHeaderButtonProps) => (
  <button
    className={clsx(styles.accordionHeaderButton, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledAccordionHeaderButtonDisabledProps = ComponentProps<'button'>;
const StyledAccordionHeaderButtonDisabled = ({
  className,
  ...props
}: StyledAccordionHeaderButtonDisabledProps) => (
  <button
    className={clsx(
      styles.accordionHeaderButton,
      styles.accordionHeaderButtonDisabled,
      className,
    )}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledAccordionContentProps = ComponentProps<'div'>;
const StyledAccordionContent = ({
  className,
  ...props
}: StyledAccordionContentProps) => (
  <div
    className={clsx(styles.accordionContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledWorkspaceListProps = ComponentProps<'ul'>;
const StyledWorkspaceList = ({
  className,
  ...props
}: StyledWorkspaceListProps) => (
  <ul
    className={clsx(styles.workspaceList, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledWorkspaceListItemProps = ComponentProps<'li'>;
const StyledWorkspaceListItem = ({
  className,
  ...props
}: StyledWorkspaceListItemProps) => (
  <li
    className={clsx(styles.workspaceListItem, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledWorkspaceLinkProps = ComponentProps<typeof Link>;
const StyledWorkspaceLink = ({
  className,
  ...props
}: StyledWorkspaceLinkProps) => (
  <Link
    className={clsx(styles.workspaceLink, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type WorkspaceUpgradeRefItem = {
  id: string;
  name?: string | null;
};

type SettingsAdminWorkspacesByHealthAccordionProps = {
  filledLabel: string;
  emptyLabel: string;
  workspaces: WorkspaceUpgradeRefItem[];
  defaultExpanded?: boolean;
};

export const SettingsAdminWorkspacesByHealthAccordion = ({
  filledLabel,
  emptyLabel,
  workspaces,
  defaultExpanded = false,
}: SettingsAdminWorkspacesByHealthAccordionProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const hasWorkspaces = workspaces.length > 0;

  return (
    <Card.Root rounded={true}>
      {hasWorkspaces ? (
        <StyledAccordionHeaderButton
          onClick={() => setIsExpanded((currentValue) => !currentValue)}
        >
          <span>{filledLabel}</span>
          {isExpanded ? (
            <IconChevronDown size={16} />
          ) : (
            <IconChevronRight size={16} />
          )}
        </StyledAccordionHeaderButton>
      ) : (
        <StyledAccordionHeaderButtonDisabled>
          <span>{emptyLabel}</span>
        </StyledAccordionHeaderButtonDisabled>
      )}
      {hasWorkspaces && (
        <AnimatedExpandableContainer
          isExpanded={isExpanded}
          dimension="height"
          mode="scroll-height"
        >
          <StyledAccordionContent>
            <StyledWorkspaceList>
              {workspaces.map((workspace) => (
                <StyledWorkspaceListItem key={workspace.id}>
                  <StyledWorkspaceLink
                    to={getSettingsPath(
                      SettingsPath.AdminPanelWorkspaceDetail,
                      { workspaceId: workspace.id },
                    )}
                  >
                    {workspace.name ?? t`Unknown workspace`}
                    {' - '}
                    {workspace.id}
                  </StyledWorkspaceLink>
                </StyledWorkspaceListItem>
              ))}
            </StyledWorkspaceList>
          </StyledAccordionContent>
        </AnimatedExpandableContainer>
      )}
    </Card.Root>
  );
};
