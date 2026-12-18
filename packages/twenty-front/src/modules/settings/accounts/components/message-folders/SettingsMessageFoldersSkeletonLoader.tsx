import { SKELETON_LOADER_HEIGHT_SIZES } from '@/activities/components/SkeletonLoader';
import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';
import { useTheme } from 'twenty-ui/theme';

import styles from './SettingsMessageFoldersSkeletonLoader.module.css';

const SKELETON_ROWS = [
  { width: 160 },
  { width: 120 },
  { width: 180 },
  { width: 140 },
  { width: 100 },
  { width: 150 },
];

export const SettingsMessageFoldersSkeletonLoader = () => {
  const theme = useTheme();
  return (
    <SkeletonTheme
      baseColor={theme.background.tertiary}
      highlightColor={theme.background.transparent.lighter}
      borderRadius={4}
    >
      <div className={styles.skeletonContainer}>
        {SKELETON_ROWS.map((row, index) => (
          <div className={styles.skeletonRow} key={index}>
            <div className={styles.skeletonFolderInfo}>
              <Skeleton
                width={20}
                height={SKELETON_LOADER_HEIGHT_SIZES.standard.s}
              />
              <Skeleton
                width={row.width}
                height={SKELETON_LOADER_HEIGHT_SIZES.standard.s}
              />
            </div>
            <Skeleton
              width={16}
              height={SKELETON_LOADER_HEIGHT_SIZES.standard.s}
            />
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
};
