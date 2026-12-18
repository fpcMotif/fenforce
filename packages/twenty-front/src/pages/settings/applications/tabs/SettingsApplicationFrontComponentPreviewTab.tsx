import { t } from '@lingui/core/macro';
import { Suspense, lazy } from 'react';
import { Section } from 'twenty-ui/components';

import { FrontComponentSkeletonLoader } from '@/front-components/components/FrontComponentSkeletonLoader';

import styles from './SettingsApplicationFrontComponentPreviewTab.module.css';

const FrontComponentRenderer = lazy(() =>
  import('@/front-components/components/FrontComponentRenderer').then(
    (module) => ({ default: module.FrontComponentRenderer }),
  ),
);

type SettingsApplicationFrontComponentPreviewTabProps = {
  frontComponentId: string;
  isHeadless: boolean;
};

export const SettingsApplicationFrontComponentPreviewTab = ({
  frontComponentId,
  isHeadless,
}: SettingsApplicationFrontComponentPreviewTabProps) => {
  return (
    <Section.Root>
      <div className={styles.previewFrame}>
        {isHeadless ? (
          <div className={styles.headlessNotice}>
            <span
              className={styles.headlessTitle}
            >{t`Headless component`}</span>
            <span>{t`This component runs without a UI and renders nothing here.`}</span>
          </div>
        ) : (
          <div className={styles.rendererContainer}>
            <Suspense fallback={<FrontComponentSkeletonLoader />}>
              <FrontComponentRenderer
                frontComponentId={frontComponentId}
                loadingFallback={<FrontComponentSkeletonLoader />}
              />
            </Suspense>
          </div>
        )}
      </div>
    </Section.Root>
  );
};
