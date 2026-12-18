import { type ReactNode, type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsDataModelFieldRelationPreviewContent.module.css';
const StyledPreviewContent = ({
  className,
  style,
  isMobile,
  ...props
}: ComponentProps<'div'> & { isMobile: boolean }) => (
  <div
    className={clsx(styles.previewContent, className)}
    style={
      {
        ...style,
        '--preview-content-1': (({ isMobile }) =>
          isMobile ? 'column' : 'row')({ isMobile, ...props } as {
          isMobile: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsDataModelFieldRelationPreviewContent = ({
  isMobile,
  children,
}: {
  isMobile: boolean;
  children: ReactNode;
}) => {
  return (
    <StyledPreviewContent isMobile={isMobile}>{children}</StyledPreviewContent>
  );
};
