import { IconArrowsDiagonal, IconUserCircle } from 'twenty-ui/icon';
import { type ComponentProps } from 'react';
import { clsx } from 'clsx';

import styles from './OpenRecordInCardMedia.module.css';

type OpenRecordInCardMediaProps = {
  type: 'member-preference' | 'side-panel' | 'full-page';
};
type StyledPreviewFrameProps = ComponentProps<'div'>;
const StyledPreviewFrame = ({
  className,
  ...props
}: StyledPreviewFrameProps) => (
  <div
    className={clsx(styles.previewFrame, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledPreviewCanvasProps = ComponentProps<'div'>;
const StyledPreviewCanvas = ({
  className,
  ...props
}: StyledPreviewCanvasProps) => (
  <div
    className={clsx(styles.previewCanvas, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMemberPreferenceCanvasProps = ComponentProps<'div'>;
const StyledMemberPreferenceCanvas = ({
  className,
  ...props
}: StyledMemberPreferenceCanvasProps) => (
  <div
    className={clsx(
      styles.previewCanvas,
      styles.memberPreferenceCanvas,
      className,
    )}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledMemberPreferenceIconProps = ComponentProps<'div'>;
const StyledMemberPreferenceIcon = ({
  className,
  ...props
}: StyledMemberPreferenceIconProps) => (
  <div
    className={clsx(styles.memberPreferenceIcon, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSidePanelPreviewProps = ComponentProps<'div'>;
const StyledSidePanelPreview = ({
  className,
  ...props
}: StyledSidePanelPreviewProps) => (
  <div
    className={clsx(styles.sidePanelPreview, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSidePanelContentProps = ComponentProps<'div'>;
const StyledSidePanelContent = ({
  className,
  ...props
}: StyledSidePanelContentProps) => (
  <div
    className={clsx(styles.sidePanelContent, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledSidePanelProps = ComponentProps<'div'>;
const StyledSidePanel = ({ className, ...props }: StyledSidePanelProps) => (
  <div
    className={clsx(styles.sidePanel, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFullPageProps = ComponentProps<'div'>;
const StyledFullPage = ({ className, ...props }: StyledFullPageProps) => (
  <div
    className={clsx(styles.fullPage, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

const SidePanelPreview = () => (
  <StyledSidePanelPreview>
    <StyledSidePanelContent />
    <StyledSidePanel />
  </StyledSidePanelPreview>
);

export const OpenRecordInCardMedia = ({ type }: OpenRecordInCardMediaProps) => {
  if (type === 'member-preference') {
    return (
      <StyledPreviewFrame>
        <StyledMemberPreferenceCanvas>
          <SidePanelPreview />
          <StyledFullPage />
          <StyledMemberPreferenceIcon>
            <IconUserCircle size={14} />
          </StyledMemberPreferenceIcon>
        </StyledMemberPreferenceCanvas>
      </StyledPreviewFrame>
    );
  }

  return (
    <StyledPreviewFrame>
      <StyledPreviewCanvas>
        {type === 'side-panel' ? (
          <SidePanelPreview />
        ) : (
          <StyledFullPage>
            <IconArrowsDiagonal size={14} />
          </StyledFullPage>
        )}
      </StyledPreviewCanvas>
    </StyledPreviewFrame>
  );
};
