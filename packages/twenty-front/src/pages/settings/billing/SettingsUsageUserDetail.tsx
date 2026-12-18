import { SettingsBillingLabelValueItem } from '@/settings/billing/components/internal/SettingsBillingLabelValueItem';
import { SubscriptionInfoContainer } from '@/settings/billing/components/SubscriptionInfoContainer';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { UsageBreakdownPieSection } from '@/settings/usage/components/UsageBreakdownPieSection';
import { UsageDailyChartSection } from '@/settings/usage/components/UsageDailyChartSection';
import { UsageSectionSkeleton } from '@/settings/usage/components/UsageSectionSkeleton';
import { useUsageAnalyticsData } from '@/settings/usage/hooks/useUsageAnalyticsData';
import { useUsageValueFormatter } from '@/settings/usage/hooks/useUsageValueFormatter';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { t } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';
import { useParams } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsUsageUserDetail.module.css';

export const SettingsUsageUserDetail = () => {
  const { t: tLingui } = useLingui();
  const { userWorkspaceId } = useParams<{ userWorkspaceId: string }>();
  const theme = useTheme();
  const { formatUsageValue } = useUsageValueFormatter();

  const { analytics, isInitialLoading } = useUsageAnalyticsData({
    userWorkspaceId,
    skip: !userWorkspaceId,
  });

  const userName = analytics?.usageByUser?.find(
    (item) => item.key === userWorkspaceId,
  )?.label;

  const totalCredits = analytics
    ? analytics.usageByOperationType.reduce(
        (sum, item) => sum + item.creditsUsed,
        0,
      )
    : 0;

  const displayName = userName ?? userWorkspaceId ?? '';

  const hasAnyData = analytics
    ? (analytics.userDailyUsage?.dailyUsage?.length ?? 0) > 0 ||
      analytics.usageByOperationType.length > 0
    : false;

  const breadcrumbLinks = [
    {
      children: <Trans>Workspace</Trans>,
      href: getSettingsPath(SettingsPath.General),
    },
    {
      children: <Trans>Billing</Trans>,
      href: getSettingsPath(SettingsPath.Billing),
    },
    {
      children: <Trans>Usage</Trans>,
      href: getSettingsPath(SettingsPath.Usage),
    },
    { children: isInitialLoading ? '' : displayName },
  ];

  if (isInitialLoading) {
    return (
      <SettingsPageLayout title={tLingui`User Usage`} links={breadcrumbLinks}>
        <SettingsPageContainer>
          <SkeletonTheme
            baseColor={theme.background.tertiary}
            highlightColor={theme.background.transparent.lighter}
            borderRadius={4}
          >
            <div className={styles.userHeader}>
              <Skeleton width={40} height={40} borderRadius={8} />
              <div className={styles.userInfo}>
                <Skeleton width={160} height={16} />
                <Skeleton width={100} height={13} />
              </div>
            </div>
            <UsageSectionSkeleton />
            <UsageSectionSkeleton />
          </SkeletonTheme>
        </SettingsPageContainer>
      </SettingsPageLayout>
    );
  }

  return (
    <SettingsPageLayout title={tLingui`User Usage`} links={breadcrumbLinks}>
      <SettingsPageContainer>
        <div className={styles.userHeader}>
          <Avatar
            shape="circle"
            size="xl"
            name={displayName}
            colorSeed={userWorkspaceId}
          />
          <div className={styles.userInfo}>
            <span className={styles.userName}>{displayName}</span>
            <span className={styles.userCredits}>
              {t`${formatUsageValue(totalCredits)} used`}
            </span>
          </div>
        </div>

        {!hasAnyData && (
          <Section.Root>
            <SubscriptionInfoContainer>
              <SettingsBillingLabelValueItem
                label={t`No usage data`}
                value={t`No credit consumption recorded for this user.`}
              />
            </SubscriptionInfoContainer>
          </Section.Root>
        )}

        <UsageDailyChartSection
          title={t`Daily Usage`}
          description={t`Per-day credit consumption.`}
          userWorkspaceId={userWorkspaceId}
          skip={!userWorkspaceId}
          chartId="user-daily"
          chartLabel={t`Credits`}
        />
        <UsageBreakdownPieSection
          title={t`Usage by Type`}
          userWorkspaceId={userWorkspaceId}
          skip={!userWorkspaceId}
          breakdownField="operationType"
          sectionId="user-type"
        />
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
