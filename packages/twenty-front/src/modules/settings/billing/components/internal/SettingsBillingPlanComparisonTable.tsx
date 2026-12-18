import { isDefined } from 'twenty-shared/utils';
import { AnimatedFormattedNumber } from '@/settings/billing/components/internal/AnimatedFormattedNumber';
import { SettingsBillingPlanComparisonTableRow } from '@/settings/billing/components/internal/SettingsBillingPlanComparisonTableRow';
import { SETTINGS_BILLING_COMPARED_PLAN_KEYS } from '@/settings/billing/constants/SettingsBillingComparedPlanKeys';
import { SETTINGS_BILLING_PLAN_COMPARISON_ROWS } from '@/settings/billing/constants/SettingsBillingPlanComparisonRows';
import { type SettingsBillingPlanAction } from '@/settings/billing/types/SettingsBillingPlanAction';
import {
  type SettingsBillingPlanInterval,
  type SettingsBillingPlanPrices,
} from '@/settings/billing/types/SettingsBillingPlanComparison';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { useLingui } from '@lingui/react/macro';
import clsx from 'clsx';
import {
  Button,
  SegmentedControl,
  type SegmentedControlOption,
} from 'twenty-ui/primitives/input';
import {
  BillingPlanKey,
  SubscriptionInterval,
} from '~/generated-metadata/graphql';

import styles from './SettingsBillingPlanComparisonTable.module.css';

type SettingsBillingPlanComparisonTableProps = {
  billingInterval: SettingsBillingPlanInterval;
  onBillingIntervalChange: (
    billingInterval: SettingsBillingPlanInterval,
  ) => void;
  planActions: Record<BillingPlanKey, SettingsBillingPlanAction>;
  planPrices: SettingsBillingPlanPrices;
};

export const SettingsBillingPlanComparisonTable = ({
  billingInterval,
  onBillingIntervalChange,
  planActions,
  planPrices,
}: SettingsBillingPlanComparisonTableProps) => {
  const { t } = useLingui();
  const { formatNumber } = useNumberFormat();

  const formatAnimatedPrice = (value: number) =>
    formatNumber(Math.max(0, value));

  const billingIntervalOptions = [
    {
      label: t`Annual`,
      value: SubscriptionInterval.Year,
    },
    {
      label: t`Monthly`,
      value: SubscriptionInterval.Month,
    },
  ] satisfies SegmentedControlOption<SettingsBillingPlanInterval>[];

  return (
    <div className={styles.contentContainer}>
      <div className={styles.comparisonTable}>
        <div className={styles.stickyHeaderContainer}>
          <div className={styles.comparisonHeaderGrid}>
            <div className={styles.headerCell}>
              <div className={styles.headerText}>
                <div className={clsx(styles.planTitle, styles.comparisonTitle)}>
                  {t`Compare plans`}
                </div>
                <div className={styles.planSubtitle}>
                  {billingInterval === SubscriptionInterval.Year
                    ? t`Save 25% when billed annually`
                    : t`Billed monthly`}
                </div>
              </div>
              <SegmentedControl
                aria-label={t`Billing period`}
                itemWidth="content"
                onValueChange={onBillingIntervalChange}
                options={billingIntervalOptions}
                value={billingInterval}
              />
            </div>

            {SETTINGS_BILLING_COMPARED_PLAN_KEYS.map((planKey) => {
              const action = planActions[planKey];
              const price = planPrices[planKey][billingInterval];

              return (
                <div className={styles.headerCell} key={planKey}>
                  <div className={styles.headerText}>
                    <div className={styles.planTitle}>
                      {planKey === BillingPlanKey.PRO
                        ? t`Pro plan`
                        : t`Organization`}
                    </div>
                    <div className={styles.priceLine}>
                      <span className={styles.price}>
                        $
                        <AnimatedFormattedNumber
                          value={price}
                          formatValue={formatAnimatedPrice}
                        />
                      </span>
                      <span className={styles.priceSuffix}>
                        {t`/user per month`}
                      </span>
                    </div>
                  </div>
                  <div className={styles.actionSlot}>
                    <Button
                      startIcon={
                        isDefined(action.Icon) ? <action.Icon /> : undefined
                      }
                      size="sm"
                      disabled={action.disabled}
                      loading={action.isLoading}
                      onClick={action.onClick}
                      variant={action.variant}
                      color={action.color}
                    >
                      {action.title}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.comparisonBodyGrid}>
          {SETTINGS_BILLING_PLAN_COMPARISON_ROWS.map((row, rowIndex) => (
            <SettingsBillingPlanComparisonTableRow
              key={`row-${rowIndex}`}
              hasTopBorder={rowIndex > 0}
              row={row}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
