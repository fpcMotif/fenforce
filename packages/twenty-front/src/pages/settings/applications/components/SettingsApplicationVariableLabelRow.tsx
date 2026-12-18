import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { IconInfoCircle } from 'twenty-ui/icon';
import { Pill } from 'twenty-ui/primitives/data-display';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsApplicationVariableLabelRow.module.css';

export const SettingsApplicationVariableLabelRow = ({
  variableKey,
  label,
  isDeprecated,
  description,
  tooltipId,
}: {
  variableKey: string;
  label?: string;
  isDeprecated: boolean;
  description: string;
  tooltipId: string;
}) => {
  const { t } = useLingui();
  const theme = useTheme();

  return (
    <div className={styles.labelRow}>
      <span className={styles.label}>
        {isNonEmptyString(label) ? label : variableKey}
      </span>
      {isDeprecated && <Pill label={t`Deprecated`} />}
      {isNonEmptyString(description) && (
        <Tooltip
          content={description}
          sideOffset={5}
          side="bottom"
          positionMethod="fixed"
          delay={TooltipDelay.shortDelay}
        >
          <IconInfoCircle
            id={tooltipId}
            size={theme.icon.size.sm}
            color={theme.font.color.tertiary}
            style={{ outline: 'none', cursor: 'pointer' }}
          />
        </Tooltip>
      )}
    </div>
  );
};
