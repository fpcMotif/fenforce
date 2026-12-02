import { Command, Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import type { SupportedLocale } from '../domain/locale.ts';
import {
  isSupportedLocale,
  SUPPORTED_LOCALES,
  SupportedLocaleSchema,
} from '../domain/locale.ts';
import { DensityModeSchema, ResolvedThemeSchema } from '../domain/theme.ts';
import { isSalesRole, WorkspaceSummarySchema } from '../domain/workspace.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import type { SelectOptionItem } from '../kit/select.ts';
import { KitSelect } from '../kit/select.ts';
import { KitSwitch } from '../kit/switch.ts';
import { sx } from '../kit/sx.ts';
import type { AppRouteValue } from '../routes.ts';
import { AppRoute } from '../routes.ts';
import { tokens } from '../theme/tokens.stylex.ts';

const WorkspaceShellEvents = UiSchema.TaggedEnum({
  SelectedWorkspace: { workspaceId: Schema.String },
  RequestedLoadMore: {},
  RequestedLocale: { locale: SupportedLocaleSchema },
  ToggledTheme: { dark: Schema.Boolean },
  ToggledDensity: { compact: Schema.Boolean },
  RequestedSignOut: {},
});

const ShellMessage = UiSchema.TaggedEnum({
  ToggledWorkspaceMenu: { open: Schema.Boolean },
  ToggledLocaleMenu: { open: Schema.Boolean },
  ToggledDensityMenu: { open: Schema.Boolean },
  EmitSelectedWorkspace: { workspaceId: Schema.String },
  EmitLoadMore: {},
  NavigateTo: { route: AppRoute },
  EmitLocale: { locale: SupportedLocaleSchema },
  EmitTheme: { dark: Schema.Boolean },
  EmitDensity: { compact: Schema.Boolean },
  EmitSignOut: {},
});

type ShellMessageValue = typeof ShellMessage.Type;

const ShellModelSchema = Schema.Struct({
  workspaceMenuOpen: Schema.Boolean,
  localeMenuOpen: Schema.Boolean,
  densityMenuOpen: Schema.Boolean,
});

const styles = stylex.create({
  layout: {
    minHeight: '100vh',
    display: 'grid',
    gridTemplateColumns: {
      default: '264px 1fr',
      '@media (max-width: 768px)': '1fr',
    },
    backgroundColor: tokens.bg,
    color: tokens.text,
    fontFamily: tokens.fontSans,
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: tokens.spaceLg,
    padding: tokens.spaceMd,
    backgroundColor: tokens.surface,
    borderInlineEndWidth: '1px',
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: tokens.borderSubtle,
  },
  sidebarSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceSm,
  },
  brand: {
    margin: 0,
    fontSize: tokens.fontSizeLg,
    fontWeight: 700,
    color: tokens.text,
    textAlign: 'start',
  },
  sectionHeading: {
    marginTop: tokens.spaceSm,
    marginBottom: 0,
    fontSize: tokens.fontSizeXs,
    fontWeight: 600,
    color: tokens.textMuted,
    textAlign: 'start',
  },
  navList: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceXs,
  },
  navButton: {
    width: '100%',
    justifyContent: 'flex-start',
  },
  main: {
    padding: tokens.spaceLg,
    overflowX: 'auto',
  },
});

type NavLink = {
  readonly label: string;
  readonly route: AppRouteValue;
};

type NavGroup = {
  readonly heading: string;
  readonly links: readonly NavLink[];
};

const navItemsForRole = (
  workspace: typeof WorkspaceSummarySchema.Type,
  t: Translator,
): NavGroup => {
  const { workspaceId } = workspace;

  if (workspace.role === 'admin') {
    return {
      heading: t('Administration'),
      links: [
        {
          label: t('Members'),
          route: AppRoute.Members({ search: { workspace: workspaceId } }),
        },
      ],
    };
  }

  if (isSalesRole(workspace.role)) {
    return {
      heading: t('Objects'),
      links: [
        {
          label: t('Companies'),
          route: AppRoute.Companies({ search: { workspace: workspaceId } }),
        },
        {
          label: t('People'),
          route: AppRoute.People({ search: { workspace: workspaceId } }),
        },
        {
          label: t('Sales projects'),
          route: AppRoute.SalesProjects({ search: { workspace: workspaceId } }),
        },
        {
          label: t('Sales pipeline'),
          route: AppRoute.SalesPipeline({ search: { workspace: workspaceId } }),
        },
        {
          label: t('Trash'),
          route: AppRoute.CompaniesTrash({
            search: { workspace: workspaceId },
          }),
        },
      ],
    };
  }

  return {
    heading: t('Objects'),
    links: [
      {
        label: t('Companies'),
        route: AppRoute.Companies({ search: { workspace: workspaceId } }),
      },
    ],
  };
};

const toLocaleValue = (rawLocale: string): SupportedLocale =>
  isSupportedLocale(rawLocale) ? rawLocale : 'en';

