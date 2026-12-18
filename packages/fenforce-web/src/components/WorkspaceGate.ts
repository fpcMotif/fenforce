import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button, Input, Switch } from 'effect/ui/kit';

import type { LinguiShape } from '../services/LinguiService.ts';
import type {
  SupportedLocale,
  WorkspaceRole,
  WorkspaceSummary,
} from '../services/types.ts';
import { cls } from '../styles/className.ts';
import { controlStyles } from '../styles/controls.styles.ts';
import { layoutStyles } from '../styles/layout.styles.ts';
import {
  renderCompaniesPage,
  renderUnmigratedRouteView,
} from './CompaniesPage.ts';
import { AppMessage, type AppMessageType, type AppModel } from './model.ts';

type HtmlHelper = Html.H<AppMessageType>;

const LOCALE_OPTIONS: ReadonlyArray<readonly [SupportedLocale, string]> = [
  ['en', 'English'],
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['pseudo-en', 'Pseudo'],
  ['ar-SA', 'العربية (RTL)'],
  ['he-IL', 'עברית (RTL)'],
];

const NAV_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['/objects/companies', 'nav.companies'],
  ['/objects/people', 'nav.people'],
  ['/objects/sales-pipeline', 'nav.salesPipeline'],
  ['/objects/sales-projects', 'nav.salesProjects'],
  ['/settings/members', 'nav.members'],
];

const ROLE_OPTIONS: ReadonlyArray<WorkspaceRole> = [
  'manager',
  'seller',
  'admin',
];

const renderWorkspaceCreation = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) =>
  h.div.class(cls(stylex.props(layoutStyles.gateContainer))).children(
    h.section
      .class(cls(stylex.props(layoutStyles.gateCard)))
      .attr('aria-label', i18n.translate('workspace.createTitle'))
      .children(
        h.h1
          .class(cls(stylex.props(layoutStyles.pageTitle)))
          .children(i18n.translate('workspace.createTitle')),
        h.p
          .class(cls(stylex.props(layoutStyles.pageSubtitle)))
          .children(i18n.translate('workspace.createSubtitle')),
        h.form
          .class(cls(stylex.props(layoutStyles.formStack)))
          .on('submit', AppMessage.CreateWorkspace(), { preventDefault: true })
          .children(
            h.label.class(cls(stylex.props(layoutStyles.fieldLabel))).children(
              h.span(i18n.translate('workspace.nameLabel')),
              Input(h, {
                props: { value: model.newWorkspaceName },
                onUpdate: ({ value }) =>
                  AppMessage.SetNewWorkspaceName({ value }),
              })
                .class(cls(stylex.props(controlStyles.input)))
                .attr('name', 'workspaceName')
                .attr('required', ''),
            ),
            h.label.class(cls(stylex.props(layoutStyles.fieldLabel))).children(
              h.span(i18n.translate('workspace.roleLabel')),
              h.select
                .class(cls(stylex.props(controlStyles.select)))
                .attr('name', 'workspaceRole')
                .prop('value', model.newWorkspaceRole)
                .on('change', ({ value }) =>
                  AppMessage.SetNewWorkspaceRole({
                    value: value as WorkspaceRole,
                  }),
                )
                .children(
                  ...ROLE_OPTIONS.map((role) =>
                    h.option
                      .key(role)
                      .attr('value', role)
                      .children(i18n.translate(`workspace.role.${role}`)),
                  ),
                ),
            ),
            Button(h, { props: { type: 'submit' } })
              .class(cls(stylex.props(controlStyles.primaryButton)))
              .children(i18n.translate('workspace.createSubmit')),
          ),
      ),
  );

