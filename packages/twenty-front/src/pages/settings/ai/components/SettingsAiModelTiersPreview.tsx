import { t } from '@lingui/core/macro';
import { isDefined } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { AiModelTierIndicator } from '@/ai/components/AiModelTierIndicator';
import { useAiModelTiers } from '@/ai/hooks/useAiModelTiers';
import { type ResolvedAiModelTier } from '@/ai/types/ResolvedAiModelTier';
import { getAiModelModeDescription } from '@/settings/ai/utils/getAiModelModeDescription';
import { getModelIcon } from '@/settings/ai/utils/getModelIcon';
import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { formatNumber } from '~/utils/format/formatNumber';

import styles from './SettingsAiModelTiersPreview.module.css';

const GRID_TEMPLATE_COLUMNS = '1fr 1fr 1fr 1fr';
const EMPTY_VALUE = '–';

const renderBenchmarkValue = ({
  tier,
  value,
}: {
  tier: ResolvedAiModelTier;
  value: string;
}) =>
  (tier.model?.isBenchmarkInherited ?? false) && value !== EMPTY_VALUE ? (
    <Tooltip
      content={t`Not measured at this effort yet. Showing the base model's reading.`}
      delay={TooltipDelay.shortDelay}
    >
      <span className={styles.inheritedValue}>{value}</span>
    </Tooltip>
  ) : (
    value
  );

const formatSpeed = (tier: ResolvedAiModelTier) =>
  isDefined(tier.model?.outputTokensPerSecond)
    ? t`${formatNumber(tier.model.outputTokensPerSecond, { decimals: 0 })} tokens/s`
    : EMPTY_VALUE;

const formatIntelligence = (tier: ResolvedAiModelTier) =>
  isDefined(tier.model?.intelligenceIndex)
    ? formatNumber(tier.model.intelligenceIndex, { decimals: 0 })
    : EMPTY_VALUE;

const formatCost = (tier: ResolvedAiModelTier) =>
  isDefined(tier.model?.outputCostPerMillionTokens) &&
  tier.model.outputCostPerMillionTokens > 0
    ? t`$${formatNumber(tier.model.outputCostPerMillionTokens, { decimals: 2 })} / 1M`
    : EMPTY_VALUE;

export const SettingsAiModelTiersPreview = () => {
  const tiers = useAiModelTiers();

  return (
    <Section.Root>
      <Section.Header
        title={t`Preview`}
        description={t`The modes people and agents choose between`}
      />
      <Table className={styles.table}>
        <TableRow gridTemplateColumns={GRID_TEMPLATE_COLUMNS}>
          <TableHeader>{t`Mode`}</TableHeader>
          <TableHeader align="right">{t`Speed`}</TableHeader>
          <TableHeader align="right">{t`Intelligence`}</TableHeader>
          <TableHeader align="right">{t`Output cost`}</TableHeader>
        </TableRow>
        {tiers.map((tier) => {
          const ModelIcon = isDefined(tier.model)
            ? getModelIcon(tier.model.modelFamily, tier.model.providerName)
            : undefined;
          return (
            <TableRow
              key={tier.tier}
              gridTemplateColumns={GRID_TEMPLATE_COLUMNS}
            >
              <TableCell color={themeCssVariables.font.color.primary}>
                <Tooltip
                  delay={TooltipDelay.shortDelay}
                  content={
                    <Tooltip.Content
                      startIcon={
                        isDefined(ModelIcon) ? <ModelIcon /> : undefined
                      }
                      description={
                        !isDefined(tier.model)
                          ? t`No model is available for this mode.`
                          : tier.isPinned
                            ? t`Manually selected for this mode.`
                            : t`Automatically selected by Twenty for this mode.`
                      }
                    >
                      {getAiModelModeDescription(tier, {
                        showAutomatic: false,
                      })}
                    </Tooltip.Content>
                  }
                >
                  <span className={styles.mode} tabIndex={0}>
                    <AiModelTierIndicator tier={tier.tier} />
                    {tier.label}
                  </span>
                </Tooltip>
              </TableCell>
              <TableCell align="right">
                {renderBenchmarkValue({ tier, value: formatSpeed(tier) })}
              </TableCell>
              <TableCell align="right">
                {renderBenchmarkValue({
                  tier,
                  value: formatIntelligence(tier),
                })}
              </TableCell>
              <TableCell align="right">{formatCost(tier)}</TableCell>
            </TableRow>
          );
        })}
      </Table>
    </Section.Root>
  );
};
