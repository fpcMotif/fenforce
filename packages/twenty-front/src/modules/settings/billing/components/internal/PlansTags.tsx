import React from 'react';
import { Tag } from 'twenty-ui/primitives/data-display';
import { t } from '@lingui/core/macro';
import { BillingPlanKey } from '~/generated-metadata/graphql';

import styles from './PlansTags.module.css';

export type PlansTagsProps = {
  plan: BillingPlanKey;
  isTrialPeriod?: boolean;
};

export const PlansTags = ({ plan, isTrialPeriod = false }: PlansTagsProps) => {
  const planDescriptor =
    plan === BillingPlanKey.PRO
      ? { color: 'sky' as const, label: t`Pro` }
      : { color: 'purple' as const, label: t`Organization` };

  return (
    <div className={styles.tagsWrapper}>
      <Tag color={planDescriptor.color}>{planDescriptor.label}</Tag>
      {isTrialPeriod && <Tag color="blue" preventShrink>{t`Trial`}</Tag>}
    </div>
  );
};
