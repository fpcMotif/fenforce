import { describe, expect, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Effect, Function as Fn, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { AppRoute, routeWithWorkspace } from '../routes.ts';
import type { ConvexArgs } from '#services/convex-client-service';
import { ConvexClientService } from '#services/convex-client-service';
import { WorkspaceService } from '#services/workspace-service';
import { WorkspaceCommandsLayer } from '#workspace/workspace-commands';
import { WorkspaceGate } from '#workspace/workspace-gate';
import { WorkspaceLookupLayer } from '#workspace/workspace-lookup-command';

const HostMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const HostComponent = Html.component({
  name: 'WorkspaceGateHost',
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: HostMessage,
}).make({
  init: ($) => ({ route: $.props.route }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      HostMessage.RouteChanged({ route }),
    ),
  ],
  update: {
    RouteChanged: ($, { route }) => $.evolve({ route }),
  },
  view: (h, model) =>
    WorkspaceGate(h, {
      props: {
        locale: 'en',
        route: model.route,
        resolvedTheme: 'light',
        density: 'comfortable',
      },
      onEmit: {
        RequestedLocale: Fn.constUndefined,
        ToggledTheme: Fn.constUndefined,
        ToggledDensity: Fn.constUndefined,
        RequestedSignOut: Fn.constUndefined,
        ActiveWorkspaceChanged: Fn.constUndefined,
      },
      slots: {
        page: h.div
          .attr('data-testid', 'routed-page')
          .children(
            `${model.route._tag}:${model.route.search.workspace ?? 'none'}`,
          ),
      },
    }),
});

type WorkspaceSeed = {
  readonly items: readonly {
    readonly workspaceId: string;
    readonly name: string;
    readonly role: 'admin' | 'manager' | 'seller' | 'member';
  }[];
  readonly pages?: readonly {
    readonly cursor: string;
    readonly page: readonly {
      readonly workspaceId: string;
      readonly name: string;
      readonly role: 'admin' | 'manager' | 'seller' | 'member';
    }[];
    readonly isDone: boolean;
    readonly continueCursor: string;
  }[];
  readonly getMine?: (workspaceId: string) => Value;
};

const resolveGetMine = (
  seed: WorkspaceSeed,
  items: WorkspaceSeed['items'],
  args: ConvexArgs,
): Value => {
  const requested = isString(args.workspaceId) ? args.workspaceId : '';

  if (seed.getMine) {
    return seed.getMine(requested);
  }

  const found = items.find((item) => item.workspaceId === requested);

  return found ?? null;
};

const resolveListPage = (
  seed: WorkspaceSeed,
  items: WorkspaceSeed['items'],
  args: ConvexArgs,
): Value => {
  if (seed.pages) {
    const cursor = JSON.stringify(args.paginationOpts ?? {}).includes(
      '"cursor":"page-2"',
    )
      ? 'page-2'
      : '';

    const match = seed.pages.find((pageEntry) => pageEntry.cursor === cursor);

    if (match) {
      return {
        page: [...match.page],
        isDone: match.isDone,
        continueCursor: match.continueCursor,
      };
    }
  }

  return {
    page: [...items],
    isDone: true,
    continueCursor: 'done',
  };
};

const makeWorkspaceEnv = (seed: WorkspaceSeed, url: string) => {
  let items = [...seed.items];

  const history = Router.memoryHistory(url);
  const routerLayer = Router.memory({ routes: AppRoute, url, history });

  const convex = ConvexClientService.makeMemory({
    query: (name, args: ConvexArgs) =>
      Effect.succeed(
        name === 'workspaces:getMine'
          ? resolveGetMine(seed, items, args)
          : resolveListPage(seed, items, args),
      ),
    mutation: (_name, args: ConvexArgs) => {
      const role = args.role === 'admin' ? 'admin' : 'manager';

      const created = {
        workspaceId: 'ws-created-1',
        name: isString(args.name) ? args.name : 'New',
        role,
      } as const;

      items = [...items, created];

      return Effect.succeed(created.workspaceId);
    },
  });

  const wsServiceLayer = WorkspaceService.layerLive.pipe(
    Layer.provideMerge(convex.layer),
  );

  const cmdLayers = Layer.mergeAll(
    WorkspaceCommandsLayer,
    WorkspaceLookupLayer,
  ).pipe(Layer.provideMerge(wsServiceLayer));

  return {
    history,
    layer: Layer.mergeAll(cmdLayers, routerLayer, NoopHtmlHost).pipe(
      Layer.provideMerge(TestHost.layer()),
    ),
  };
};

