// traits-ignore-file represent-missing-lookups-explicitly: Nullable workspaceId, cursor, and error fields mirror Convex workspace wire responses.
// traits-ignore-file model-exclusive-phases-as-variants: Flat gate model preserves orthogonal workspace list, cursor, lookup, and active workspace state across route transitions.
import type { Component, View } from '@effect/ui';
import { Command, Router, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Array, Option, pipe, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../auth/preview-error-view.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import { DensityModeSchema, ResolvedThemeSchema } from '../domain/theme.ts';
import type {
  BootstrapWorkspaceRole,
  MembershipRole,
  WorkspaceSummary,
} from '../domain/workspace.ts';
import {
  BootstrapWorkspaceRoleSchema,
  isSalesRole,
  WorkspaceSummarySchema,
} from '../domain/workspace.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import type { AppRouteValue } from '../routes.ts';
import {
  AppRoute,
  getWorkspaceFromRoute,
  routeWithWorkspace,
} from '../routes.ts';
import { tokens } from '../theme/tokens.stylex.ts';
import { EmptyWorkspaceGate } from './empty-workspace-gate.ts';
import {
  ListWorkspacesCommand,
  ListWorkspacesOutcome,
} from './workspace-commands.ts';
import {
  GetWorkspaceCommand,
  LookupWorkspaceOutcome,
} from './workspace-lookup-command.ts';
import { WorkspaceShell } from './workspace-shell.ts';

const WorkspaceGateEvents = UiSchema.TaggedEnum({
  RequestedLocale: { locale: SupportedLocaleSchema },
  ToggledTheme: { dark: Schema.Boolean },
  ToggledDensity: { compact: Schema.Boolean },
  RequestedSignOut: {},
  ActiveWorkspaceChanged: {
    workspace: Schema.NullOr(WorkspaceSummarySchema),
  },
});

const GateMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
  ReceivedListOutcome: { outcome: ListWorkspacesOutcome },
  ReceivedLookupOutcome: { outcome: LookupWorkspaceOutcome },
  CreatedFirstWorkspace: {
    workspaceId: Schema.String,
    role: BootstrapWorkspaceRoleSchema,
  },
  SelectedWorkspace: { workspaceId: Schema.String },
  RequestedLoadMore: {},
  ReloadWorkspaces: {},
  RelayLocale: { locale: SupportedLocaleSchema },
  RelayTheme: { dark: Schema.Boolean },
  RelayDensity: { compact: Schema.Boolean },
  RelaySignOut: {},
});

const GateModelSchema = Schema.Struct({
  loaded: Schema.Boolean,
  loadFailed: Schema.Boolean,
  loadingMore: Schema.Boolean,
  workspaces: Schema.Array(WorkspaceSummarySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  unavailableWorkspaceId: Schema.NullOr(Schema.String),
  lookingUpId: Schema.NullOr(Schema.String),
  activeWorkspace: Schema.NullOr(WorkspaceSummarySchema),
});

type WorkspaceGateEventsValue = typeof WorkspaceGateEvents.Type;

type GateModel = typeof GateModelSchema.Type;

type GateMessageValue = typeof GateMessage.Type;

type GateProps = {
  readonly locale: typeof SupportedLocaleSchema.Type;
  readonly route: AppRouteValue;
  readonly resolvedTheme: typeof ResolvedThemeSchema.Type;
  readonly density: typeof DensityModeSchema.Type;
};

type WorkspaceRouteResolution =
  | { readonly _tag: 'Lookup'; readonly workspaceId: string }
  | { readonly _tag: 'Redirect'; readonly target: AppRouteValue }
  | { readonly _tag: 'Ready' };

const SALES_ROUTE_TAGS = new Set<AppRouteValue['_tag']>([
  'Companies',
  'CompanyDetail',
  'CompaniesTrash',
  'People',
  'PersonDetail',
  'PeopleTrash',
  'SalesProjects',
  'SalesPipeline',
  'SalesProjectDetail',
]);

const styles = stylex.create({
  centered: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: tokens.spaceLg,
    backgroundColor: tokens.bg,
    color: tokens.text,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: tokens.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderSubtle,
    borderRadius: tokens.radiusLg,
    padding: tokens.spaceLg,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceMd,
  },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeLg,
    fontWeight: 600,
    color: tokens.text,
    textAlign: 'start',
  },
  description: {
    margin: 0,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
    textAlign: 'start',
  },
  choices: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spaceSm,
  },
  roleAlert: {
    padding: tokens.spaceMd,
    backgroundColor: tokens.dangerBg,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.dangerBorder,
    borderRadius: tokens.radiusSm,
    color: tokens.dangerText,
    fontSize: tokens.fontSizeSm,
    textAlign: 'start',
  },
});

