import { themeCssVariables } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAccountsVisibilityIcon.module.css';

type VisibilityElementState = 'active' | 'inactive';

type SettingsAccountsVisibilityIconProps = {
  className?: string;
  metadata?: VisibilityElementState;
  subject?: VisibilityElementState;
  body?: VisibilityElementState;
};
type StyledCardMediaProps = ComponentProps<'div'>;
const StyledCardMedia = ({ className, ...props }: StyledCardMediaProps) => (
  <div
    className={clsx(styles.cardMedia, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSubjectSkeletonProps = ComponentProps<'div'> & {
  isActive?: boolean;
};
const StyledSubjectSkeleton = ({
  className,
  style,
  isActive,
  ...props
}: StyledSubjectSkeletonProps) => (
  <div
    className={clsx(styles.subjectSkeleton, className)}
    style={
      {
        ...style,
        '--subject-skeleton-1': (({ isActive }) =>
          isActive
            ? themeCssVariables.accent.accent7
            : themeCssVariables.background.quaternary)({
          isActive,
          ...props,
        } as { isActive?: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMetadataSkeletonProps = ComponentProps<'div'> & {
  isActive?: boolean;
};
const StyledMetadataSkeleton = ({
  className,
  style,
  isActive,
  ...props
}: StyledMetadataSkeletonProps) => (
  <div
    className={clsx(styles.metadataSkeleton, className)}
    style={
      {
        ...style,
        '--metadata-skeleton-1': (({ isActive }) =>
          isActive
            ? themeCssVariables.accent.accent7
            : themeCssVariables.background.quaternary)({
          isActive,
          ...props,
        } as { isActive?: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledBodySkeletonProps = ComponentProps<'div'> & { isActive?: boolean };
const StyledBodySkeleton = ({
  className,
  style,
  isActive,
  ...props
}: StyledBodySkeletonProps) => (
  <div
    className={clsx(styles.bodySkeleton, className)}
    style={
      {
        ...style,
        '--body-skeleton-1': (({ isActive }) =>
          isActive
            ? themeCssVariables.accent.accent7
            : themeCssVariables.background.quaternary)({
          isActive,
          ...props,
        } as { isActive?: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsAccountsVisibilityIcon = ({
  className,
  metadata,
  subject,
  body,
}: SettingsAccountsVisibilityIconProps) => (
  <StyledCardMedia className={className}>
    {!!metadata && <StyledMetadataSkeleton isActive={metadata === 'active'} />}
    {!!subject && <StyledSubjectSkeleton isActive={subject === 'active'} />}
    {!!body && <StyledBodySkeleton isActive={body === 'active'} />}
  </StyledCardMedia>
);
