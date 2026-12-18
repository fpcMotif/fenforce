import { NavigationButton } from '@/ui/input/components/NavigationButton';

import { WidgetSkeletonLoader } from '@/page-layout/widgets/components/WidgetSkeletonLoader';
import { WORKER_QUEUE_METRICS_SELECT_OPTIONS } from '@/settings/admin-panel/health-status/constants/WorkerQueueMetricsSelectOptions';
import { Select } from '@/ui/input/components/Select';
import { t } from '@lingui/core/macro';
import { lazy, Suspense, useState } from 'react';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { IconList } from 'twenty-ui/icon';
import {
  type AdminPanelWorkerQueueHealth,
  QueueMetricsTimeRange,
} from '~/generated-admin/graphql';

import styles from './SettingsAdminWorkerQueueMetricsSection.module.css';

const SettingsAdminWorkerMetricsGraph = lazy(() =>
  import('./SettingsAdminWorkerMetricsGraph').then((module) => ({
    default: module.SettingsAdminWorkerMetricsGraph,
  })),
);

type SettingsAdminWorkerQueueMetricsSectionProps = {
  queue: AdminPanelWorkerQueueHealth;
};

export const SettingsAdminWorkerQueueMetricsSection = ({
  queue,
}: SettingsAdminWorkerQueueMetricsSectionProps) => {
  const [timeRange, setTimeRange] = useState(QueueMetricsTimeRange.OneHour);

  return (
    <div className={styles.container}>
      <Section.Root>
        <div className={styles.controlsContainer}>
          <Section.Header
            title={queue.queueName}
            description={t`Queue performance`}
          />
          <div className={styles.rightControls}>
            <NavigationButton
              startIcon={<IconList />}
              size="sm"
              to={getSettingsPath(SettingsPath.AdminPanelQueueDetail, {
                queueName: queue.queueName,
              })}
              variant="outline"
            >{t`View Jobs`}</NavigationButton>
            <Select
              dropdownId={`timerange-${queue.queueName}`}
              value={timeRange}
              options={WORKER_QUEUE_METRICS_SELECT_OPTIONS.map((option) => ({
                ...option,
                label: t(option.label),
              }))}
              onChange={setTimeRange}
              needIconCheck
              selectSizeVariant="small"
            />
          </div>
        </div>
      </Section.Root>
      <Suspense fallback={<WidgetSkeletonLoader />}>
        <SettingsAdminWorkerMetricsGraph
          queueName={queue.queueName}
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
        />
      </Suspense>
    </div>
  );
};