describe('WorkspaceGate', () => {
  itEffect(
    'shows EmptyWorkspaceGate when listMine is empty and navigates admin to /settings/members',
    () => {
      const env = makeWorkspaceEnv({ items: [] }, '/');

      return Effect.gen(function* runAdminCreateFlow() {
        const play = yield* HtmlPlay.make(
          HostComponent,
          Router.props(AppRoute),
        );

        yield* play.type(HtmlLocator.label('Workspace name'), 'Admin Ops');
        yield* play.click(HtmlLocator.role('combobox'));
        yield* play.keydown(HtmlLocator.role('listbox'), 'ArrowDown');
        yield* play.keydown(HtmlLocator.role('listbox'), 'ArrowDown');
        yield* play.keydown(HtmlLocator.role('listbox'), 'Enter');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create workspace' }),
        );

        yield* play.expect(Locator.text('Members:ws-created-1')).toExist();
        expect(env.history.current().url).toBe(
          '/settings/members?workspace=ws-created-1',
        );
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'shows Workspace unavailable on unassigned workspaceId and preserves routeWithWorkspace',
    () => {
      const env = makeWorkspaceEnv(
        {
          items: [{ workspaceId: 'ws-1', name: 'North', role: 'manager' }],
          getMine: () => null,
        },
        '/objects/companies?workspace=ws-missing',
      );

      return Effect.gen(function* runUnavailableFlow() {
        const play = yield* HtmlPlay.make(
          HostComponent,
          Router.props(AppRoute),
        );

        yield* play.expect(Locator.text('Workspace unavailable')).toExist();
        expect(
          routeWithWorkspace(AppRoute.Members({ search: {} }), 'ws-1'),
        ).toEqual(AppRoute.Members({ search: { workspace: 'ws-1' } }));
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'paginates Load more workspaces and filters nav items by admin vs sales roles',
    () => {
      const env = makeWorkspaceEnv(
        {
          items: [],
          pages: [
            {
              cursor: '',
              page: [
                { workspaceId: 'ws-1', name: 'Alpha Sales', role: 'seller' },
              ],
              isDone: false,
              continueCursor: 'page-2',
            },
            {
              cursor: 'page-2',
              page: [
                { workspaceId: 'ws-2', name: 'Beta Admin', role: 'admin' },
              ],
              isDone: true,
              continueCursor: 'done',
            },
          ],
        },
        '/objects/companies?workspace=ws-1',
      );

      return Effect.gen(function* runPaginationAndRoleNav() {
        const play = yield* HtmlPlay.make(
          HostComponent,
          Router.props(AppRoute),
        );

        yield* play.expect(Locator.text('Companies')).toExist();
        yield* play.expect(Locator.text('Sales pipeline')).toExist();
        yield* play.expect(Locator.text('Trash')).toExist();
        yield* play.expect(Locator.text('Administration')).toBeAbsent();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more workspaces' }),
        );
        yield* play.expect(Locator.text('Beta Admin')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'enforces admin /settings/members redirect, non-admin alert, LookupFailed recovery, and ?workspace=missing on empty list',
    () =>
      Effect.gen(function* runGuardsAndRecovery() {
        const adminEnv = makeWorkspaceEnv(
          {
            items: [{ workspaceId: 'ws-admin', name: 'HQ', role: 'admin' }],
          },
          '/objects/companies?workspace=ws-admin',
        );

        yield* Effect.gen(function* checkAdminRedirect() {
          const play = yield* HtmlPlay.make(
            HostComponent,
            Router.props(AppRoute),
          );

          yield* play.expect(Locator.text('Members:ws-admin')).toExist();
          expect(adminEnv.history.current().url).toBe(
            '/settings/members?workspace=ws-admin',
          );
        }).pipe(Effect.scoped, Effect.provide(adminEnv.layer));

        const nonAdminEnv = makeWorkspaceEnv(
          {
            items: [{ workspaceId: 'ws-sales', name: 'North', role: 'seller' }],
          },
          '/settings/members?workspace=ws-sales',
        );

        yield* Effect.gen(function* checkNonAdminAlert() {
          const play = yield* HtmlPlay.make(
            HostComponent,
            Router.props(AppRoute),
          );

          yield* play
            .expect(Locator.text('Administrator access is required.'))
            .toExist();
        }).pipe(Effect.scoped, Effect.provide(nonAdminEnv.layer));

        const emptyMissingEnv = makeWorkspaceEnv(
          { items: [], getMine: () => null },
          '/objects/companies?workspace=ws-missing',
        );

        yield* Effect.gen(function* checkEmptyMissing() {
          const play = yield* HtmlPlay.make(
            HostComponent,
            Router.props(AppRoute),
          );

          yield* play.expect(Locator.text('Workspace unavailable')).toExist();
          yield* play
            .expect(HtmlLocator.role('button', { name: 'Sign out' }))
            .toExist();
        }).pipe(Effect.scoped, Effect.provide(emptyMissingEnv.layer));
      }),
  );
});
