import { plural } from '@lingui/core/macro';
import { Tag, type TagColor } from 'twenty-ui/primitives/data-display';
import { JobState } from '~/generated-admin/graphql';

import styles from './SettingsAdminJobStateBadge.module.css';

type SettingsAdminJobStateBadgeProps = {
  state: JobState;
  attemptsMade?: number;
};

const JOB_STATE_COLORS: Record<JobState, TagColor> = {
  [JobState.COMPLETED]: 'green',
  [JobState.FAILED]: 'red',
  [JobState.ACTIVE]: 'blue',
  [JobState.WAITING]: 'gray',
  [JobState.DELAYED]: 'orange',
  [JobState.PRIORITIZED]: 'blue',
  [JobState.WAITING_CHILDREN]: 'gray',
};

export const SettingsAdminJobStateBadge = ({
  state,
  attemptsMade = 1,
}: SettingsAdminJobStateBadgeProps) => {
  const color = JOB_STATE_COLORS[state] || 'gray';
  const showAttempts = attemptsMade > 1;

  return (
    <div className={styles.container}>
      <Tag color={color}>{state}</Tag>
      {showAttempts && (
        <Tag color="red" weight="medium" preventShrink>
          {plural(attemptsMade, {
            one: `${attemptsMade} attempt`,
            other: `${attemptsMade} attempts`,
          })}
        </Tag>
      )}
    </div>
  );
};