const renderPreferences = (
  h: Html.H<ShellMessageValue>,
  options: {
    readonly model: typeof ShellModelSchema.Type;
    readonly locale: SupportedLocale;
    readonly resolvedTheme: 'light' | 'dark';
    readonly density: 'comfortable' | 'compact';
    readonly t: Translator;
  },
) => {
  const { model, locale, resolvedTheme, density, t } = options;

  const localeItems: readonly SelectOptionItem[] = SUPPORTED_LOCALES.map(
    (entry) => ({
      value: entry.code,
      label: entry.label,
    }),
  );

  const densityItems: readonly SelectOptionItem[] = [
    { value: 'comfortable', label: t('Comfortable') },
    { value: 'compact', label: t('Compact') },
  ];

  return h.div.class(sx(styles.sidebarSection)).children(
    KitSelect(h, {
      key: 'locale-select',
      label: t('Language'),
      open: model.localeMenuOpen,
      value: locale,
      items: localeItems,
      onOpenChange: (open) => ShellMessage.ToggledLocaleMenu({ open }),
      onValueChange: (val) =>
        ShellMessage.EmitLocale({ locale: toLocaleValue(val) }),
    }),
    KitSelect(h, {
      key: 'density-select',
      label: t('Density'),
      open: model.densityMenuOpen,
      value: density,
      items: densityItems,
      onOpenChange: (open) => ShellMessage.ToggledDensityMenu({ open }),
      onValueChange: (val) =>
        ShellMessage.EmitDensity({ compact: val === 'compact' }),
    }),
    KitSwitch(h, {
      label: t('Dark mode'),
      checked: resolvedTheme === 'dark',
      onToggle: (dark) => ShellMessage.EmitTheme({ dark }),
    }),
    KitButton(h, {
      variant: 'secondary',
      onPress: ShellMessage.EmitSignOut(),
    }).children(t('Sign out')),
  );
};

export const WorkspaceShell = Html.component({
  name: 'WorkspaceShell',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    route: AppRoute,
    activeWorkspace: WorkspaceSummarySchema,
    workspaces: Schema.Array(WorkspaceSummarySchema),
    hasMore: Schema.Boolean,
    loadingMore: Schema.Boolean,
    resolvedTheme: ResolvedThemeSchema,
    density: DensityModeSchema,
  }),
  slots: ['main'],
  model: ShellModelSchema,
  message: ShellMessage,
  events: WorkspaceShellEvents,
}).make({
  init: () => ({
    workspaceMenuOpen: false,
    localeMenuOpen: false,
    densityMenuOpen: false,
  }),
  update: {
    ToggledWorkspaceMenu: ($, { open }) =>
      $.evolve({ workspaceMenuOpen: open }),
    ToggledLocaleMenu: ($, { open }) => $.evolve({ localeMenuOpen: open }),
    ToggledDensityMenu: ($, { open }) => $.evolve({ densityMenuOpen: open }),
    EmitSelectedWorkspace: ($, { workspaceId }) =>
      $.emit(WorkspaceShellEvents.SelectedWorkspace({ workspaceId })),
    EmitLoadMore: ($) => $.emit(WorkspaceShellEvents.RequestedLoadMore()),
    NavigateTo: ($, { route }) =>
      $.run(Router.push(AppRoute, route).pipe(Command.asNoop)),
    EmitLocale: ($, { locale }) =>
      $.emit(WorkspaceShellEvents.RequestedLocale({ locale })),
    EmitTheme: ($, { dark }) =>
      $.emit(WorkspaceShellEvents.ToggledTheme({ dark })),
    EmitDensity: ($, { compact }) =>
      $.emit(WorkspaceShellEvents.ToggledDensity({ compact })),
    EmitSignOut: ($) => $.emit(WorkspaceShellEvents.RequestedSignOut()),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const navGroup = navItemsForRole(h.props.activeWorkspace, t);

    const workspaceItems: readonly SelectOptionItem[] = h.props.workspaces.map(
      (ws) => ({
        value: ws.workspaceId,
        label: ws.name,
      }),
    );

    return h.div.class(sx(styles.layout)).children(
      h.aside.class(sx(styles.sidebar)).children(
        h.div.class(sx(styles.sidebarSection)).children(
          h.p.class(sx(styles.brand)).children(t('brand.name')),
          KitSelect(h, {
            key: 'workspace-switcher',
            label: t('Workspace'),
            open: model.workspaceMenuOpen,
            value: h.props.activeWorkspace.workspaceId,
            items: workspaceItems,
            onOpenChange: (open) => ShellMessage.ToggledWorkspaceMenu({ open }),
            onValueChange: (workspaceId) =>
              ShellMessage.EmitSelectedWorkspace({ workspaceId }),
          }),
          h.props.hasMore
            ? KitButton(h, {
                variant: 'ghost',
                size: 'sm',
                disabled: h.props.loadingMore,
                onPress: ShellMessage.EmitLoadMore(),
              }).children(t('Load more workspaces'))
            : undefined,
          h.nav
            .attr('aria-label', t('Workspace navigation'))
            .class(sx(styles.navList))
            .children(
              h.div.class(sx(styles.sectionHeading)).children(navGroup.heading),
              ...navGroup.links.map((item) =>
                KitButton(h, {
                  variant:
                    item.route._tag === h.props.route._tag
                      ? 'primary'
                      : 'ghost',
                  style: styles.navButton,
                  onPress: ShellMessage.NavigateTo({ route: item.route }),
                }).children(item.label),
              ),
            ),
        ),
        renderPreferences(h, {
          model,
          locale: h.props.locale,
          resolvedTheme: h.props.resolvedTheme,
          density: h.props.density,
          t,
        }),
      ),
      h.main.class(sx(styles.main)).children(h.slots.main),
    );
  },
});