const issueListWorkspaces = (cursor: string | null, append: boolean) =>
  ListWorkspacesCommand.make({ cursor, append }).pipe(
    Command.map((outcome) => GateMessage.ReceivedListOutcome({ outcome })),
  );

const issueLookupWorkspace = (workspaceId: string) =>
  GetWorkspaceCommand.make({ workspaceId }).pipe(
    Command.map((outcome) => GateMessage.ReceivedLookupOutcome({ outcome })),
  );

const routeForCreatedRole = (
  workspaceId: string,
  role: BootstrapWorkspaceRole,
): AppRouteValue =>
  role === 'admin'
    ? AppRoute.Members({ search: { workspace: workspaceId } })
    : AppRoute.Companies({ search: { workspace: workspaceId } });

const redirectTargetForWorkspace = (
  workspace: WorkspaceSummary,
  route: AppRouteValue,
): AppRouteValue | null => {
  if (workspace.role === 'admin' && route._tag !== 'Members') {
    return AppRoute.Members({ search: { workspace: workspace.workspaceId } });
  }

  if (route._tag === 'Index' && route.search.workspace === undefined) {
    return AppRoute.Companies({ search: { workspace: workspace.workspaceId } });
  }

  return null;
};

const resolveRouteAction = (options: {
  readonly workspaces: readonly WorkspaceSummary[];
  readonly route: AppRouteValue;
  readonly lookingUpId: string | null;
}): WorkspaceRouteResolution => {
  const { workspaces, route, lookingUpId } = options;
  const requested = route.search.workspace;

  if (requested !== undefined) {
    const matched = Array.findFirst(
      workspaces,
      (summary) => summary.workspaceId === requested,
    );

    if (Option.isNone(matched)) {
      return lookingUpId === requested
        ? { _tag: 'Ready' }
        : { _tag: 'Lookup', workspaceId: requested };
    }

    const target = redirectTargetForWorkspace(matched.value, route);

    return target === null ? { _tag: 'Ready' } : { _tag: 'Redirect', target };
  }

  const [first] = workspaces;

  if (first === undefined) {
    return { _tag: 'Ready' };
  }

  const target = redirectTargetForWorkspace(first, route);

  return target === null ? { _tag: 'Ready' } : { _tag: 'Redirect', target };
};

const mergeWorkspaces = (
  existing: readonly WorkspaceSummary[],
  incoming: readonly WorkspaceSummary[],
): WorkspaceSummary[] =>
  pipe(
    [...existing, ...incoming],
    Array.dedupeWith((left, right) => left.workspaceId === right.workspaceId),
  );

const findActiveWorkspace = (
  model: GateModel,
  route: AppRouteValue,
): WorkspaceSummary | undefined => {
  const requestedId = route.search.workspace;

  if (requestedId !== undefined) {
    return Option.getOrUndefined(
      Array.findFirst(
        model.workspaces,
        (summary) => summary.workspaceId === requestedId,
      ),
    );
  }

  const [first] = model.workspaces;

  return first;
};

const renderUnavailableView = (
  h: Html.H<GateMessageValue>,
  model: GateModel,
  locale: typeof SupportedLocaleSchema.Type,
) => {
  const t = makeTranslator(locale);

  return h.main.class(sx(styles.centered)).children(
    h.section.class(sx(styles.card)).children(
      h.h1.class(sx(styles.title)).children(t('Workspace unavailable')),
      h.p
        .class(sx(styles.description))
        .children(
          t('Choose an assigned workspace or contact your administrator.'),
        ),
      h.div.class(sx(styles.choices)).children(
        ...pipe(
          model.workspaces,
          Array.map((summary) =>
            KitButton(h, {
              variant: 'secondary',
              onPress: GateMessage.SelectedWorkspace({
                workspaceId: summary.workspaceId,
              }),
            }).children(summary.name),
          ),
        ),
      ),
      model.isDone
        ? undefined
        : KitButton(h, {
            variant: 'secondary',
            disabled: model.loadingMore,
            onPress: GateMessage.RequestedLoadMore(),
          }).children(t('Load more workspaces')),
      KitButton(h, {
        variant: 'ghost',
        onPress: GateMessage.RelaySignOut(),
      }).children(t('Sign out')),
    ),
  );
};

