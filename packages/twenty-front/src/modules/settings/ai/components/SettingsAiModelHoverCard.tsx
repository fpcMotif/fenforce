import { t } from '@lingui/core/macro';
import { Chip } from 'twenty-ui/primitives/data-display';
import {
  IconBolt,
  IconBuildingSkyscraper,
  IconFlag,
  IconTag,
  IconUsers,
  IconWindow,
  type IconComponent,
} from 'twenty-ui/icon';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

import { type AiModelSummary } from '@/settings/ai/types/AiModelSummary';
import { getDataResidencyDisplay } from '@/settings/ai/utils/getDataResidencyDisplay';
import { getModelIcon } from '@/settings/ai/utils/getModelIcon';
import { SettingsTableCard } from '@/settings/components/SettingsTableCard';
import { isDefined } from 'twenty-shared/utils';
import { formatNumber } from '~/utils/format/formatNumber';

import styles from './SettingsAiModelHoverCard.module.css';

const formatCost = (
  inputCost?: number | null,
  outputCost?: number | null,
): string => {
  if (!isDefined(inputCost) && !isDefined(outputCost)) {
    return '—';
  }

  const parts: string[] = [];

  if (isDefined(inputCost)) {
    parts.push(`$${inputCost} in`);
  }

  if (isDefined(outputCost)) {
    parts.push(`$${outputCost} out`);
  }

  return parts.join(' / ');
};

type SettingsAiModelHoverCardProps = {
  model: AiModelSummary;
};

type HoverCardItem = {
  Icon: IconComponent;
  label: string;
  value: React.ReactNode;
};

export const SettingsAiModelHoverCard = ({
  model,
}: SettingsAiModelHoverCardProps) => {
  const theme = useTheme();

  const ModelIcon = getModelIcon(model.modelFamily, model.providerName);
  const providerLabel = model.providerLabel ?? model.providerName ?? '—';

  const items: HoverCardItem[] = [
    {
      Icon: IconTag,
      label: t`Name`,
      value: (
        <div className={styles.chipContainer}>
          <Chip
            size="sm"
            color="primary"
            variant="soft"
            startElement={
              <ModelIcon
                size={theme.icon.size.sm}
                stroke={theme.icon.stroke.sm}
              />
            }
            endElement={null}
          >
            {model.label}
          </Chip>
        </div>
      ),
    },
    {
      Icon: IconBuildingSkyscraper,
      label: t`Provider`,
      value: <span className={styles.valueText}>{providerLabel}</span>,
    },
    ...(isDefined(model.inputCostPerMillionTokens) ||
    isDefined(model.outputCostPerMillionTokens)
      ? [
          {
            Icon: IconUsers,
            label: t`Cost per 1M tokens`,
            value: (
              <span className={styles.valueText}>
                {formatCost(
                  model.inputCostPerMillionTokens,
                  model.outputCostPerMillionTokens,
                )}
              </span>
            ),
          },
        ]
      : []),
    ...(isDefined(model.contextWindowTokens)
      ? [
          {
            Icon: IconWindow,
            label: t`Context`,
            value: (
              <span className={styles.valueText}>
                {`${formatNumber(model.contextWindowTokens, {
                  abbreviate: true,
                  decimals: 1,
                })} tokens`}
              </span>
            ),
          },
        ]
      : []),
    ...(isDefined(model.maxOutputTokens)
      ? [
          {
            Icon: IconBolt,
            label: t`Max output`,
            value: (
              <span className={styles.valueText}>
                {`${formatNumber(model.maxOutputTokens, {
                  abbreviate: true,
                  decimals: 1,
                })} tokens`}
              </span>
            ),
          },
        ]
      : []),
    ...(isDefined(model.dataResidency)
      ? [
          {
            Icon: IconFlag,
            label: t`Data residency`,
            value: (
              <span className={styles.valueText}>
                {getDataResidencyDisplay(model.dataResidency)}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className={styles.hoverCardWrapper}>
      <SettingsTableCard
        rounded
        items={items}
        gridAutoColumns={`${themeCssVariables.spacing[30]} 1fr`}
      />
    </div>
  );
};
