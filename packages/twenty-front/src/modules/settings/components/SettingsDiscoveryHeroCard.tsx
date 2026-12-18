import { type SettingsCustomizeVideoModalTab } from '@/settings/types/SettingsCustomizeVideoModalTab';
import { SettingsCustomizeVideoModal } from '@/settings/components/SettingsCustomizeVideoModal';
import { HeroPlayButton } from '@/ui/layout/hero/components/HeroPlayButton';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { useLingui } from '@lingui/react/macro';
import { type ReactNode, type ComponentProps, type CSSProperties } from 'react';
import { Card } from 'twenty-ui/primitives/surfaces';
import { useThemeColorScheme } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './SettingsDiscoveryHeroCard.module.css';

const DEFAULT_COVER_HEIGHT = 150;
type StyledCoverContainerProps = ComponentProps<'div'> & {
  coverHeight: number;
};
const StyledCoverContainer = ({
  className,
  style,
  coverHeight,
  ...props
}: StyledCoverContainerProps) => (
  <div
    className={clsx(styles.coverContainer, className)}
    style={
      {
        ...style,
        '--cover-container-1': `${(({ coverHeight }) => coverHeight)({ coverHeight, ...props } as { coverHeight: number })}px`,
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledImageProps = ComponentProps<'img'>;
const StyledImage = ({ className, ...props }: StyledImageProps) => (
  <img
    className={clsx(styles.image, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledOverlayProps = ComponentProps<'div'>;
const StyledOverlay = ({ className, ...props }: StyledOverlayProps) => (
  <div
    className={clsx(styles.overlay, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledFooterProps = ComponentProps<'div'>;
const StyledFooter = ({ className, ...props }: StyledFooterProps) => (
  <div
    className={clsx(styles.footer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

type SettingsDiscoveryHeroCardProps = {
  lightSrc: string;
  darkSrc: string;
  instanceIdPrefix: string;
  tabs: SettingsCustomizeVideoModalTab[];
  coverHeight?: number;
  footer?: ReactNode;
  playButtonAriaLabel?: string;
};

export const SettingsDiscoveryHeroCard = ({
  lightSrc,
  darkSrc,
  instanceIdPrefix,
  tabs,
  coverHeight = DEFAULT_COVER_HEIGHT,
  footer,
  playButtonAriaLabel,
}: SettingsDiscoveryHeroCardProps) => {
  const { t } = useLingui();
  const colorScheme = useThemeColorScheme();
  const { openDialog } = useDialog();
  const shouldDisplayVideo = tabs.length > 0;

  const modalInstanceId = `${instanceIdPrefix}-modal`;
  const tabsInstanceId = `${instanceIdPrefix}-tabs`;

  const src = colorScheme === 'light' ? lightSrc : darkSrc;

  return (
    <>
      <Card.Root rounded>
        <StyledCoverContainer coverHeight={coverHeight}>
          <StyledImage src={src} alt="" aria-hidden />
          {shouldDisplayVideo && (
            <StyledOverlay>
              <HeroPlayButton
                onClick={() => openDialog(modalInstanceId)}
                ariaLabel={playButtonAriaLabel ?? t`Watch demo`}
              />
            </StyledOverlay>
          )}
        </StyledCoverContainer>
        {footer !== undefined && footer !== null && (
          <StyledFooter>{footer}</StyledFooter>
        )}
      </Card.Root>
      {shouldDisplayVideo && (
        <SettingsCustomizeVideoModal
          modalInstanceId={modalInstanceId}
          tabsInstanceId={tabsInstanceId}
          tabs={tabs}
        />
      )}
    </>
  );
};
