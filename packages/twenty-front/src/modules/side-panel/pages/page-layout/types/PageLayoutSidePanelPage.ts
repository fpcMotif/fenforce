import { type SidePanelPages } from 'twenty-shared/types';

export type PageLayoutSidePanelPage =
  | typeof SidePanelPages.PageLayoutDashboardWidgetTypeSelect
  | typeof SidePanelPages.PageLayoutTabSettings
  | typeof SidePanelPages.PageLayoutWidgetSettings
  | typeof SidePanelPages.DashboardChartSettings
  | typeof SidePanelPages.DashboardIframeSettings
  | typeof SidePanelPages.DashboardRecordTableSettings
  | typeof SidePanelPages.RecordPageFieldsSettings
  | typeof SidePanelPages.RecordPageFieldSettings
  | typeof SidePanelPages.PageLayoutRecordPageWidgetTypeSelect;
