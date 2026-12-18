import { t } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { IconLock } from 'twenty-ui/icon';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

import { billingState } from '@/client-config/states/billingState';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

import styles from './OrganizationAdornment.module.css';

const OrganizationAdornmentContent = () => (
  <>
    <IconLock size={12} />
    {t`Organization`}
  </>
);

type OrganizationAdornmentProps = {
  tooltipContent?: string;
};

export const OrganizationAdornment = ({
  tooltipContent,
}: OrganizationAdornmentProps) => {
  const billing = useAtomStateValue(billingState);
  const isBillingEnabled = billing?.isBillingEnabled ?? false;
  const adornment = isBillingEnabled ? (
    <Link
      className={clsx(styles.pill, styles.pillLink)}
      to={getSettingsPath(SettingsPath.BillingPlans)}
    >
      <OrganizationAdornmentContent />
    </Link>
  ) : (
    <span className={styles.pill}>
      <OrganizationAdornmentContent />
    </span>
  );

  if (!isNonEmptyString(tooltipContent)) {
    return adornment;
  }

  return (
    <Tooltip
      content={tooltipContent}
      delay={TooltipDelay.shortDelay}
      side="top"
      maxWidth="260px"
    >
      {adornment}
    </Tooltip>
  );
};
