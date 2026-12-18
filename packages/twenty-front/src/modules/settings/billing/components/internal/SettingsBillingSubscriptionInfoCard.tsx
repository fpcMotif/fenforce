import {
  BillingFieldRow,
  ScheduledBillingChangeField,
  type ScheduledBillingChangeFieldProps,
} from '@/settings/billing/components/internal/SettingsBillingCardField';
import {
  StyledSettingsBillingCard,
  StyledSettingsBillingCardHeader,
} from '@/settings/billing/components/internal/SettingsBillingCard';
import { SettingsTextLink } from '@/settings/components/SettingsTextLink';
import { WorkspaceMemberAvatarStack } from '@/workspace-member/components/WorkspaceMemberAvatarStack';
import { useLingui } from '@lingui/react/macro';
import { type ComponentProps, type ReactNode, type CSSProperties } from 'react';
import { isDefined } from 'twenty-shared/utils';
import {
  IconCalendarDue,
  IconClockPlay,
  IconCoins,
  IconSum,
  IconUserCircle,
  IconUsers,
} from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './SettingsBillingSubscriptionInfoCard.module.css';

type BillingStatusTone = 'blue' | 'gray' | 'orange' | 'red' | 'sky';

const STATUS_PILL_COLORS: Record<
  BillingStatusTone,
  { background: string; color: string }
