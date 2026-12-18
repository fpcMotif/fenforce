import { SettingsAdminWorkerQueueMetricsSection } from '@/settings/admin-panel/health-status/components/SettingsAdminWorkerQueueMetricsSection';
import { t } from '@lingui/core/macro';
import { useContext } from 'react';
import { AdminPanelHealthServiceStatus } from '~/generated-admin/graphql';
import { SettingsAdminIndicatorHealthContext } from '@/settings/admin-panel/health-status/contexts/SettingsAdminIndicatorHealthContext';

import styles from './SettingsAdminWorkerHealthStatus.module.css';

export const SettingsAdminWorkerHealthStatus = () => {
  const { indicatorHealth } = useContext(SettingsAdminIndicatorHealthContext);

  const isWorkerDown =
    !indicatorHealth.status ||
    indicatorHealth.status === AdminPanelHealthServiceStatus.OUTAGE;

  return (
    <>
      {isWorkerDown ? (
        <div className={styles.errorMessage}>
          {t`Queue information is not available because the worker is down`}
        </div>
      ) : (
        (indicatorHealth.queues ?? []).map((queue) => (
          <SettingsAdminWorkerQueueMetricsSection
            key={queue.queueName}
            queue={queue}
          />
        ))
      )}
    </>
  );
};
