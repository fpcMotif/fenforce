import { NavigationButton } from '@/ui/input/components/NavigationButton';

import { type CurrentWorkspace } from '@/auth/states/currentWorkspaceState';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { ResourceCreditPriceSelector } from '@/settings/billing/components/internal/ResourceCreditPriceSelector';
import {
  StyledSettingsBillingCard,
  StyledSettingsBillingCardHeader,
} from '@/settings/billing/components/internal/SettingsBillingCard';
import { BILLING_MODAL_IDS } from '@/settings/billing/constants/BillingModalIds';
import { useBillingWording } from '@/settings/billing/hooks/useBillingWording';
import { useCurrentBillingFlags } from '@/settings/billing/hooks/useCurrentBillingFlags';
import { useCurrentResourceCredit } from '@/settings/billing/hooks/useCurrentResourceCredit';
import { useGetResourceCreditUsage } from '@/settings/billing/hooks/useGetResourceCreditUsage';
import { useSplitPhaseItemsInPrices } from '@/settings/billing/hooks/useSplitPhaseItemsInPrices';
import { usePermissionFlagMap } from '@/settings/roles/hooks/usePermissionFlagMap';
import { getDocumentationUrl } from '@/support/utils/getDocumentationUrl';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { isSubscriptionPaymentOverdue } from '@/settings/billing/utils/isSubscriptionPaymentOverdue';
import { useSubscriptionStatus } from '@/workspace/hooks/useSubscriptionStatus';
import { t } from '@lingui/core/macro';
import { DOCUMENTATION_PATHS } from 'twenty-shared/constants';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import {
  IconChartBar,
  IconCoins,
  IconExternalLink,
  IconInfoCircle,
} from 'twenty-ui/icon';
import { ProgressBar } from 'twenty-ui/primitives/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import {
  PermissionFlagType,
  SubscriptionStatus,
} from '~/generated-metadata/graphql';
import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsBillingCreditsSection.module.css';