const renderThemeSwitch = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) => {
  const isDark = model.themeMode === 'dark';

  return Switch(h, {
    props: { checked: isDark, name: 'themeMode' },
    onToggle: ({ checked }) => AppMessage.ToggleTheme({ checked }),
    view: (parts) =>
      h.label
        .class(cls(stylex.props(controlStyles.switchRow)))
        .children(
          h.span(i18n.translate('theme.darkMode')),
          parts
            .root(
              h.button.class(
                cls(
                  stylex.props(
                    controlStyles.switchTrack,
                    isDark && controlStyles.switchTrackChecked,
                  ),
                ),
              ),
            )
            .children(
              parts.thumb(
                h.span.class(
                  cls(
                    stylex.props(
                      controlStyles.switchThumb,
                      isDark && controlStyles.switchThumbChecked,
                    ),
                  ),
                ),
              ),
            ),
        ),
  });
};

const renderSidebar = (
  h: HtmlHelper,
  model: AppModel,
  activeWorkspace: WorkspaceSummary,
  i18n: LinguiShape,
) =>
  h.aside.class(cls(stylex.props(layoutStyles.sidebar))).children(
    h.div
      .class(cls(stylex.props(layoutStyles.brandRow)))
      .children(
        h.div
          .class(cls(stylex.props(layoutStyles.brand)))
          .children(i18n.translate('app.brand')),
      ),
    h.select
      .class(cls(stylex.props(controlStyles.select)))
      .attr('aria-label', i18n.translate('workspace.pickerLabel'))
      .prop('value', activeWorkspace.workspaceId)
      .on('change', ({ value }) =>
        AppMessage.SelectWorkspace({ workspaceId: value }),
      )
      .children(
        ...model.workspaces.map((workspace) =>
          h.option
            .key(workspace.workspaceId)
            .attr('value', workspace.workspaceId)
            .children(workspace.name),
        ),
      ),
    h.div
      .class(cls(stylex.props(layoutStyles.sidebarSection)))
      .children(i18n.translate('nav.sectionObjects')),
    h.nav
      .class(cls(stylex.props(layoutStyles.navList)))
      .attr('aria-label', i18n.translate('nav.label'))
      .children(
        ...NAV_ITEMS.map(([path, labelKey]) => {
          const isActive = model.currentPath === path;
          return h.a
            .key(path)
            .class(
              cls(
                stylex.props(
                  controlStyles.navLink,
                  isActive && controlStyles.navLinkActive,
                ),
              ),
            )
            .attr('href', path)
            .attr('aria-current', isActive ? 'page' : undefined)
            .on('click', AppMessage.NavigateTo({ path }), {
              preventDefault: true,
            })
            .children(i18n.translate(labelKey));
        }),
      ),
    h.div.class(cls(stylex.props(layoutStyles.sidebarFooter))).children(
      renderThemeSwitch(h, model, i18n),
      h.select
        .class(cls(stylex.props(controlStyles.select)))
        .attr('aria-label', i18n.translate('locale.label'))
        .prop('value', model.locale)
        .on('change', ({ value }) =>
          AppMessage.SetLocale({ locale: value as SupportedLocale }),
        )
        .children(
          ...LOCALE_OPTIONS.map(([code, label]) =>
            h.option.key(code).attr('value', code).children(label),
          ),
        ),
      Button(h, { onPress: AppMessage.SignOut() })
        .class(cls(stylex.props(controlStyles.textButton)))
        .children(i18n.translate('app.signOut')),
    ),
  );

export const renderWorkspaceGate = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) => {
  const activeWorkspace =
    model.workspaces.find(
      (workspace) => workspace.workspaceId === model.selectedWorkspaceId,
    ) ?? model.workspaces[0];

  if (!activeWorkspace) {
    return renderWorkspaceCreation(h, model, i18n);
  }

  const isCompaniesRoute =
    model.currentPath === '/' || model.currentPath === '/objects/companies';

  return h.div
    .class(cls(stylex.props(layoutStyles.appShell)))
    .children(
      renderSidebar(h, model, activeWorkspace, i18n),
      h.div
        .class(cls(stylex.props(layoutStyles.content)))
        .children(
          h.main.children(
            isCompaniesRoute
              ? renderCompaniesPage(h, model, activeWorkspace.name, i18n)
              : renderUnmigratedRouteView(h, model.currentPath, i18n),
          ),
        ),
    );
};
