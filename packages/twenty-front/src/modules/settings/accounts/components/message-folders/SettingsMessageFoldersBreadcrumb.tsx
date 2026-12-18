import clsx from 'clsx';

import styles from './SettingsMessageFoldersBreadcrumb.module.css';

const BREADCRUMB_WIDTH = 24;
const ICON_CENTER_OFFSET = 8;

export type SettingsMessageFoldersBreadcrumbProps = {
  depth: number;
  isLast: boolean;
  parentsIsLastList: boolean[];
};

// Every offset here is an inset from the side the tree grows out of, so the
// whole connector mirrors with the document under dir="rtl".
export const SettingsMessageFoldersBreadcrumb = ({
  depth,
  isLast,
  parentsIsLastList,
}: SettingsMessageFoldersBreadcrumbProps) => {
  const showVerticalBar = !isLast;

  return (
    <div
      className={styles.breadcrumbOverlay}
      style={{ width: `${depth * BREADCRUMB_WIDTH}px` }}
    >
      {parentsIsLastList.map((parentIsLast, index) => (
        <div
          key={index}
          className={clsx(
            styles.ancestorLine,
            !parentIsLast && styles.ancestorLineVisible,
          )}
          style={{
            insetInlineStart: `${index * BREADCRUMB_WIDTH + ICON_CENTER_OFFSET}px`,
          }}
        />
      ))}
      <div
        className={styles.breadcrumbConnector}
        style={{
          insetInlineStart: `${(depth - 1) * BREADCRUMB_WIDTH + ICON_CENTER_OFFSET}px`,
          width: `${BREADCRUMB_WIDTH - ICON_CENTER_OFFSET}px`,
        }}
      >
        <div className={styles.verticalLineTop} />
        <div className={styles.roundedCorner} />
        {showVerticalBar && <div className={styles.verticalLineBottom} />}
      </div>
    </div>
  );
};