const renderGuardedPage = (
  h: Html.H<GateMessageValue>,
  options: {
    readonly role: MembershipRole;
    readonly route: AppRouteValue;
    readonly pageSlot: View.Outlet;
    readonly locale: typeof SupportedLocaleSchema.Type;
  },
) => {
  const { role, route, pageSlot, locale } = options;
  const t = makeTranslator(locale);

  if (route._tag === 'Members' && role !== 'admin') {
    return h.div
      .attr('role', 'alert')
      .class(sx(styles.roleAlert))
      .children(t('Administrator access is required.'));
  }

  if (SALES_ROUTE_TAGS.has(route._tag) && !isSalesRole(role)) {
    return h.div
      .attr('role', 'alert')
      .class(sx(styles.roleAlert))
      .children(t('Sales access is required.'));
  }

  return pageSlot;
};

const renderShellOrFallback = (
  h: Html.H<GateMessageValue>,
  options: {
    readonly model: GateModel;
    readonly active: WorkspaceSummary;
    readonly props: GateProps;
    readonly pageSlot: View.Outlet;
  },
) => {
  const { model, active, props, pageSlot } = options;

  return WorkspaceShell(h, {
    props: {
      locale: props.locale,
      route: props.route,
      activeWorkspace: active,
      workspaces: [...model.workspaces],
      hasMore: !model.isDone,
      loadingMore: model.loadingMore,
      resolvedTheme: props.resolvedTheme,
      density: props.density,
    },
    onEmit: {
      SelectedWorkspace: ({ workspaceId }) =>
        GateMessage.SelectedWorkspace({ workspaceId }),
      RequestedLoadMore: () => GateMessage.RequestedLoadMore(),
      RequestedLocale: ({ locale }) => GateMessage.RelayLocale({ locale }),
      ToggledTheme: ({ dark }) => GateMessage.RelayTheme({ dark }),
      ToggledDensity: ({ compact }) => GateMessage.RelayDensity({ compact }),
      RequestedSignOut: () => GateMessage.RelaySignOut(),
    },
    slots: {
      main: renderGuardedPage(h, {
        role: active.role,
        route: props.route,
        pageSlot,
        locale: props.locale,
      }),
    },
  });
};

const isUnavailableMatch = (
  model: GateModel,
  maybeRequested: Option.Option<string>,
): boolean =>
  model.unavailableWorkspaceId !== null &&
  Option.isSome(maybeRequested) &&
  maybeRequested.value === model.unavailableWorkspaceId;

const isPendingActiveWorkspace = (
  active: WorkspaceSummary | undefined,
  route: AppRouteValue,
): active is WorkspaceSummary =>
  active !== undefined &&
  !(active.role === 'admin' && route._tag !== 'Members');

const resolveVisibleWorkspace = (
  model: GateModel,
  route: AppRouteValue,
): WorkspaceSummary | null => {
  if (!model.loaded || model.loadFailed) {
    return null;
  }

  const maybeRequested = getWorkspaceFromRoute(route);

  if (
    (Array.isReadonlyArrayEmpty(model.workspaces) &&
      Option.isNone(maybeRequested)) ||
    isUnavailableMatch(model, maybeRequested)
  ) {
    return null;
  }

  const active = findActiveWorkspace(model, route);

  return isPendingActiveWorkspace(active, route) ? active : null;
};

const sameWorkspaceSummary = (
  left: WorkspaceSummary | null,
  right: WorkspaceSummary | null,
): boolean => {
  if (left === null || right === null) {
    return left === right;
  }

  return (
    left.workspaceId === right.workspaceId &&
    left.name === right.name &&
    left.role === right.role
  );
};

