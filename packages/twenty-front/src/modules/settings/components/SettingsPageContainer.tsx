import { useIsMobile } from 'twenty-ui/utilities';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { useWorkspaceSurfaceScopedComponentInstanceId } from '@/ui/layout/hooks/useWorkspaceSurfaceScopedComponentInstanceId';
import { ScrollWrapper } from '@/ui/utilities/scroll/components/ScrollWrapper';
import { useScrollRestoration } from '@/ui/utilities/scroll/hooks/useScrollRestoration';
import { type ReactNode, type ComponentProps, type CSSProperties } from 'react';
import { matchPath, useLocation } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';
import { clsx } from 'clsx';

import styles from './SettingsPageContainer.module.css';

const SETTINGS_CONTENT_MAX_WIDTH = 760;
const SETTINGS_PATHS_BY_LENGTH = Object.values(SettingsPath).sort(
  (a, b) => b.length - a.length,
);

const getMatchingSettingsPath = (pathname: string) =>
  SETTINGS_PATHS_BY_LENGTH.find((path) => {
    const settingsPath = getSettingsPath(path);
    const match = matchPath(settingsPath, pathname);

    return isDefined(match);
  });
const StyledSettingsPageContainer = ({
  className,
  style,
  width,
  isMobile,
  isInSidePanel,
  overflow,
  ...props
}: ComponentProps<'div'> & {
  width?: number;
  isMobile?: boolean;
  isInSidePanel?: boolean;
  overflow?: 'auto' | 'visible';
}) => (
  <div
    className={clsx(styles.settingsPageContainer, className)}
    style={
      {
        ...style,
        '--settings-page-container-1': (({ isInSidePanel }) =>
          isInSidePanel
            ? themeCssVariables.spacing[4]
            : themeCssVariables.spacing[6])({
          width,
          isMobile,
          isInSidePanel,
          overflow,
          ...props,
        } as {
          width?: number;
          isMobile?: boolean;
          isInSidePanel?: boolean;
          overflow?: 'auto' | 'visible';
        }),
        '--settings-page-container-2': (({ overflow = 'auto' }) => overflow)({
          width,
          isMobile,
          isInSidePanel,
          overflow,
          ...props,
        } as {
          width?: number;
          isMobile?: boolean;
          isInSidePanel?: boolean;
          overflow?: 'auto' | 'visible';
        }),
        '--settings-page-container-3': (({ isInSidePanel }) =>
          isInSidePanel
            ? themeCssVariables.spacing[4]
            : themeCssVariables.spacing[8])({
          width,
          isMobile,
          isInSidePanel,
          overflow,
          ...props,
        } as {
          width?: number;
          isMobile?: boolean;
          isInSidePanel?: boolean;
          overflow?: 'auto' | 'visible';
        }),
        '--settings-page-container-4': (({ width, isMobile }) => {
          if (isDefined(width)) {
            return width + 'px';
          }
          if (isMobile) {
            return 'unset';
          }
          return '100%';
        })({ width, isMobile, isInSidePanel, overflow, ...props } as {
          width?: number;
          isMobile?: boolean;
          isInSidePanel?: boolean;
          overflow?: 'auto' | 'visible';
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsPageContainer = ({
  children,
  overflow = 'auto',
}: {
  children: ReactNode;
  overflow?: 'auto' | 'visible';
}) => {
  const isMobile = useIsMobile();
  const workspaceSurface = useWorkspaceSurface();
  const location = useLocation();
  const settingsPath = getMatchingSettingsPath(location.pathname);

  const componentInstanceId = useWorkspaceSurfaceScopedComponentInstanceId(
    `scroll-wrapper-settings-page-container-${settingsPath}`,
  );

  useScrollRestoration(componentInstanceId);

  return (
    <ScrollWrapper componentInstanceId={componentInstanceId}>
      <StyledSettingsPageContainer
        isMobile={isMobile}
        isInSidePanel={workspaceSurface.type === 'side-panel'}
        overflow={overflow}
      >
        {children}
      </StyledSettingsPageContainer>
    </ScrollWrapper>
  );
};
