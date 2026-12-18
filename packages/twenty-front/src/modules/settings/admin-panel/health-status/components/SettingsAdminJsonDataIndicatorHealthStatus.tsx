import { SettingsAdminIndicatorHealthContext } from '@/settings/admin-panel/health-status/contexts/SettingsAdminIndicatorHealthContext';
import { useLingui } from '@lingui/react/macro';
import { useContext } from 'react';
import { JsonTree, Section } from 'twenty-ui/components';
import { AdminPanelHealthServiceStatus } from '~/generated-admin/graphql';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

import styles from './SettingsAdminJsonDataIndicatorHealthStatus.module.css';

export const SettingsAdminJsonDataIndicatorHealthStatus = () => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();

  const { indicatorHealth } = useContext(SettingsAdminIndicatorHealthContext);

  const parsedDetails = indicatorHealth.details
    ? JSON.parse(indicatorHealth.details)
    : null;

  const isDown =
    !indicatorHealth.status ||
    indicatorHealth.status === AdminPanelHealthServiceStatus.OUTAGE;

  const isAnyNode = () => true;

  const serviceLabel = indicatorHealth.label;

  return (
    <Section.Root>
      {isDown && (
        <div className={styles.errorMessage}>
          {indicatorHealth.errorMessage ||
            t`${serviceLabel} service is unreachable`}
        </div>
      )}
      {parsedDetails && (
        <div className={styles.detailsContainer}>
          <JsonTree
            value={parsedDetails}
            shouldExpandNodeInitially={isAnyNode}
            emptyArrayLabel={t`Empty Array`}
            emptyObjectLabel={t`Empty Object`}
            emptyStringLabel={t`[empty string]`}
            arrowButtonCollapsedLabel={t`Expand`}
            arrowButtonExpandedLabel={t`Collapse`}
            onNodeValueClick={copyToClipboard}
          />
        </div>
      )}
    </Section.Root>
  );
};