const syncActiveWorkspace = <R>(
  step: Component.Step<
    GateModel,
    GateMessageValue,
    WorkspaceGateEventsValue,
    R
  >,
  route: AppRouteValue,
): Component.Step<GateModel, GateMessageValue, WorkspaceGateEventsValue, R> => {
  const next = resolveVisibleWorkspace(step.model, route);

  if (sameWorkspaceSummary(step.model.activeWorkspace, next)) {
    return step;
  }

  return step
    .evolve({ activeWorkspace: next })
    .emit(WorkspaceGateEvents.ActiveWorkspaceChanged({ workspace: next }));
};

const renderResolvedWorkspaces = (
  h: Html.H<GateMessageValue>,
  model: GateModel,
  props: GateProps,
  pageSlot: View.Outlet,
) => {
  const t = makeTranslator(props.locale);
  const maybeRequested = getWorkspaceFromRoute(props.route);

  if (
    Array.isReadonlyArrayEmpty(model.workspaces) &&
    Option.isNone(maybeRequested)
  ) {
    return EmptyWorkspaceGate(h, {
      props: { locale: props.locale },
      onEmit: {
        WorkspaceCreated: ({ workspaceId, role }) =>
          GateMessage.CreatedFirstWorkspace({ workspaceId, role }),
        RequestedSignOut: () => GateMessage.RelaySignOut(),
      },
    });
  }

  if (isUnavailableMatch(model, maybeRequested)) {
    return renderUnavailableView(h, model, props.locale);
  }

  const active = findActiveWorkspace(model, props.route);

  if (!isPendingActiveWorkspace(active, props.route)) {
    return h.div
      .class(sx(styles.centered))
      .children(t('Loading your workspaces…'));
  }

  return renderShellOrFallback(h, { model, active, props, pageSlot });
};

