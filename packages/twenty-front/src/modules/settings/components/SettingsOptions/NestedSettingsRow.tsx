import { type ReactNode, type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './NestedSettingsRow.module.css';

type NestedSettingsRowProps = {
  children: ReactNode;
  isLast?: boolean;
  guideOffset?: string;
};
type StyledNestedRowProps = ComponentProps<'div'>;
const StyledNestedRow = ({ className, ...props }: StyledNestedRowProps) => (
  <div
    className={clsx(styles.nestedRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledGuideProps = ComponentProps<'div'> & {
  isLast: boolean;
  guideOffset: string;
};
const StyledGuide = ({
  className,
  style,
  isLast,
  guideOffset,
  ...props
}: StyledGuideProps) => (
  <div
    className={clsx(styles.guide, className)}
    style={
      {
        ...style,
        '--guide-1': (({ isLast }) => (isLast ? 'none' : 'block'))({
          isLast,
          guideOffset,
          ...props,
        } as {
          isLast: boolean;
          guideOffset: string;
        }),
        '--guide-2': (({ guideOffset }) => guideOffset)({
          isLast,
          guideOffset,
          ...props,
        } as {
          isLast: boolean;
          guideOffset: string;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

// Settings rows own their top padding, so the guide covers that inset too.
export const NestedSettingsRow = ({
  children,
  isLast = false,
  guideOffset = '50%',
}: NestedSettingsRowProps) => (
  <StyledNestedRow>
    <StyledGuide aria-hidden="true" isLast={isLast} guideOffset={guideOffset} />
    {children}
  </StyledNestedRow>
);
