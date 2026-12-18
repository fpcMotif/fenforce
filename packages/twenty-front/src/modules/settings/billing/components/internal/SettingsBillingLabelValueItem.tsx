import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { type ReactNode, type ComponentProps, type CSSProperties } from 'react';
import { IconInfoCircle } from 'twenty-ui/icon';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './SettingsBillingLabelValueItem.module.css';

type SettingsBillingLabelValueItemProps = {
  label: string;
  value: ReactNode;
  isValueInPrimaryColor?: boolean;
  tooltipText?: string;
  tooltipId?: string;
};
type StyledContainerProps = ComponentProps<'div'>;
const StyledContainer = ({ className, ...props }: StyledContainerProps) => (
  <div
    className={clsx(styles.container, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLabelWrapperProps = ComponentProps<'span'>;
const StyledLabelWrapper = ({
  className,
  ...props
}: StyledLabelWrapperProps) => (
  <span
    className={clsx(styles.labelWrapper, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledLabelSpanProps = ComponentProps<'span'>;
const StyledLabelSpan = ({ className, ...props }: StyledLabelSpanProps) => (
  <span
    className={clsx(styles.labelSpan, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledInfoIconProps = ComponentProps<typeof IconInfoCircle>;
const StyledInfoIcon = ({ className, ...props }: StyledInfoIconProps) => (
  <IconInfoCircle
    className={clsx(styles.infoIcon, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledValueSpanProps = ComponentProps<'span'> & {
  isPrimaryColor: boolean;
};
const StyledValueSpan = ({
  className,
  style,
  isPrimaryColor,
  ...props
}: StyledValueSpanProps) => (
  <span
    className={clsx(styles.valueSpan, className)}
    style={
      {
        ...style,
        '--value-span-1': (({ isPrimaryColor }) =>
          isPrimaryColor
            ? themeCssVariables.font.color.primary
            : themeCssVariables.font.color.secondary)({
          isPrimaryColor,
          ...props,
        } as { isPrimaryColor: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsBillingLabelValueItem = ({
  label,
  value,
  isValueInPrimaryColor = false,
  tooltipText,
  tooltipId,
}: SettingsBillingLabelValueItemProps) => {
  return (
    <StyledContainer>
      <StyledLabelWrapper>
        <StyledLabelSpan>{label}</StyledLabelSpan>
        {tooltipText && tooltipId && (
          <Tooltip
            content={tooltipText}
            arrow
            side="top"
            delay={TooltipDelay.shortDelay}
            positionMethod="fixed"
          >
            <StyledInfoIcon id={tooltipId} size={12} />
          </Tooltip>
        )}
      </StyledLabelWrapper>
      <StyledValueSpan isPrimaryColor={isValueInPrimaryColor}>
        {value}
      </StyledValueSpan>
    </StyledContainer>
  );
};
