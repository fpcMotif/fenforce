import { isDefined } from 'twenty-shared/utils';

import { type McpSetupCard } from '@/settings/mcp-and-apis/types/McpSetup';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { IconExternalLink } from 'twenty-ui/icon';
import { Pill } from 'twenty-ui/primitives/data-display';
import { Card, Tooltip } from 'twenty-ui/primitives/surfaces';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsMcpSetupCard.module.css';

type SettingsMcpSetupCardActionProps = {
  card: McpSetupCard;
};

const SettingsMcpSetupCardAction = ({
  card,
}: SettingsMcpSetupCardActionProps) => {
  const theme = useTheme();

  if (card.isDisabled === true) {
    return (
      <Tooltip
        content={card.disabledTooltip}
        delay={TooltipDelay.shortDelay}
        side="bottom"
        positionMethod="fixed"
        disabled={
          !(isDefined(card.disabledTooltip) && isDefined(card.tooltipId))
        }
      >
        <span
          className={styles.installAction}
          aria-disabled="true"
          data-tooltip-id={card.tooltipId}
        >
          <IconExternalLink size={theme.icon.size.sm} />
          {card.ctaLabel}
        </span>
      </Tooltip>
    );
  }

  if (!isDefined(card.href)) {
    return null;
  }

  return (
    <a
      className={styles.installAction}
      href={card.href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <IconExternalLink size={theme.icon.size.sm} />
      {card.ctaLabel}
    </a>
  );
};

type SettingsMcpSetupCardProps = {
  card: McpSetupCard;
};

export const SettingsMcpSetupCard = ({ card }: SettingsMcpSetupCardProps) => (
  <Card.Root rounded>
    <Card.Content className={styles.cardContent}>
      <div className={styles.logo} aria-hidden>
        {card.logo}
      </div>
      <div className={styles.body}>
        <div className={styles.header}>
          <div className={styles.title}>{card.title}</div>
          <Pill label={card.badge} />
          <div className={styles.actionSlot}>
            <SettingsMcpSetupCardAction card={card} />
          </div>
        </div>
        <div className={styles.description}>{card.description}</div>
      </div>
    </Card.Content>
  </Card.Root>
);
