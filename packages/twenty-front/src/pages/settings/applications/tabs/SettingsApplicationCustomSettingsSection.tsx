import { Suspense, lazy } from 'react';

import { FrontComponentSkeletonLoader } from '@/front-components/components/FrontComponentSkeletonLoader';
import { Section } from 'twenty-ui/components';

import styles from './SettingsApplicationCustomSettingsSection.module.css';

const FrontComponentRenderer = lazy(() =>
  import('@/front-components/components/FrontComponentRenderer').then(
    (module) => ({ default: module.FrontComponentRenderer }),
  ),
);

type SettingsApplicationCustomSettingsSectionProps = {
  frontComponentId: string;
};

export const SettingsApplicationCustomSettingsSection = ({
  frontComponentId,
}: SettingsApplicationCustomSettingsSectionProps) => {
  return (
    <Section.Root>
      <div className={styles.rendererContainer}>
        <Suspense fallback={<FrontComponentSkeletonLoader />}>
          <FrontComponentRenderer
            frontComponentId={frontComponentId}
            loadingFallback={<FrontComponentSkeletonLoader />}
          />
        </Suspense>
      </div>
    </Section.Root>
  );
};
