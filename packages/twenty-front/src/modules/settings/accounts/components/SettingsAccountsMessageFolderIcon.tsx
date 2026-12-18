import { MessageFolderImportPolicy } from 'twenty-shared/types';

import { themeCssVariables } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAccountsMessageFolderIcon.module.css';

type SettingsAccountsMessageFolderIconProps = {
  className?: string;
  value?: MessageFolderImportPolicy;
};
type StyledCardMediaProps = ComponentProps<'div'>;
const StyledCardMedia = ({ className, ...props }: StyledCardMediaProps) => (
  <div
    className={clsx(styles.cardMedia, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCardMediaContentProps = ComponentProps<'div'>;
const StyledCardMediaContent = ({
  className,
  ...props
}: StyledCardMediaContentProps) => (
  <div
    className={clsx(styles.cardMediaContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderRowProps = ComponentProps<'div'>;
const StyledFolderRow = ({ className, ...props }: StyledFolderRowProps) => (
  <div
    className={clsx(styles.folderRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderIconProps = ComponentProps<'div'> & { isDisabled?: boolean };
const StyledFolderIcon = ({
  className,
  style,
  isDisabled,
  ...props
}: StyledFolderIconProps) => (
  <div
    className={clsx(styles.folderIcon, className)}
    style={
      {
        ...style,
        '--folder-icon-1': (({ isDisabled }) =>
          isDisabled
            ? themeCssVariables.border.color.medium
            : themeCssVariables.accent.accent7)({ isDisabled, ...props } as {
          isDisabled?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFolderLabelProps = ComponentProps<'div'> & { isDisabled?: boolean };
const StyledFolderLabel = ({
  className,
  style,
  isDisabled,
  ...props
}: StyledFolderLabelProps) => (
  <div
    className={clsx(styles.folderLabel, className)}
    style={
      {
        ...style,
        '--folder-label-1': (({ isDisabled }) =>
          isDisabled
            ? themeCssVariables.border.color.medium
            : themeCssVariables.accent.accent7)({ isDisabled, ...props } as {
          isDisabled?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAccountsMessageFolderIcon = ({
  className,
  value,
}: SettingsAccountsMessageFolderIconProps) => {
  const isSelectedFolders =
    value === MessageFolderImportPolicy.SELECTED_FOLDERS;

  return (
    <StyledCardMedia className={className}>
      <StyledCardMediaContent>
        <StyledFolderRow>
          <StyledFolderIcon isDisabled={isSelectedFolders} />
          <StyledFolderLabel isDisabled={isSelectedFolders} />
        </StyledFolderRow>
        <StyledFolderRow>
          <StyledFolderIcon isDisabled={isSelectedFolders} />
          <StyledFolderLabel isDisabled={isSelectedFolders} />
        </StyledFolderRow>
        <StyledFolderRow>
          <StyledFolderIcon />
          <StyledFolderLabel />
        </StyledFolderRow>
        <StyledFolderRow>
          <StyledFolderIcon isDisabled={isSelectedFolders} />
          <StyledFolderLabel isDisabled={isSelectedFolders} />
        </StyledFolderRow>
        <StyledFolderRow>
          <StyledFolderIcon />
          <StyledFolderLabel />
        </StyledFolderRow>
      </StyledCardMediaContent>
    </StyledCardMedia>
  );
};
