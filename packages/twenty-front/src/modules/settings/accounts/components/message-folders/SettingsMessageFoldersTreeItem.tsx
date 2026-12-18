import { type MessageFolder } from '@/accounts/types/MessageFolder';
import { SettingsAccountsMessageFolderIcon } from '@/settings/accounts/components/message-folders/SettingsAccountsMessageFolderIcon';
import { SettingsMessageFoldersBreadcrumb } from '@/settings/accounts/components/message-folders/SettingsMessageFoldersBreadcrumb';
import { type MessageFolderTreeNode } from '@/settings/accounts/components/message-folders/utils/computeMessageFolderTree';
import { countNestedFolders } from '@/settings/accounts/components/message-folders/utils/countNestedFolders';
import { formatFolderName } from '@/settings/accounts/components/message-folders/utils/formatFolderName';
import { isFolderTreePartiallySelected } from '@/settings/accounts/components/message-folders/utils/isFolderTreePartiallySelected';
import { useLingui } from '@lingui/react/macro';
import { useState, type ComponentProps, type CSSProperties } from 'react';
import { MessageFolderPendingSyncAction } from 'twenty-shared/types';
import { Status } from 'twenty-ui/primitives/data-display';
import { Checkbox } from 'twenty-ui/primitives/input';
import { IconChevronDown, IconChevronUp } from 'twenty-ui/icon';

import { clsx } from 'clsx';

import styles from './SettingsMessageFoldersTreeItem.module.css';

type SettingsMessageFoldersTreeItemProps = {
  depth?: number;
  folderTreeNode: MessageFolderTreeNode;
  isLast?: boolean;
  onToggleFolder: (folder: MessageFolder) => void;
  parentsIsLastList?: boolean[];
};