const MIN_VISIBLE_EMPTY_CREDIT_PROGRESS_PERCENTAGE = 4;
type StyledSettingsBillingCardBodyProps = ComponentProps<'div'>;
const StyledSettingsBillingCardBody = ({
  className,
  ...props
}: StyledSettingsBillingCardBodyProps) => (
  <div
    className={clsx(styles.settingsBillingCardBody, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsHeadingProps = ComponentProps<'div'>;
const StyledCreditsHeading = ({
  className,
  ...props
}: StyledCreditsHeadingProps) => (
  <div
    className={clsx(styles.creditsHeading, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsHeadingLeftProps = ComponentProps<'div'>;
const StyledCreditsHeadingLeft = ({
  className,
  ...props
}: StyledCreditsHeadingLeftProps) => (
  <div
    className={clsx(styles.creditsHeadingLeft, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsAmountProps = ComponentProps<'span'>;
const StyledCreditsAmount = ({
  className,
  ...props
}: StyledCreditsAmountProps) => (
  <span
    className={clsx(styles.creditsAmount, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsIntervalProps = ComponentProps<'span'>;
const StyledCreditsInterval = ({
  className,
  ...props
}: StyledCreditsIntervalProps) => (
  <span
    className={clsx(styles.creditsInterval, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsFooterProps = ComponentProps<'div'>;
const StyledCreditsFooter = ({
  className,
  ...props
}: StyledCreditsFooterProps) => (
  <div
    className={clsx(styles.creditsFooter, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditsCardBodyProps = ComponentProps<'div'>;
const StyledCreditsCardBody = ({
  className,
  ...props
}: StyledCreditsCardBodyProps) => (
  <div
    className={clsx(
      styles.settingsBillingCardBody,
      styles.creditsCardBody,
      className,
    )}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledRolloverTextProps = ComponentProps<'div'>;
const StyledRolloverText = ({
  className,
  ...props
}: StyledRolloverTextProps) => (
  <div
    className={clsx(styles.rolloverText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledUsageMetricsProps = ComponentProps<'div'>;
const StyledUsageMetrics = ({
  className,
  ...props
}: StyledUsageMetricsProps) => (
  <div
    className={clsx(styles.usageMetrics, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMetricValueProps = ComponentProps<'span'>;
const StyledMetricValue = ({ className, ...props }: StyledMetricValueProps) => (
  <span
    className={clsx(styles.metricValue, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledCreditUsageFooterActionsProps = ComponentProps<'div'>;
const StyledCreditUsageFooterActions = ({
  className,
  ...props
}: StyledCreditUsageFooterActionsProps) => (
  <div
    className={clsx(styles.creditUsageFooterActions, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsBillingCreditsSection = ({
  currentBillingSubscription,
  onManageBilling,
  isManageBillingDisabled,
  onUpdatePayment,
  isUpdatePaymentDisabled,
}: {
  currentBillingSubscription: NonNullable<
    CurrentWorkspace['currentBillingSubscription']
  >;
  onManageBilling: () => void;
  isManageBillingDisabled: boolean;
  onUpdatePayment: () => void;
  isUpdatePaymentDisabled: boolean;
}) => {
  const theme = useTheme();
  const subscriptionStatus = useSubscriptionStatus();
  const { openDialog } = useDialog();
  const { formatNumber } = useNumberFormat();

  const { isMonthlyPlan } = useCurrentBillingFlags();
  const { splitedPhaseItemsInPrices } = useSplitPhaseItemsInPrices();
  const nextResourceCreditPrice =
    splitedPhaseItemsInPrices.nextResourceCreditPrice;

  const isCancellationScheduled =
    currentBillingSubscription.status !== SubscriptionStatus.Canceled &&
    isDefined(currentBillingSubscription.cancelAt);

  const {
    currentResourceCreditBillingPrice,
    getResourceCreditPricesByInterval,
  } = useCurrentResourceCredit();

  const { getIntervalLabel } = useBillingWording();

  const isTrialing = subscriptionStatus === SubscriptionStatus.Trialing;
  const shouldUpdatePayment = isSubscriptionPaymentOverdue(subscriptionStatus);
  const { [PermissionFlagType.WORKSPACE]: hasPermissionToEndTrialPeriod } =
    usePermissionFlagMap();

  const { getResourceCreditUsage } = useGetResourceCreditUsage();

  const { usedCredits, grantedCredits, totalGrantedCredits, rolloverCredits } =
    getResourceCreditUsage();

  const intervalLabel = getIntervalLabel(isMonthlyPlan);
  const packageCredits = currentResourceCreditBillingPrice?.creditAmount;
  const nextCreditsByPeriod = nextResourceCreditPrice?.creditAmount;
  const displayedGrantedCredits = packageCredits ?? grantedCredits;
  const canCancelCreditPackSwitch =
    !isCancellationScheduled &&
    !shouldUpdatePayment &&
    isDefined(nextResourceCreditPrice) &&
    packageCredits !== nextCreditsByPeriod;

  const remainingCreditsPercentage =
    totalGrantedCredits > 0
      ? ((totalGrantedCredits - usedCredits) / totalGrantedCredits) * 100
      : 0;
  const clampedRemainingCreditsPercentage = Math.min(
    100,
    Math.max(0, remainingCreditsPercentage),
  );
  const isCreditsEmpty = clampedRemainingCreditsPercentage === 0;
  const displayedProgressBarValue = isCreditsEmpty
    ? MIN_VISIBLE_EMPTY_CREDIT_PROGRESS_PERCENTAGE
    : clampedRemainingCreditsPercentage;

  // rolloverCredits sums every active grant, not just the rolled-over ones
  const extraCredits = rolloverCredits;
  const hasExtraCredits = extraCredits > 0;

  const usedCreditsDisplay = formatNumber(usedCredits, { decimals: 2 });
  const grantedCreditsDisplay = formatNumber(displayedGrantedCredits, {
    decimals: 2,
  });
  const totalGrantedCreditsDisplay = formatNumber(totalGrantedCredits, {
    decimals: 2,
  });
  const extraCreditsDisplay = formatNumber(extraCredits, {
    decimals: 2,
  });
  const rolloverCapDisplay = formatNumber(displayedGrantedCredits * 2, {
    decimals: 2,
  });
  const remainingCreditsPercentageDisplay = formatNumber(
    clampedRemainingCreditsPercentage,
    { decimals: 0 },
  );

  const resourceCreditPrices = getResourceCreditPricesByInterval(
    currentBillingSubscription.interval,
  );
  const creditsDocumentationUrl = getDocumentationUrl({
    path: DOCUMENTATION_PATHS.USER_GUIDE_BILLING_CAPABILITIES_CREDITS,
  });

  return (
    <Section.Root>
      <Section.Header
        title={t`Credits`}
        description={t`Credits are used by workflows, AI chats, agents, and approved apps`}
      />
      <StyledSettingsBillingCard>
        <StyledSettingsBillingCardHeader>
          <StyledCreditsHeadingLeft>
            <IconCoins
              size={theme.icon.size.md}
              color={themeCssVariables.color.green9}
            />
            <StyledCreditsHeading>
              <StyledCreditsAmount>
                {t`${grantedCreditsDisplay} credits`}
              </StyledCreditsAmount>
              <StyledCreditsInterval>
                {isTrialing
                  ? t`/${intervalLabel} after trial`
                  : t`/${intervalLabel}`}
              </StyledCreditsInterval>
            </StyledCreditsHeading>
          </StyledCreditsHeadingLeft>
          <ResourceCreditPriceSelector
            resourceCreditPrices={resourceCreditPrices}
            isTrialing={isTrialing}
            shouldRedirectToManageBilling={isCancellationScheduled}
            shouldRedirectToUpdatePayment={shouldUpdatePayment}
            canEndTrialPeriod={hasPermissionToEndTrialPeriod}
            onManageBilling={onManageBilling}
            isManageBillingDisabled={isManageBillingDisabled}
            onUpdatePayment={onUpdatePayment}
            isUpdatePaymentDisabled={isUpdatePaymentDisabled}
            canCancelCreditPackSwitch={canCancelCreditPackSwitch}
            onCancelCreditPackSwitch={() =>
              openDialog(BILLING_MODAL_IDS.cancelSwitchMeteredPrice)
            }
          />
        </StyledSettingsBillingCardHeader>
        <StyledCreditsCardBody>
          <ProgressBar
            value={displayedProgressBarValue}
            backgroundColor={themeCssVariables.background.tertiary}
            barColor={
              isCreditsEmpty
                ? themeCssVariables.color.red9
                : themeCssVariables.color.green9
            }
            withBorderRadius
          />
          <StyledCreditsFooter>
            {isTrialing ? (
              <StyledRolloverText>
                <StyledMetricValue>
                  {totalGrantedCreditsDisplay}
                </StyledMetricValue>
                {t`credits available during the trial period`}
              </StyledRolloverText>
            ) : hasExtraCredits ? (
              <StyledRolloverText>
                <StyledMetricValue>
                  {totalGrantedCreditsDisplay}
                </StyledMetricValue>
                {t`credits available (including ${extraCreditsDisplay} on top of your plan)`}
              </StyledRolloverText>
            ) : (
              <StyledRolloverText>
                <IconInfoCircle size={theme.icon.size.sm} />
                {t`Unused credits roll over, up to 2× your plan's credits (max ${rolloverCapDisplay}).`}
              </StyledRolloverText>
            )}
            <StyledUsageMetrics>
              <span>
                <StyledMetricValue>{usedCreditsDisplay}</StyledMetricValue>{' '}
                {t`credits used`}
              </span>
              <span>·</span>
              <span>
                <StyledMetricValue>
                  {remainingCreditsPercentageDisplay}
                </StyledMetricValue>{' '}
                {t`% left`}
              </span>
            </StyledUsageMetrics>
          </StyledCreditsFooter>
        </StyledCreditsCardBody>
      </StyledSettingsBillingCard>
      <StyledCreditUsageFooterActions>
        <NavigationButton
          to={getSettingsPath(SettingsPath.Usage)}
          startIcon={<IconChartBar />}
          size="sm"
          variant="outline"
        >{t`View usage`}</NavigationButton>
        <Button
          startIcon={<IconExternalLink />}
          size="sm"
          onClick={() =>
            window.open(
              creditsDocumentationUrl,
              '_blank',
              'noopener,noreferrer',
            )
          }
          variant="outline"
        >{t`How credits work`}</Button>
      </StyledCreditUsageFooterActions>
    </Section.Root>
  );
};
