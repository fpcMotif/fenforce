export const CommandMenuItemContainerType = {
  CommandMenuList: 'command-menu-list',
  IndexPageHeader: 'index-page-header',
  IndexPageDropdown: 'index-page-dropdown',
  ShowPageHeader: 'show-page-header',
  StandalonePageHeader: 'standalone-page-header',
  CommandMenuShowPageDropdown: 'command-menu-show-page-dropdown',
  SidePanelFooter: 'side-panel-footer',
  WidgetHeader: 'widget-header',
} as const;

export type CommandMenuItemContainerType =
  (typeof CommandMenuItemContainerType)[keyof typeof CommandMenuItemContainerType];