export const WorkspaceGate = Html.component({
  name: 'WorkspaceGate',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    route: AppRoute,
    resolvedTheme: ResolvedThemeSchema,
    density: DensityModeSchema,
  }),
  slots: ['page'],
  model: GateModelSchema,
  message: GateMessage,
  events: WorkspaceGateEvents,
}).make({
  init: ($) =>
    $.set({
      loaded: false,
      loadFailed: false,
      loadingMore: false,
      workspaces: [],
      isDone: true,
      continueCursor: null,
      unavailableWorkspaceId: null,
      lookingUpId: null,
      activeWorkspace: null,
    }).run(issueListWorkspaces(null, false)),
  subscriptions: ({ props }) => [
    Subscription.make(
      'route-workspace',
      `${props.route._tag}:${props.route.search.workspace ?? ''}`,
      () => Stream.succeed(GateMessage.RouteChanged({ route: props.route })),
    ),
  ],
  update: {
    RouteChanged: ($, { route }) => {
      if (!$.model.loaded) {
        return syncActiveWorkspace(
          $.evolve({ unavailableWorkspaceId: null }),
          route,
        );
      }

      const action = resolveRouteAction({
        workspaces: $.model.workspaces,
        route,
        lookingUpId: $.model.lookingUpId,
      });

      if (action._tag === 'Lookup') {
        return syncActiveWorkspace(
          $.evolve({
            lookingUpId: action.workspaceId,
            unavailableWorkspaceId: null,
          }).run(issueLookupWorkspace(action.workspaceId)),
          route,
        );
      }

      if (action._tag === 'Redirect') {
        return syncActiveWorkspace(
          $.evolve({ unavailableWorkspaceId: null }).run(
            Router.replace(AppRoute, action.target).pipe(Command.asNoop),
          ),
          route,
        );
      }

      return syncActiveWorkspace(
        $.evolve({ unavailableWorkspaceId: null }),
        route,
      );
    },
    ReceivedListOutcome: ($, { outcome }) =>
      ListWorkspacesOutcome.match(outcome, {
        ListedWorkspaces: ({ page, append }) => {
          const nextWorkspaces = append
            ? mergeWorkspaces($.model.workspaces, page.items)
            : [...page.items];

          const step = $.evolve({
            loaded: true,
            loadFailed: false,
            loadingMore: false,
            workspaces: nextWorkspaces,
            isDone: page.isDone,
            continueCursor: page.isDone ? null : page.continueCursor,
          });

          const action = resolveRouteAction({
            workspaces: nextWorkspaces,
            route: $.props.route,
            lookingUpId: null,
          });

          if (action._tag === 'Lookup') {
            return syncActiveWorkspace(
              step
                .evolve({ lookingUpId: action.workspaceId })
                .run(issueLookupWorkspace(action.workspaceId)),
              $.props.route,
            );
          }

          if (action._tag === 'Redirect') {
            return syncActiveWorkspace(
              step.run(
                Router.replace(AppRoute, action.target).pipe(Command.asNoop),
              ),
              $.props.route,
            );
          }

          return syncActiveWorkspace(step, $.props.route);
        },
        ListFailed: () =>
          syncActiveWorkspace(
            $.evolve({ loaded: true, loadFailed: true, loadingMore: false }),
            $.props.route,
          ),
      }),
    ReceivedLookupOutcome: ($, { outcome }) =>
      LookupWorkspaceOutcome.match(outcome, {
        FoundWorkspace: ({ summary }) => {
          const step = $.evolve({
            loadFailed: false,
            lookingUpId: null,
            unavailableWorkspaceId: null,
            workspaces: mergeWorkspaces($.model.workspaces, [summary]),
          });

          const target = redirectTargetForWorkspace(summary, $.props.route);

          return syncActiveWorkspace(
            target === null
              ? step
              : step.run(Router.replace(AppRoute, target).pipe(Command.asNoop)),
            $.props.route,
          );
        },
        MissingWorkspace: ({ workspaceId }) =>
          syncActiveWorkspace(
            $.evolve({
              lookingUpId: null,
              unavailableWorkspaceId: workspaceId,
            }),
            $.props.route,
          ),
        LookupFailed: () =>
          syncActiveWorkspace(
            $.evolve({
              lookingUpId: null,
              loadFailed: true,
            }),
            $.props.route,
          ),
      }),
    CreatedFirstWorkspace: ($, { workspaceId, role }) =>
      $.evolve({ unavailableWorkspaceId: null })
        .run(
          Router.replace(AppRoute, routeForCreatedRole(workspaceId, role)).pipe(
            Command.asNoop,
          ),
        )
        .run(issueListWorkspaces(null, false)),
    SelectedWorkspace: ($, { workspaceId }) =>
      $.evolve({ unavailableWorkspaceId: null }).run(
        Router.push(
          AppRoute,
          routeWithWorkspace($.props.route, workspaceId),
        ).pipe(Command.asNoop),
      ),
    RequestedLoadMore: ($) => {
      if (
        $.model.isDone ||
        $.model.loadingMore ||
        $.model.continueCursor === null
      ) {
        return $.model;
      }

      return $.evolve({ loadingMore: true }).run(
        issueListWorkspaces($.model.continueCursor, true),
      );
    },
    ReloadWorkspaces: ($) =>
      syncActiveWorkspace(
        $.evolve({
          loaded: false,
          loadFailed: false,
          lookingUpId: null,
          unavailableWorkspaceId: null,
        }).run(issueListWorkspaces(null, false)),
        $.props.route,
      ),
    RelayLocale: ($, { locale }) =>
      $.emit(WorkspaceGateEvents.RequestedLocale({ locale })),
    RelayTheme: ($, { dark }) =>
      $.emit(WorkspaceGateEvents.ToggledTheme({ dark })),
    RelayDensity: ($, { compact }) =>
      $.emit(WorkspaceGateEvents.ToggledDensity({ compact })),
    RelaySignOut: ($) => $.emit(WorkspaceGateEvents.RequestedSignOut()),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (!model.loaded) {
      return h.div
        .class(sx(styles.centered))
        .children(t('Loading your workspaces…'));
    }

    if (model.loadFailed) {
      return PreviewErrorView(h, {
        title: t('Unable to load Fenforce'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Reload'),
          onPress: GateMessage.ReloadWorkspaces(),
        },
        secondaryAction: {
          label: t('Sign out'),
          onPress: GateMessage.RelaySignOut(),
        },
      });
    }

    return renderResolvedWorkspaces(h, model, h.props, h.slots.page);
  },
});
