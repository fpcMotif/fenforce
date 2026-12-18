import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { type SettingsCustomizeVideoModalTab } from '@/settings/types/SettingsCustomizeVideoModalTab';
import { TabListRoot } from '@/ui/layout/tab-list/components/TabListRoot';
import { Tabs } from 'twenty-ui/primitives/navigation';
import { t } from '@lingui/core/macro';
import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { TabList } from '@/ui/layout/tab-list/components/TabList';
import { IconX } from 'twenty-ui/icon';
import { IconButton } from 'twenty-ui/components';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { type ComponentProps, type CSSProperties } from 'react';
import { clsx } from 'clsx';

import styles from './SettingsCustomizeVideoModal.module.css';

type SettingsCustomizeVideoModalProps = {
  modalInstanceId: string;
  tabsInstanceId: string;
  tabs: SettingsCustomizeVideoModalTab[];
};
type StyledHeaderProps = ComponentProps<'div'> & { $hasBottomBorder: boolean };
const StyledHeader = ({
  className,
  style,
  $hasBottomBorder,
  ...props
}: StyledHeaderProps) => (
  <div
    className={clsx(styles.header, className)}
    style={
      {
        ...style,
        '--header-1': (({ $hasBottomBorder }) =>
          $hasBottomBorder
            ? `1px solid ${themeCssVariables.border.color.light}`
            : 'none')({ $hasBottomBorder, ...props } as {
          $hasBottomBorder: boolean;
        }),
      } as CSSProperties
    }
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTabsContainerProps = ComponentProps<'div'>;
const StyledTabsContainer = ({
  className,
  ...props
}: StyledTabsContainerProps) => (
  <div
    className={clsx(styles.tabsContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTitleProps = ComponentProps<'div'>;
const StyledTitle = ({ className, ...props }: StyledTitleProps) => (
  <div
    className={clsx(styles.title, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledTitleTextProps = ComponentProps<'span'>;
const StyledTitleText = ({ className, ...props }: StyledTitleTextProps) => (
  <span
    className={clsx(styles.titleText, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledVideoContainerProps = ComponentProps<'div'>;
const StyledVideoContainer = ({
  className,
  ...props
}: StyledVideoContainerProps) => (
  <div
    className={clsx(styles.videoContainer, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);
type StyledVideoIframeProps = ComponentProps<'iframe'>;
const StyledVideoIframe = ({ className, ...props }: StyledVideoIframeProps) => (
  <iframe
    className={clsx(styles.videoIframe, className)}
    // oxlint-disable-next-line react/jsx-props-no-spreading
    {...props}
  />
);

export const SettingsCustomizeVideoModal = ({
  modalInstanceId,
  tabsInstanceId,
  tabs,
}: SettingsCustomizeVideoModalProps) => {
  const theme = useTheme();
  const { closeDialog } = useDialog();
  const activeTabId = useAtomComponentStateValue(
    activeTabIdComponentState,
    tabsInstanceId,
  );

  if (tabs.length === 0) {
    return null;
  }

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const hasMultipleTabs = tabs.length > 1;
  const ActiveTabIcon = activeTab.Icon;

  const handleClose = () => {
    closeDialog(modalInstanceId);
  };

  const videoContent = (
    <StyledVideoContainer>
      <StyledVideoIframe
        key={activeTab.id}
        src={
          activeTab.hasSound
            ? `https://player.vimeo.com/video/${activeTab.vimeoId}?byline=0&portrait=0&title=0&vimeo_logo=0&app_id=58479&dnt=1`
            : `https://player.vimeo.com/video/${activeTab.vimeoId}?autoplay=1&loop=1&autopause=0&background=1&muted=1&dnt=1`
        }
        allow="autoplay; fullscreen; picture-in-picture"
        title={activeTab.title}
      />
    </StyledVideoContainer>
  );

  return (
    <DialogInstance
      dialogId={modalInstanceId}
      dismissible
      onClose={handleClose}
      renderInDocumentBody
    >
      {({ container, backdrop, viewportProps, onKeyDown }) => (
        <Dialog.Popup
          aria-label={activeTab.title}
          {...{ container, backdrop, viewportProps, onKeyDown }}
          size="lg"
          style={{ padding: 0 }}
        >
          <TabListRoot
            componentInstanceId={tabsInstanceId}
            enabled={hasMultipleTabs}
          >
            <StyledHeader $hasBottomBorder={!hasMultipleTabs}>
              {hasMultipleTabs ? (
                <StyledTabsContainer>
                  <TabList
                    aria-label={t`Video tutorials`}
                    tabs={tabs}
                    behaveAsLinks={false}
                    componentInstanceId={tabsInstanceId}
                  />
                </StyledTabsContainer>
              ) : (
                <StyledTitle>
                  <ActiveTabIcon
                    size={theme.icon.size.md}
                    color={theme.font.color.primary}
                    aria-hidden
                  />
                  <StyledTitleText>{activeTab.title}</StyledTitleText>
                </StyledTitle>
              )}
              <IconButton
                aria-label={t`Close video`}
                onClick={handleClose}
                size="sm"
              >
                <IconX />
              </IconButton>
            </StyledHeader>
            {hasMultipleTabs ? (
              <Tabs.Panel value={activeTab.id}>{videoContent}</Tabs.Panel>
            ) : (
              videoContent
            )}
          </TabListRoot>
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};
