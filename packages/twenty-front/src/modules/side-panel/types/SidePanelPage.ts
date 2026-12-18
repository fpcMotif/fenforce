import { type SidePanelPages } from 'twenty-shared/types';

type LegacySidePanelPage =
  | typeof SidePanelPages.ViewRecord
  | typeof SidePanelPages.ViewRecords
  | typeof SidePanelPages.Copilot;

export type PurposeBuiltSidePanelPage = Exclude<
  SidePanelPages,
  LegacySidePanelPage | typeof SidePanelPages.RoutedPage
>;

export type ActiveSidePanelPage =
  | PurposeBuiltSidePanelPage
  | typeof SidePanelPages.RoutedPage;
