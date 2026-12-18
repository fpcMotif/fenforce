import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { t } from '@lingui/core/macro';
import { Key } from 'ts-key-enum';
import { IconButton } from 'twenty-ui/components';
import { IconChevronLeft, IconChevronRight, IconX } from 'twenty-ui/icon';
import { Dialog } from 'twenty-ui/primitives/surfaces';

import styles from './SettingsApplicationScreenshotLightbox.module.css';

type SettingsApplicationScreenshotLightboxProps = {
  modalInstanceId: string;
  screenshots: string[];
  displayName: string;
  selectedIndex: number;
  onSelectedIndexChange: (index: number) => void;
  onClose: () => void;
};

export const SettingsApplicationScreenshotLightbox = ({
  modalInstanceId,
  screenshots,
  displayName,
  selectedIndex,
  onSelectedIndexChange,
  onClose,
}: SettingsApplicationScreenshotLightboxProps) => {
  const screenshotCount = screenshots.length;
  const hasSeveralScreenshots = screenshotCount > 1;

  const showPrevious = () =>
    onSelectedIndexChange(
      (selectedIndex - 1 + screenshotCount) % screenshotCount,
    );

  const showNext = () =>
    onSelectedIndexChange((selectedIndex + 1) % screenshotCount);

  useHotkeysOnFocusedElement({
    keys: [Key.ArrowLeft],
    callback: showPrevious,
    focusId: modalInstanceId,
    dependencies: [selectedIndex, screenshotCount],
  });

  useHotkeysOnFocusedElement({
    keys: [Key.ArrowRight],
    callback: showNext,
    focusId: modalInstanceId,
    dependencies: [selectedIndex, screenshotCount],
  });

  return (
    <DialogInstance
      dialogId={modalInstanceId}
      dismissible
      onClose={onClose}
      renderInDocumentBody
    >
      {({ container, backdrop, viewportProps, onKeyDown }) => (
        <Dialog.Popup
          aria-label={displayName}
          {...{ container, backdrop, viewportProps, onKeyDown }}
          size="fullscreen"
          style={{ padding: 0, background: 'transparent', boxShadow: 'none' }}
        >
          <div className={styles.container}>
            <div className={styles.closeButton}>
              <IconButton
                elevated
                size="sm"
                aria-label={t`Close`}
                onClick={onClose}
              >
                <IconX />
              </IconButton>
            </div>
            {hasSeveralScreenshots && (
              <div className={styles.previousButton}>
                <IconButton
                  elevated
                  size="sm"
                  aria-label={t`Previous screenshot`}
                  onClick={showPrevious}
                >
                  <IconChevronLeft />
                </IconButton>
              </div>
            )}
            <img
              className={styles.image}
              src={screenshots[selectedIndex]}
              alt={`${displayName} screenshot ${selectedIndex + 1}`}
            />
            {hasSeveralScreenshots && (
              <>
                <div className={styles.nextButton}>
                  <IconButton
                    elevated
                    size="sm"
                    aria-label={t`Next screenshot`}
                    onClick={showNext}
                  >
                    <IconChevronRight />
                  </IconButton>
                </div>
                <div className={styles.counter}>
                  {selectedIndex + 1} / {screenshotCount}
                </div>
              </>
            )}
          </div>
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};
