import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';

import { SKELETON_LOADER_HEIGHT_SIZES } from '@/activities/components/SkeletonLoader';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsAgentDetailSkeletonLoader.module.css';

export const SettingsAgentDetailSkeletonLoader = () => {
  const theme = useTheme();
  return (
    <SkeletonTheme
      baseColor={theme.background.tertiary}
      highlightColor={theme.background.transparent.lighter}
      borderRadius={4}
    >
      <div className={styles.skeletonContainer}>
        <div className={styles.formSection}>
          <div className={styles.iconNameRow}>
            <div className={styles.iconContainer}>
              <Skeleton
                width={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
                height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
              />
            </div>
            <div className={styles.nameContainer}>
              <Skeleton
                height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
                width="100%"
              />
            </div>
          </div>

          <Skeleton
            height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
            width="100%"
          />

          <Skeleton
            height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
            width="100%"
          />

          <Skeleton
            height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
            width="100%"
          />

          <Skeleton
            height={SKELETON_LOADER_HEIGHT_SIZES.standard.l}
            width="100%"
          />

          <Skeleton height={120} width="100%" />
        </div>
      </div>
    </SkeletonTheme>
  );
};
