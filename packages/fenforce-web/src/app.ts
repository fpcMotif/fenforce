import {
  Command,
  Component,
  Head,
  Router,
  Subscription,
  UiSchema,
} from '@effect/ui';
import { Html, HtmlHead } from '@effect/ui/html';
import { DirectionProvider } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { Effect, Layer, Schema, Stream } from 'effect';
import {
  AppPreferenceCommandsLayer,
  SetLocaleCommand,
  SetThemeModeCommand,
} from './app-commands.ts';
import { AuthCommandsLayer } from './auth/auth-commands.ts';
import { ClearCacheCommandLayer } from './auth/cache-command.ts';
import { renderSignOutStatusView } from './auth/preview-error-view.ts';
import {
  SessionCommandsLayer,
  SignOutOutcome,
  signOutResultFields,
  SignOutSessionCommand,
} from './auth/session-commands.ts';
import { SessionGate } from './auth/session-gate.ts';
import { SignInPage } from './auth/sign-in-page.ts';
import { AuthState } from './domain/auth.ts';
import {
  getLocaleTextDirection,
  SupportedLocaleSchema,
} from './domain/locale.ts';
import { DensityModeSchema, ResolvedThemeSchema } from './domain/theme.ts';
import { WorkspaceSummarySchema } from './domain/workspace.ts';
import { LinguiService, makeTranslator } from './i18n/lingui-service.ts';
import { sx } from './kit/sx.ts';
import { AccountCommandsLayer } from './pages/objects/account-create-command.ts';
import { AccountViewCommandsLayer } from './pages/objects/account-view-mutation-commands.ts';
import { CompaniesPage } from './pages/objects/companies-page.ts';
import { AppRoute } from './routes.ts';
import { AuthSessionService } from './services/auth-session-service.ts';
import { ThemeModeService } from './services/theme-mode-service.ts';
import { compactDensity, darkTheme } from './theme/themes.stylex.ts';
import { tokens } from './theme/tokens.stylex.ts';
import { WorkspaceCommandsLayer } from './workspace/workspace-commands.ts';
import { WorkspaceGate } from './workspace/workspace-gate.ts';
import { WorkspaceLookupLayer } from './workspace/workspace-lookup-command.ts';

const LazyMembersPage = Component.lazy('MembersPage', async () => {
  const mod = await import('./pages/settings/members-page.ts');

  return mod.MembersPage;
});

const LazyDeferredRoutePage = Component.lazy('DeferredRoutePage', async () => {
  const mod = await import('./pages/deferred-route-page.ts');

  return mod.DeferredRoutePage;
});

const AppMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
  AuthChanged: { snapshot: AuthState },
  LocaleChanged: { locale: SupportedLocaleSchema },
  ThemeChanged: { theme: ResolvedThemeSchema },
  RequestLocale: { locale: SupportedLocaleSchema },
  RequestTheme: { dark: Schema.Boolean },
  RequestDensity: { compact: Schema.Boolean },
  RequestSignOut: {},
  ReceivedSignOut: { outcome: SignOutOutcome },
  ActiveWorkspaceChanged: {
    workspace: Schema.NullOr(WorkspaceSummarySchema),
  },
});

const AppModelSchema = Schema.Struct({
  route: AppRoute,
  auth: AuthState,
  activeWorkspace: Schema.NullOr(WorkspaceSummarySchema),
  locale: SupportedLocaleSchema,
  theme: ResolvedThemeSchema,
  density: DensityModeSchema,
  signingOut: Schema.Boolean,
  signOutFailed: Schema.Boolean,
});

type AppModel = typeof AppModelSchema.Type;

const styles = stylex.create({
  root: {
    minHeight: '100vh',
    backgroundColor: tokens.bg,
    color: tokens.text,
    fontFamily: tokens.fontSans,
  },
  centered: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: tokens.spaceLg,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
  },
});

const renderCompaniesRoute = (
  h: Html.H<typeof AppMessage.Type>,
  model: AppModel,
  workspaceId: string | null,
) => {
  if (
    model.activeWorkspace === null ||
    (workspaceId !== null && model.activeWorkspace.workspaceId !== workspaceId)
  ) {
    return h.div
      .class(sx(styles.centered))
      .children(makeTranslator(model.locale)('Loading your workspaces…'));
  }

  return CompaniesPage(h, {
    key: model.activeWorkspace.workspaceId,
    props: {
      locale: model.locale,
      workspace: model.activeWorkspace,
      search:
        model.route._tag === 'Companies'
          ? model.route.search
          : { workspace: model.activeWorkspace.workspaceId },
    },
  });
};

const renderRoutedPage = (
  h: Html.H<typeof AppMessage.Type>,
  model: AppModel,
) => {
  const workspaceId = model.route.search.workspace ?? null;

  if (model.route._tag === 'Companies' || model.route._tag === 'Index') {
    return renderCompaniesRoute(h, model, workspaceId);
  }

  if (model.route._tag === 'Members') {
    return LazyMembersPage(h, {
      props: {
        locale: model.locale,
        workspaceId: workspaceId ?? '',
      },
      fallback: (result) =>
        h.div
          .class(sx(styles.centered))
          .children(
            result._tag === 'Failure'
              ? `Failed loading MembersPage: ${String(result.cause)}`
              : 'Loading…',
          ),
    });
  }

  return LazyDeferredRoutePage(h, {
    props: {
      locale: model.locale,
      routeTag: model.route._tag,
      workspaceId,
    },
    fallback: (result) =>
      h.div
        .class(sx(styles.centered))
        .children(
          result._tag === 'Failure'
            ? `Failed loading DeferredRoutePage: ${String(result.cause)}`
            : 'Loading…',
        ),
  });
};

