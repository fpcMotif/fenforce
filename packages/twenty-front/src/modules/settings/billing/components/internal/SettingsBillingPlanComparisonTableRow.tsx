import { SETTINGS_BILLING_COMPARED_PLAN_KEYS } from '@/settings/billing/constants/SettingsBillingComparedPlanKeys';
import {
  type SettingsBillingPlanComparisonCell,
  type SettingsBillingPlanComparisonRow,
} from '@/settings/billing/types/SettingsBillingPlanComparison';
import { useLingui } from '@lingui/react/macro';
import { IconCheck, IconX } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsBillingPlanComparisonTableRow.module.css';
type StyledFeatureCellProps = ComponentProps<'div'> & {
  hasTopBorder?: boolean;
  isLabel?: boolean;
};
const StyledFeatureCell = ({
  className,
  style,
  hasTopBorder,
  isLabel,
  ...props
}: StyledFeatureCellProps) => (
  <div
    className={clsx(styles.featureCell, className)}
    style={
      {
        ...style,
        '--feature-cell-1': (({ hasTopBorder }) =>
          hasTopBorder
            ? `1px solid ${themeCssVariables.border.color.medium}`
            : '0')({ hasTopBorder, isLabel, ...props } as {
          hasTopBorder?: boolean;
          isLabel?: boolean;
        }),
        '--feature-cell-2': (({ isLabel }) =>
          isLabel
            ? themeCssVariables.font.color.secondary
            : themeCssVariables.font.color.primary)({
          hasTopBorder,
          isLabel,
          ...props,
        } as {
          hasTopBorder?: boolean;
          isLabel?: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCategoryCellProps = ComponentProps<'div'> & {
  hasTopBorder?: boolean;
};
const StyledCategoryCell = ({
  className,
  style,
  hasTopBorder,
  ...props
}: StyledCategoryCellProps) => (
  <div
    className={clsx(styles.categoryCell, className)}
    style={
      {
        ...style,
        '--category-cell-1': (({ hasTopBorder }) =>
          hasTopBorder
            ? `1px solid ${themeCssVariables.border.color.medium}`
            : '0')({ hasTopBorder, ...props } as { hasTopBorder?: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCellTextProps = ComponentProps<'span'>;
const StyledCellText = ({ className, ...props }: StyledCellTextProps) => (
  <span
    className={clsx(styles.cellText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledComparisonCellIconProps = ComponentProps<'div'> & {
  isIncluded: boolean;
};
const StyledComparisonCellIcon = ({
  className,
  style,
  isIncluded,
  ...props
}: StyledComparisonCellIconProps) => (
  <div
    className={clsx(styles.comparisonCellIcon, className)}
    style={
      {
        ...style,
        '--comparison-cell-icon-1': (({ isIncluded }) =>
          isIncluded
            ? themeCssVariables.accent.accent9
            : themeCssVariables.font.color.tertiary)({
          isIncluded,
          ...props,
        } as { isIncluded: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const SettingsBillingPlanComparisonCellContent = ({
  cell,
}: {
  cell: SettingsBillingPlanComparisonCell;
}) => {
  const { i18n, t } = useLingui();
  const theme = useTheme();

  if (cell.kind === 'included') {
    return (
      <StyledComparisonCellIcon aria-label={t`Included`} role="img" isIncluded>
        <IconCheck size={theme.icon.size.sm} />
      </StyledComparisonCellIcon>
    );
  }

  if (cell.kind === 'excluded') {
    return (
      <StyledComparisonCellIcon
        aria-label={t`Not included`}
        role="img"
        isIncluded={false}
      >
        <IconX size={theme.icon.size.sm} />
      </StyledComparisonCellIcon>
    );
  }

  return <StyledCellText>{i18n._(cell.text)}</StyledCellText>;
};

export const SettingsBillingPlanComparisonTableRow = ({
  hasTopBorder = false,
  row,
}: {
  hasTopBorder?: boolean;
  row: SettingsBillingPlanComparisonRow;
}) => {
  const { i18n } = useLingui();

  if (row.type === 'category') {
    return (
      <StyledCategoryCell hasTopBorder={hasTopBorder}>
        <StyledCellText>{i18n._(row.title)}</StyledCellText>
      </StyledCategoryCell>
    );
  }

  return (
    <>
      <StyledFeatureCell hasTopBorder={hasTopBorder} isLabel>
        <StyledCellText>{i18n._(row.featureLabel)}</StyledCellText>
      </StyledFeatureCell>
      {SETTINGS_BILLING_COMPARED_PLAN_KEYS.map((planKey) => (
        <StyledFeatureCell hasTopBorder={hasTopBorder} key={planKey}>
          <SettingsBillingPlanComparisonCellContent cell={row.plans[planKey]} />
        </StyledFeatureCell>
      ))}
    </>
  );
};
