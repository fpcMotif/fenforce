import { IconPoint } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './AdvancedSettingsContentWrapperWithDot.module.css';
type StyledWrapperProps = ComponentProps<'div'>;
const StyledWrapper = ({ className, ...props }: StyledWrapperProps) => (
  <div
    className={clsx(styles.wrapper, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type DotPosition = 'top' | 'centered';

type AdvancedSettingsContentWrapperWithDotProps = {
  children: React.ReactNode;
  hideDot?: boolean;
  dotPosition?: DotPosition;
};
type StyledDotContainerProps = ComponentProps<'div'> & {
  dotPosition: DotPosition;
};
const StyledDotContainer = ({
  className,
  style,
  dotPosition,
  ...props
}: StyledDotContainerProps) => (
  <div
    className={clsx(styles.dotContainer, className)}
    style={
      {
        ...style,
        '--dot-container-1': (({ dotPosition }) =>
          dotPosition === 'top' ? 'stretch' : 'center')({
          dotPosition,
          ...props,
        } as { dotPosition: DotPosition }),
        '--dot-container-2': (({ dotPosition }) =>
          dotPosition === 'top' ? '0' : 'auto')({ dotPosition, ...props } as {
          dotPosition: DotPosition;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledIconPointContainerProps = ComponentProps<'span'>;
const StyledIconPointContainer = ({
  className,
  ...props
}: StyledIconPointContainerProps) => (
  <span
    className={clsx(styles.iconPointContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const AdvancedSettingsContentWrapperWithDot = ({
  children,
  hideDot = false,
  dotPosition = 'centered',
}: AdvancedSettingsContentWrapperWithDotProps) => {
  const theme = useTheme();

  return (
    <StyledWrapper>
      {!hideDot && (
        <StyledDotContainer dotPosition={dotPosition}>
          <StyledIconPointContainer>
            <IconPoint
              size={12}
              color={theme.color.yellow}
              fill={theme.color.yellow}
            />
          </StyledIconPointContainer>
        </StyledDotContainer>
      )}
      {children}
    </StyledWrapper>
  );
};
