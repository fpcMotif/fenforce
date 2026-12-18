import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { SettingsPath } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { SearchInput } from 'twenty-ui/components';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import { SettingsBillingLimitSpenderCell } from '@/settings/billing/components/SettingsBillingLimitSpenderCell';
import { SettingsBillingLimitsFilterDropdown } from '@/settings/billing/components/SettingsBillingLimitsFilterDropdown';
import { SettingsBillingLimitAmount } from '@/settings/billing/components/internal/SettingsBillingLimitAmount';
import { useUsageLimitRows } from '@/settings/billing/hooks/useUsageLimitRows';
import { type UsageLimitRow } from '@/settings/billing/types/UsageLimitRow';
import { type UsageQuotaWithConsumption } from '@/settings/billing/types/UsageQuotaWithConsumption';
import { filterUsageLimitRows } from '@/settings/billing/utils/filterUsageLimitRows';
import { getUsageLimitRingColor } from '@/settings/billing/utils/getUsageLimitRingColor';
import { SettingsEmptyPlaceholder } from '@/settings/components/SettingsEmptyPlaceholder';
import { SettingsNameCellSecondaryLabel } from '@/settings/components/SettingsNameCellSecondaryLabel';
import { SettingsTableListSection } from '@/settings/components/SettingsTableListSection';
import { ProgressRingWithLabel } from '@/ui/feedback/progress-ring/components/ProgressRingWithLabel';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { type UsageResourceType } from '~/generated-metadata/graphql';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';

import styles from './SettingsBillingLimitsTable.module.css';

const GRID_AUTO_COLUMNS = '1.2fr 1fr 120px 96px';

const NameCell = ({ item }: { item: UsageLimitRow }) => {
  const { t } = useLingui();
  const theme = useTheme();

  const deactivatedAnchorId = `usage-limit-deactivated-${item.id}`;

  return (
    <div className={styles.cell}>
      <div className={styles.nameIcon}>
        <item.NameIcon
          size={theme.icon.size.md}
          stroke={theme.icon.stroke.sm}
        />
      </div>
      <div className={styles.nameContainer}>
        <span className={styles.name}>{item.name}</span>
        {!item.isEnforced && (
          <Tooltip
            content={t`Limits on members, API keys and apps require the Organization plan.`}
            side="top"
            delay={TooltipDelay.shortDelay}
            positionMethod="fixed"
          >
            <SettingsNameCellSecondaryLabel id={deactivatedAnchorId}>
              {t`Deactivated`}
            </SettingsNameCellSecondaryLabel>
          </Tooltip>
        )}
      </div>
    </div>
  );
};

const UsedCell = ({ item }: { item: UsageLimitRow }) => {
  const { t } = useLingui();

  const anchorId = `usage-limit-ring-${item.id}`;

  return (
    <Tooltip
      side="top"
      delay={TooltipDelay.shortDelay}
      positionMethod="fixed"
      content={
        <div className={styles.tooltipRows}>
          {isDefined(item.consumedText) && (
            <div className={styles.tooltipRow}>
              {t`Used`}
              <SettingsBillingLimitAmount
                text={item.consumedText}
                isCreditsMeter={item.isCreditsMeter}
              />
            </div>
          )}
          <div className={styles.tooltipRow}>
            {t`Limit`}
            <SettingsBillingLimitAmount
              text={item.limitText}
              isCreditsMeter={item.isCreditsMeter}
            />
          </div>
        </div>
      }
    >
      <div className={styles.used} id={anchorId}>
        {isDefined(item.consumedPercentage) ? (
          <ProgressRingWithLabel
            value={item.consumedPercentage}
            barColor={getUsageLimitRingColor({
              consumedPercentage: item.consumedPercentage,
              isExhausted: item.isExhausted,
            })}
          />
        ) : (
          <span className={styles.emptyValue}>—</span>
        )}
      </div>
    </Tooltip>
  );
};

type SettingsBillingLimitsTableProps = {
  quotas: UsageQuotaWithConsumption[];
};

export const SettingsBillingLimitsTable = ({
  quotas,
}: SettingsBillingLimitsTableProps) => {
  const { t } = useLingui();
  const navigate = useNavigateSettings();

  const [searchText, setSearchText] = useState('');
  const [resourceType, setResourceType] = useState<UsageResourceType | null>(
    null,
  );
  const [spenderType, setSpenderType] = useState<string | null>(null);

  const rows = useUsageLimitRows(quotas);

  const resourceTypes = [
    ...new Set(
      rows
        .map((row) => row.resourceType)
        .filter((candidate): candidate is UsageResourceType =>
          isDefined(candidate),
        ),
    ),
  ];

  const spenderTypes = [...new Set(rows.map((row) => row.spenderType))];

  const filteredRows = filterUsageLimitRows({
    rows,
    searchText,
    resourceType,
    spenderType,
  });

  return (
    <>
      <SettingsTableListSection<UsageLimitRow>
        title={t`Limits`}
        description={t`Caps on what your workspace can spend and who they apply to`}
        toolbar={
          <div className={styles.toolbar}>
            <SearchInput
              placeholder={t`Search a limit`}
              value={searchText}
              onChange={setSearchText}
              filterButtonAriaLabel={t`Filter limits`}
              filterDropdown={(filterButton) => (
                <SettingsBillingLimitsFilterDropdown
                  filterButton={filterButton}
                  resourceTypes={resourceTypes}
                  spenderTypes={spenderTypes}
                  selectedResourceType={resourceType}
                  selectedSpenderType={spenderType}
                  onSelectResourceType={setResourceType}
                  onSelectSpenderType={setSpenderType}
                />
              )}
            />
          </div>
        }
        items={filteredRows}
        columns={[
          { label: t`Usage`, Cell: NameCell },
          {
            label: t`Applies to`,
            Cell: ({ item }) => <SettingsBillingLimitSpenderCell row={item} />,
          },
          {
            label: t`Period`,
            align: 'right',
            Cell: ({ item }) => <>{item.periodName}</>,
          },
          { label: t`Used`, align: 'right', Cell: UsedCell },
        ]}
        gridAutoColumns={GRID_AUTO_COLUMNS}
        showRowChevron
        onRowClick={(row) =>
          navigate(SettingsPath.BillingLimitEdit, { usageLimitId: row.id })
        }
      />
      {filteredRows.length === 0 && (
        <SettingsEmptyPlaceholder>
          {t`No limit matches your search.`}
        </SettingsEmptyPlaceholder>
      )}
    </>
  );
};
