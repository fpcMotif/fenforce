import { IconArrowDown, IconArrowUp } from 'twenty-ui/icon';

import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAccountsMessageAutoCreationIcon.module.css';

type SettingsAccountsMessageAutoCreationIconProps = {
  className?: string;
  isSentActive?: boolean;
  isReceivedActive?: boolean;
};
type StyledIconContainerProps = ComponentProps<'div'>;
const StyledIconContainer = ({
  className,
  ...props
}: StyledIconContainerProps) => (
  <div
    className={clsx(styles.iconContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledDirectionSkeletonProps = ComponentProps<'div'> & {
  isActive?: boolean;
};
const StyledDirectionSkeleton = ({
  className,
  style,
  isActive,
  ...props
}: StyledDirectionSkeletonProps) => (
  <div
    className={clsx(styles.directionSkeleton, className)}
    style={
      {
        ...style,
        '--direction-skeleton-1': (({ isActive }) =>
          isActive
            ? themeCssVariables.accent.accent7
            : themeCssVariables.border.color.medium)({ isActive, ...props } as {
          isActive?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAccountsMessageAutoCreationIcon = ({
  className,
  isSentActive,
  isReceivedActive,
}: SettingsAccountsMessageAutoCreationIconProps) => {
  const theme = useTheme();

  return (
    <StyledIconContainer className={className}>
      <StyledDirectionSkeleton isActive={isSentActive}>
        <IconArrowUp size={theme.icon.size.sm} stroke={theme.icon.stroke.md} />
      </StyledDirectionSkeleton>
      <StyledDirectionSkeleton isActive={isReceivedActive}>
        <IconArrowDown
          size={theme.icon.size.sm}
          stroke={theme.icon.stroke.md}
        />
      </StyledDirectionSkeleton>
    </StyledIconContainer>
  );
};