const BREADCRUMB_WIDTH = 24;
type StyledTreeItemProps = ComponentProps<'li'>;
const StyledTreeItem = ({ className, ...props }: StyledTreeItemProps) => (
  <li
    className={clsx(styles.treeItem, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledNestedListProps = ComponentProps<'ul'>;
const StyledNestedList = ({ className, ...props }: StyledNestedListProps) => (
  <ul
    className={clsx(styles.nestedList, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCollapsibleWrapperProps = ComponentProps<'div'> & {
  isExpanded: boolean;
};
const StyledCollapsibleWrapper = ({
  className,
  style,
  isExpanded,
  ...props
}: StyledCollapsibleWrapperProps) => (
  <div
    className={clsx(styles.collapsibleWrapper, className)}
    style={
      {
        ...style,
        '--collapsible-wrapper-1': (({ isExpanded }) =>
          isExpanded ? '1fr' : '0fr')({ isExpanded, ...props } as {
          isExpanded: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCollapsibleContentProps = ComponentProps<'div'>;
const StyledCollapsibleContent = ({
  className,
  ...props
}: StyledCollapsibleContentProps) => (
  <div
    className={clsx(styles.collapsibleContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTreeItemContentProps = ComponentProps<'div'> & { depth: number };
const StyledTreeItemContent = ({
  className,
  style,
  depth,
  ...props
}: StyledTreeItemContentProps) => (
  <div
    className={clsx(styles.treeItemContent, className)}
    style={
      {
        ...style,
        '--tree-item-content-1': `${(({ depth }) => depth * BREADCRUMB_WIDTH)({ depth, ...props } as { depth: number })}px`,
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderContentProps = ComponentProps<'div'>;
const StyledFolderContent = ({
  className,
  ...props
}: StyledFolderContentProps) => (
  <div
    className={clsx(styles.folderContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderInfoProps = ComponentProps<'div'>;
const StyledFolderInfo = ({ className, ...props }: StyledFolderInfoProps) => (
  <div
    className={clsx(styles.folderInfo, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderNameProps = ComponentProps<'span'>;
const StyledFolderName = ({ className, ...props }: StyledFolderNameProps) => (
  <span
    className={clsx(styles.folderName, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledRightSectionProps = ComponentProps<'div'>;
const StyledRightSection = ({
  className,
  ...props
}: StyledRightSectionProps) => (
  <div
    className={clsx(styles.rightSection, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledChildCountProps = ComponentProps<'span'>;
const StyledChildCount = ({ className, ...props }: StyledChildCountProps) => (
  <span
    className={clsx(styles.childCount, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledExpandButtonProps = ComponentProps<'button'>;
const StyledExpandButton = ({
  className,
  ...props
}: StyledExpandButtonProps) => (
  <button
    className={clsx(styles.expandButton, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCheckboxWrapperProps = ComponentProps<'div'>;
const StyledCheckboxWrapper = ({
  className,
  ...props
}: StyledCheckboxWrapperProps) => (
  <div
    className={clsx(styles.checkboxWrapper, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsMessageFoldersTreeItem = ({
  depth = 0,
  folderTreeNode,
  isLast = false,
  onToggleFolder,
  parentsIsLastList = [],
}: SettingsMessageFoldersTreeItemProps) => {
  const { t } = useLingui();
  const [isExpanded, setIsExpanded] = useState(true);

  const { children, folder, hasChildren } = folderTreeNode;
  const childCount = hasChildren ? countNestedFolders(folderTreeNode) : 0;
  const isIndeterminate =
    hasChildren &&
    !folder.isSynced &&
    isFolderTreePartiallySelected(folderTreeNode);

  const handleExpandToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  const handleRowClick = () => {
    if (hasChildren) {
      setIsExpanded(!isExpanded);
    }
  };

  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const childParentsIsLastList =
    depth > 0 ? [...parentsIsLastList, isLast] : parentsIsLastList;

  return (
    <StyledTreeItem>
      <StyledTreeItemContent depth={depth} onClick={handleRowClick}>
        {depth > 0 && (
          <SettingsMessageFoldersBreadcrumb
            depth={depth}
            isLast={isLast}
            parentsIsLastList={parentsIsLastList}
          />
        )}

        <StyledFolderContent>
          <StyledFolderInfo>
            <SettingsAccountsMessageFolderIcon
              folder={folder}
              isChildFolder={depth > 0}
            />
            <StyledFolderName>{formatFolderName(folder.name)}</StyledFolderName>
          </StyledFolderInfo>

          <StyledRightSection>
            {folder.pendingSyncAction ===
              MessageFolderPendingSyncAction.FOLDER_IMPORT && (
              <Status color="turquoise" loading>{t`Importing`}</Status>
            )}

            {hasChildren && (
              <>
                <StyledChildCount>{childCount}</StyledChildCount>
                <StyledExpandButton
                  aria-label={
                    isExpanded ? t`Collapse folder` : t`Expand folder`
                  }
                  onClick={handleExpandToggle}
                >
                  {isExpanded ? (
                    <IconChevronUp size={16} />
                  ) : (
                    <IconChevronDown size={16} />
                  )}
                </StyledExpandButton>
              </>
            )}

            <StyledCheckboxWrapper onClick={handleCheckboxClick}>
              <Checkbox
                checked={folder.isSynced}
                indeterminate={isIndeterminate}
                onCheckedChange={() => onToggleFolder(folder)}
                size={'sm'}
              />
            </StyledCheckboxWrapper>
          </StyledRightSection>
        </StyledFolderContent>
      </StyledTreeItemContent>

      {hasChildren && (
        <StyledCollapsibleWrapper isExpanded={isExpanded}>
          <StyledCollapsibleContent>
            <StyledNestedList>
              {children.map((child, index) => (
                <SettingsMessageFoldersTreeItem
                  key={child.folder.id}
                  depth={depth + 1}
                  folderTreeNode={child}
                  isLast={index === children.length - 1}
                  onToggleFolder={onToggleFolder}
                  parentsIsLastList={childParentsIsLastList}
                />
              ))}
            </StyledNestedList>
          </StyledCollapsibleContent>
        </StyledCollapsibleWrapper>
      )}
    </StyledTreeItem>
  );
};
