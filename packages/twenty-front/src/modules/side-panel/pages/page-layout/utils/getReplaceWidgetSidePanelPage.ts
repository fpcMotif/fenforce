import { SidePanelPages } from 'twenty-shared/types';
import { PageLayoutType } from '~/generated-metadata/graphql';

export const getReplaceWidgetSidePanelPage = (
  pageLayoutType: PageLayoutType,
):
  | typeof SidePanelPages.PageLayoutDashboardWidgetTypeSelect
  | typeof SidePanelPages.PageLayoutRecordPageWidgetTypeSelect =>
  pageLayoutType === PageLayoutType.DASHBOARD
    ? SidePanelPages.PageLayoutDashboardWidgetTypeSelect
    : SidePanelPages.PageLayoutRecordPageWidgetTypeSelect;
