import { SettingsApplicationScreenshotLightbox } from '@/settings/applications/components/SettingsApplicationScreenshotLightbox';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { t } from '@lingui/core/macro';
import {
  useId,
  useState,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { themeCssVariables } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './SettingsApplicationScreenshotGallery.module.css';

type SettingsApplicationScreenshotGalleryProps = {
  screenshots: string[];
  displayName: string;
};
type StyledGalleryContainerProps = ComponentProps<'div'>;
const StyledGalleryContainer = ({
  className,
  ...props
}: StyledGalleryContainerProps) => (
  <div
    className={clsx(styles.galleryContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledHeroButtonProps = ComponentProps<'button'>;
const StyledHeroButton = ({ className, ...props }: StyledHeroButtonProps) => (
  <button
    className={clsx(styles.heroButton, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledHeroImageProps = ComponentProps<'img'>;
const StyledHeroImage = ({ className, ...props }: StyledHeroImageProps) => (
  <img
    className={clsx(styles.heroImage, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledThumbnailsProps = ComponentProps<'div'>;
const StyledThumbnails = ({ className, ...props }: StyledThumbnailsProps) => (
  <div
    className={clsx(styles.thumbnails, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledThumbnailProps = ComponentProps<'button'> & { isSelected: boolean };
const StyledThumbnail = ({
  className,
  style,
  isSelected,
  ...props
}: StyledThumbnailProps) => (
  <button
    className={clsx(styles.thumbnail, className)}
    style={
      {
        ...style,
        '--thumbnail-1': (({ isSelected }) =>
          isSelected
            ? themeCssVariables.color.blue
            : themeCssVariables.border.color.medium)({
          isSelected,
          ...props,
        } as { isSelected: boolean }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledThumbnailImageProps = ComponentProps<'img'>;
const StyledThumbnailImage = ({
  className,
  ...props
}: StyledThumbnailImageProps) => (
  <img
    className={clsx(styles.thumbnailImage, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsApplicationScreenshotGallery = ({
  screenshots,
  displayName,
}: SettingsApplicationScreenshotGalleryProps) => {
  const [selectedScreenshotIndex, setSelectedScreenshotIndex] = useState(0);
  const { openDialog, closeDialog } = useDialog();
  const lightboxModalId = useId();

  if (screenshots.length === 0) {
    return null;
  }

  const safeIndex = Math.min(selectedScreenshotIndex, screenshots.length - 1);

  return (
    <StyledGalleryContainer>
      <StyledHeroButton
        type="button"
        aria-label={t`View screenshot in full screen`}
        onClick={() => openDialog(lightboxModalId)}
      >
        <StyledHeroImage
          src={screenshots[safeIndex]}
          alt={`${displayName} screenshot ${safeIndex + 1}`}
        />
      </StyledHeroButton>
      {screenshots.length > 1 && (
        <StyledThumbnails>
          {screenshots.map((screenshot, index) => (
            <StyledThumbnail
              key={index}
              type="button"
              isSelected={index === safeIndex}
              onClick={() => setSelectedScreenshotIndex(index)}
            >
              <StyledThumbnailImage
                src={screenshot}
                alt={`${displayName} thumbnail ${index + 1}`}
              />
            </StyledThumbnail>
          ))}
        </StyledThumbnails>
      )}
      <SettingsApplicationScreenshotLightbox
        modalInstanceId={lightboxModalId}
        screenshots={screenshots}
        displayName={displayName}
        selectedIndex={safeIndex}
        onSelectedIndexChange={setSelectedScreenshotIndex}
        onClose={() => closeDialog(lightboxModalId)}
      />
    </StyledGalleryContainer>
  );
};
