import { SettingsTableCard } from '@/settings/components/SettingsTableCard';
import { useLingui } from '@lingui/react/macro';
import { Section } from 'twenty-ui/components';

import styles from './SettingsAdminHealthAccountSyncCountersTable.module.css';

export const SettingsAdminHealthAccountSyncCountersTable = ({
  details,
  title,
  description,
}: {
  details: Record<string, any> | null;
  title: string;
  description: string;
}) => {
  const { t } = useLingui();

  if (!details) {
    return null;
  }

  const items = [
    {
      label: t`Active Sync`,
      value: details.counters.ACTIVE,
    },
    {
      label: t`Total Jobs`,
      value: details.totalJobs,
    },
    {
      label: t`Failed Jobs`,
      value: details.failedJobs,
    },
    {
      label: t`Failure Rate`,
      value: `${details.failureRate}%`,
    },
  ];

  return (
    <Section.Root>
      <Section.Header title={title} description={description} />
      <div className={styles.settingsTableCardContainer}>
        <SettingsTableCard
          items={items}
          rounded
          gridAutoColumns="1fr 1fr"
          labelAlign="left"
          valueAlign="right"
        />
      </div>
    </Section.Root>
  );
};
