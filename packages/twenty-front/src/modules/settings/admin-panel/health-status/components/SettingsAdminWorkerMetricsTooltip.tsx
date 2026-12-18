import type { LineSeries, Point } from '@nivo/line';
import {
  type ReactElement,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { clsx } from 'clsx';

import styles from './SettingsAdminWorkerMetricsTooltip.module.css';
type StyledTooltipContainerProps = ComponentProps<'div'>;
const StyledTooltipContainer = ({
  className,
  ...props
}: StyledTooltipContainerProps) => (
  <div
    className={clsx(styles.tooltipContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTooltipItemProps = ComponentProps<'div'>;
const StyledTooltipItem = ({ className, ...props }: StyledTooltipItemProps) => (
  <div
    className={clsx(styles.tooltipItem, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTooltipColorCircleProps = ComponentProps<'div'> & { color: string };
const StyledTooltipColorCircle = ({
  className,
  style,
  color,
  ...props
}: StyledTooltipColorCircleProps) => (
  <div
    className={clsx(styles.tooltipColorCircle, className)}
    style={
      {
        ...style,
        '--tooltip-color-circle-1': (({ color }) => color)({
          color,
          ...props,
        } as { color: string }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTooltipDataRowProps = ComponentProps<'div'>;
const StyledTooltipDataRow = ({
  className,
  ...props
}: StyledTooltipDataRowProps) => (
  <div
    className={clsx(styles.tooltipDataRow, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTooltipValueProps = ComponentProps<'span'>;
const StyledTooltipValue = ({
  className,
  ...props
}: StyledTooltipValueProps) => (
  <span
    className={clsx(styles.tooltipValue, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type SettingsAdminWorkerMetricsTooltipProps = {
  slice: {
    points: readonly Point<LineSeries>[];
  };
};

export const SettingsAdminWorkerMetricsTooltip = ({
  slice,
}: SettingsAdminWorkerMetricsTooltipProps): ReactElement => {
  return (
    <StyledTooltipContainer>
      {slice.points.map((point) => (
        <StyledTooltipItem key={point.id} color={point.seriesColor}>
          <StyledTooltipColorCircle color={point.seriesColor} />
          <StyledTooltipDataRow>
            <span>{point.seriesId}</span>
            <StyledTooltipValue>{point.data.yFormatted}</StyledTooltipValue>
          </StyledTooltipDataRow>
        </StyledTooltipItem>
      ))}
    </StyledTooltipContainer>
  );
};