const renderBody = (h: Html.H<typeof AppMessage.Type>, model: AppModel) => {
  const t = makeTranslator(model.locale);

  if (model.signingOut || model.signOutFailed) {
    return renderSignOutStatusView(
      h,
      model.signingOut,
      AppMessage.RequestSignOut(),
      t,
    );
  }

  if (model.auth._tag === 'Loading') {
    return h.div
      .class(sx(styles.centered))
      .children(t('Connecting to Fenforce…'));
  }

  if (model.auth._tag === 'Unauthenticated') {
    return SignInPage(h, { props: { locale: model.locale } });
  }

  return SessionGate(h, {
    props: {
      locale: model.locale,
      workspaceId: model.route.search.workspace ?? null,
      showSignOut: false,
    },
    slots: {
      content: WorkspaceGate(h, {
        props: {
          locale: model.locale,
          route: model.route,
          resolvedTheme: model.theme,
          density: model.density,
        },
        onEmit: {
          RequestedLocale: ({ locale }) => AppMessage.RequestLocale({ locale }),
          ToggledTheme: ({ dark }) => AppMessage.RequestTheme({ dark }),
          ToggledDensity: ({ compact }) =>
            AppMessage.RequestDensity({ compact }),
          RequestedSignOut: () => AppMessage.RequestSignOut(),
          ActiveWorkspaceChanged: ({ workspace }) =>
            AppMessage.ActiveWorkspaceChanged({ workspace }),
        },
        slots: {
          page: renderRoutedPage(h, model),
        },
      }),
    },
  });
};

export const App = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: AppModelSchema,
  message: AppMessage,
}).make({
  init: ($) => ({
    route: $.props.route,
    auth: AuthState.Loading(),
    activeWorkspace: null,
    locale: 'en' as const,
    theme: 'light' as const,
    density: 'comfortable' as const,
    signingOut: false,
    signOutFailed: false,
  }),
  head: ({ model }) => {
    const t = makeTranslator(model.locale);

    return [
      Head.title(t('brand.name')),
      HtmlHead.lang(model.locale),
      HtmlHead.dir(getLocaleTextDirection(model.locale)),
    ];
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.RouteChanged({ route }),
    ),
    Subscription.make(
      'app-auth-state',
      AuthSessionService.use((service) =>
        service.currentState.pipe(
          Effect.map((initial) =>
            Stream.fromIterable([initial]).pipe(
              Stream.concat(service.stateChanges),
              Stream.map((snapshot) => AppMessage.AuthChanged({ snapshot })),
            ),
          ),
        ),
      ).pipe(Stream.unwrap),
    ),
    Subscription.make(
      'app-locale',
      LinguiService.use((service) =>
        service.currentLocale.pipe(
          Effect.map((initial) =>
            Stream.fromIterable([initial]).pipe(
              Stream.concat(service.localeChanges),
              Stream.map((locale) => AppMessage.LocaleChanged({ locale })),
            ),
          ),
        ),
      ).pipe(Stream.unwrap),
    ),
    Subscription.make(
      'app-theme',
      ThemeModeService.use((service) =>
        service.resolvedTheme.pipe(
          Effect.map((initial) =>
            Stream.fromIterable([initial]).pipe(
              Stream.concat(service.changes),
              Stream.map((theme) => AppMessage.ThemeChanged({ theme })),
            ),
          ),
        ),
      ).pipe(Stream.unwrap),
    ),
  ],
  update: {
    RouteChanged: ($, { route }) => $.evolve({ route }),
    AuthChanged: ($, { snapshot }) =>
      $.evolve({
        auth: snapshot,
        activeWorkspace:
          snapshot._tag === 'Authenticated' ? $.model.activeWorkspace : null,
        signingOut: false,
        signOutFailed: false,
      }),
    ActiveWorkspaceChanged: ($, { workspace }) =>
      $.evolve({ activeWorkspace: workspace }),
    LocaleChanged: ($, { locale }) => $.evolve({ locale }),
    ThemeChanged: ($, { theme }) => $.evolve({ theme }),
    RequestLocale: ($, { locale }) => $.run(SetLocaleCommand.make({ locale })),
    RequestTheme: ($, { dark }) =>
      $.run(SetThemeModeCommand.make({ mode: dark ? 'dark' : 'light' })),
    RequestDensity: ($, { compact }) =>
      $.evolve({
        density: compact ? ('compact' as const) : ('comfortable' as const),
      }),
    RequestSignOut: ($) =>
      $.evolve({ signingOut: true, signOutFailed: false }).run(
        SignOutSessionCommand.make().pipe(
          Command.map((outcome) => AppMessage.ReceivedSignOut({ outcome })),
        ),
      ),
    ReceivedSignOut: ($, { outcome }) => $.evolve(signOutResultFields(outcome)),
  },
  view: (h, model) =>
    DirectionProvider(h, {
      key: 'app-dir',
      props: { direction: getLocaleTextDirection(model.locale) },
      view: (dirProvider) =>
        h.div
          .attr('dir', dirProvider.direction)
          .class(
            sx(
              styles.root,
              model.theme === 'dark' && darkTheme,
              model.density === 'compact' && compactDensity,
            ),
          )
          .children(renderBody(h, model)),
    }),
});

export const AppCommandsLayer = Layer.mergeAll(
  AuthCommandsLayer,
  SessionCommandsLayer,
  ClearCacheCommandLayer,
  WorkspaceCommandsLayer,
  WorkspaceLookupLayer,
  AppPreferenceCommandsLayer,
  AccountCommandsLayer,
  AccountViewCommandsLayer,
);