> = {
  blue: {
    background: themeCssVariables.color.blue4,
    color: themeCssVariables.accent.accent11,
  },
  gray: {
    background: themeCssVariables.color.gray4,
    color: themeCssVariables.color.gray11,
  },
  orange: {
    background: themeCssVariables.color.orange4,
    color: themeCssVariables.color.orange11,
  },
  red: {
    background: themeCssVariables.color.red4,
    color: themeCssVariables.color.red11,
  },
  sky: {
    background: themeCssVariables.color.sky4,
    color: themeCssVariables.color.sky11,
  },
};
type StyledSettingsBillingCardGridBodyProps = ComponentProps<'div'>;
const StyledSettingsBillingCardGridBody = ({
  className,
  ...props
}: StyledSettingsBillingCardGridBodyProps) => (
  <div
    className={clsx(styles.settingsBillingCardGridBody, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPlanHeaderProps = ComponentProps<'div'>;
const StyledPlanHeader = ({ className, ...props }: StyledPlanHeaderProps) => (
  <div
    className={clsx(styles.planHeader, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPlanLabelProps = ComponentProps<'span'>;
const StyledPlanLabel = ({ className, ...props }: StyledPlanLabelProps) => (
  <span
    className={clsx(styles.planLabel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledStatusPillProps = ComponentProps<'span'> & {
  tone: BillingStatusTone;
};
const StyledStatusPill = ({
  className,
  style,
  tone,
  ...props
}: StyledStatusPillProps) => (
  <span
    className={clsx(styles.statusPill, className)}
    style={
      {
        ...style,
        '--status-pill-1': (({ tone }) => STATUS_PILL_COLORS[tone].background)({
          tone,
          ...props,
        } as { tone: BillingStatusTone }),
        '--status-pill-2': (({ tone }) => STATUS_PILL_COLORS[tone].color)({
          tone,
          ...props,
        } as { tone: BillingStatusTone }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledStatusDotProps = ComponentProps<'span'> & {
  tone: BillingStatusTone;
};
const StyledStatusDot = ({
  className,
  style,
  tone: _tone,
  ...props
}: StyledStatusDotProps) => (
  <span
    className={clsx(styles.statusDot, className)}
    style={
      {
        ...style,
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledHeaderActionsProps = ComponentProps<'div'>;
const StyledHeaderActions = ({
  className,
  ...props
}: StyledHeaderActionsProps) => (
  <div
    className={clsx(styles.headerActions, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledBillingFieldListProps = ComponentProps<'div'>;
const StyledBillingFieldList = ({
  className,
  ...props
}: StyledBillingFieldListProps) => (
  <div
    className={clsx(styles.billingFieldList, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledBillingFieldListWithDividerProps = ComponentProps<'div'>;
const StyledBillingFieldListWithDivider = ({
  className,
  ...props
}: StyledBillingFieldListWithDividerProps) => (
  <div
    className={clsx(
      styles.billingFieldList,
      styles.billingFieldListWithDivider,
      className,
    )}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledBillingIntervalValueProps = ComponentProps<'div'>;
const StyledBillingIntervalValue = ({
  className,
  ...props
}: StyledBillingIntervalValueProps) => (
  <div
    className={clsx(styles.billingIntervalValue, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledBillingIntervalSeparatorProps = ComponentProps<'span'>;
const StyledBillingIntervalSeparator = ({
  className,
  ...props
}: StyledBillingIntervalSeparatorProps) => (
  <span
    className={clsx(styles.billingIntervalSeparator, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSecondaryTextProps = ComponentProps<'span'>;
const StyledSecondaryText = ({
  className,
  ...props
}: StyledSecondaryTextProps) => (
  <span
    className={clsx(styles.secondaryText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledScheduledChangeHeaderProps = ComponentProps<'div'>;
const StyledScheduledChangeHeader = ({
  className,
  ...props
}: StyledScheduledChangeHeaderProps) => (
  <div
    className={clsx(styles.scheduledChangeHeader, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledScheduledChangeTitleProps = ComponentProps<'span'>;
const StyledScheduledChangeTitle = ({
  className,
  ...props
}: StyledScheduledChangeTitleProps) => (
  <span
    className={clsx(styles.scheduledChangeTitle, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledScheduledChangeDateProps = ComponentProps<'span'>;
const StyledScheduledChangeDate = ({
  className,
  ...props
}: StyledScheduledChangeDateProps) => (
  <span
    className={clsx(styles.scheduledChangeDate, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledScheduledChangeGridProps = ComponentProps<'div'> & {
  columns: number;
};
const StyledScheduledChangeGrid = ({
  className,
  style,
  columns,
  ...props
}: StyledScheduledChangeGridProps) => (
  <div
    className={clsx(styles.scheduledChangeGrid, className)}
    style={
      {
        ...style,
        '--scheduled-change-grid-1': (({ columns }) =>
          `repeat(${columns}, minmax(0, 1fr))`)({ columns, ...props } as {
          columns: number;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type SettingsBillingSubscriptionInfoCardProps = {
  canDisplaySwitchToMonthlyAction: boolean;
  canDisplaySwitchToYearlyAction: boolean;
  creditsSubtotalDetails?: string;
  creditsSubtotalValue: string;
  currentIntervalLabel: string;
  displayedSubscriptionDate?: string;
  headerActions: ReactNode;
  isSubscriptionActionDisabled: boolean;
  onSwitchToMonthly: () => void;
  onSwitchToYearly: () => void;
  planLabel: string;
  scheduledChangeItems: ScheduledBillingChangeFieldProps[];
  scheduledChangeStartDate?: string;
  seatsSubtotalDetails?: string;
  seatsSubtotalValue: string;
  statusDescriptor: {
    label: string;
    tone: BillingStatusTone;
  };
  subscriptionDateLabel: string;
  totalIntervalSubtitle?: string;
  totalValue: string;
  totalWorkspaceMembersCount?: number | null;
  workspaceMemberDefaultName: string;
  workspaceMembers: ComponentProps<
    typeof WorkspaceMemberAvatarStack
  >['workspaceMembers'];
};

export const SettingsBillingSubscriptionInfoCard = ({
  canDisplaySwitchToMonthlyAction,
  canDisplaySwitchToYearlyAction,
  creditsSubtotalDetails,
  creditsSubtotalValue,
  currentIntervalLabel,
  displayedSubscriptionDate,
  headerActions,
  isSubscriptionActionDisabled,
  onSwitchToMonthly,
  onSwitchToYearly,
  planLabel,
  scheduledChangeItems,
  scheduledChangeStartDate,
  seatsSubtotalDetails,
  seatsSubtotalValue,
  statusDescriptor,
  subscriptionDateLabel,
  totalIntervalSubtitle,
  totalValue,
  totalWorkspaceMembersCount,
  workspaceMemberDefaultName,
  workspaceMembers,
}: SettingsBillingSubscriptionInfoCardProps) => {
  const { t } = useLingui();
  const hasScheduledChange = scheduledChangeItems.length > 0;

  return (
    <StyledSettingsBillingCard>
      <StyledSettingsBillingCardHeader>
        <StyledPlanHeader>
          <StyledPlanLabel>{planLabel}</StyledPlanLabel>
          <StyledStatusPill tone={statusDescriptor.tone}>
            <StyledStatusDot tone={statusDescriptor.tone} />
            {statusDescriptor.label}
          </StyledStatusPill>
        </StyledPlanHeader>
        <StyledHeaderActions>{headerActions}</StyledHeaderActions>
      </StyledSettingsBillingCardHeader>
      <StyledSettingsBillingCardGridBody>
        <StyledBillingFieldList>
          <BillingFieldRow label={t`Seats`} Icon={IconUserCircle}>
            <WorkspaceMemberAvatarStack
              workspaceMembers={workspaceMembers}
              totalWorkspaceMembersCount={totalWorkspaceMembersCount}
              defaultAvatarName={workspaceMemberDefaultName}
            />
          </BillingFieldRow>
          <BillingFieldRow label={t`Billing interval`} Icon={IconClockPlay}>
            <StyledBillingIntervalValue>
              {currentIntervalLabel}
              {canDisplaySwitchToYearlyAction && (
                <>
                  <StyledBillingIntervalSeparator>
                    ·
                  </StyledBillingIntervalSeparator>
                  <SettingsTextLink
                    variant="secondary"
                    title={t`Switch to annual`}
                    onClick={onSwitchToYearly}
                    disabled={isSubscriptionActionDisabled}
                  >
                    {t`Switch to annual`}
                  </SettingsTextLink>
                </>
              )}
              {canDisplaySwitchToMonthlyAction && (
                <>
                  <StyledBillingIntervalSeparator>
                    ·
                  </StyledBillingIntervalSeparator>
                  <SettingsTextLink
                    variant="secondary"
                    title={t`Downgrade to monthly`}
                    onClick={onSwitchToMonthly}
                    disabled={isSubscriptionActionDisabled}
                  >
                    {t`Downgrade to monthly`} →
                  </SettingsTextLink>
                </>
              )}
            </StyledBillingIntervalValue>
          </BillingFieldRow>
          {isDefined(displayedSubscriptionDate) && (
            <BillingFieldRow
              label={subscriptionDateLabel}
              Icon={IconCalendarDue}
            >
              {displayedSubscriptionDate}
            </BillingFieldRow>
          )}
        </StyledBillingFieldList>
        <StyledBillingFieldListWithDivider>
          <BillingFieldRow label={t`Seats`} Icon={IconUsers}>
            {seatsSubtotalValue}
            {seatsSubtotalDetails && (
              <StyledSecondaryText>{seatsSubtotalDetails}</StyledSecondaryText>
            )}
          </BillingFieldRow>
          <BillingFieldRow label={t`Credits`} Icon={IconCoins}>
            {creditsSubtotalValue}
            {creditsSubtotalDetails && (
              <StyledSecondaryText>
                {creditsSubtotalDetails}
              </StyledSecondaryText>
            )}
          </BillingFieldRow>
          <BillingFieldRow label={t`Total`} Icon={IconSum}>
            {totalValue}
            {isDefined(totalIntervalSubtitle) && (
              <StyledSecondaryText>{totalIntervalSubtitle}</StyledSecondaryText>
            )}
          </BillingFieldRow>
        </StyledBillingFieldListWithDivider>
      </StyledSettingsBillingCardGridBody>
      {hasScheduledChange && (
        <>
          <StyledScheduledChangeHeader>
            <StyledScheduledChangeTitle>
              {t`Scheduled change`}
            </StyledScheduledChangeTitle>
            {isDefined(scheduledChangeStartDate) && (
              <StyledScheduledChangeDate>
                · {t`Starting ${scheduledChangeStartDate}`}
              </StyledScheduledChangeDate>
            )}
          </StyledScheduledChangeHeader>
          <StyledScheduledChangeGrid columns={scheduledChangeItems.length}>
            {scheduledChangeItems.map((scheduledChangeItem) => (
              <ScheduledBillingChangeField
                Icon={scheduledChangeItem.Icon}
                key={scheduledChangeItem.label}
                label={scheduledChangeItem.label}
                value={scheduledChangeItem.value}
              />
            ))}
          </StyledScheduledChangeGrid>
        </>
      )}
    </StyledSettingsBillingCard>
  );
};
