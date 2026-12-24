import { describe, expect, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { ConvexError } from 'convex/values';
import {
  Deferred,
  Effect,
  Function as Fn,
  Layer,
  Option,
  Schema,
} from 'effect';
import type { AccountRecord, EligibleOwner } from '../../domain/account.ts';
import type { AccountViewRecord } from '../../domain/account-query.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
} from '../../domain/locale.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import { AppRoute } from '../../routes.ts';
import { AccountService } from '../../services/account-service.ts';
import { AccountViewService } from '../../services/account-view-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../../services/convex-client-service.ts';
import { AccountCommandsLayer } from './account-create-command.ts';
import { AccountViewCommandsLayer } from './account-view-mutation-commands.ts';
import { CompaniesPage } from './companies-page.ts';

const OCT_15_2026_MS = Date.parse('2026-10-15T12:00:00Z');

const FilterArgsSchema = Schema.Struct({
  industry: Schema.optional(Schema.NullOr(Schema.String)),
  ownerId: Schema.optional(Schema.String),
});

const SaveViewArgsSchema = Schema.Struct({
  name: Schema.String,
  scope: Schema.Literals(['private', 'workspace']),
  configuration: Schema.Struct({
    columns: Schema.Array(
      Schema.Literals(['account.name', 'account.owner', 'account.industry']),
    ),
    search: Schema.String,
    filters: Schema.Struct({
      industry: Schema.optional(
        Schema.NullOr(Schema.Literals(['services', 'manufacturing'])),
      ),
      ownerId: Schema.optional(Schema.String),
    }),
    sort: Schema.Struct({
      field: Schema.Literal('account.name'),
      direction: Schema.Literals(['asc', 'desc']),
    }),
  }),
});

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const CompaniesHarness = Html.component({
  name: 'CompaniesHarness',
  props: Schema.Struct({
    route: AppRoute,
    workspace: WorkspaceSummarySchema,
  }),
  model: Schema.Struct({ route: AppRoute }),
  message: HarnessMessage,
}).make({
  init: ($) => ({ route: $.props.route }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      HarnessMessage.RouteChanged({ route }),
    ),
  ],
  update: {
    RouteChanged: ($, { route }) => $.evolve({ route }),
  },
  view: (h, model) => {
    if (model.route._tag === 'CompanyDetail') {
      return h.div
        .attr('data-testid', 'company-detail-route')
        .children(
          `Detail:${model.route.params.companyId}?workspace=${model.route.search.workspace ?? ''}`,
        );
    }

    const search =
      model.route._tag === 'Companies'
        ? model.route.search
        : { workspace: h.props.workspace.workspaceId };

    return CompaniesPage(h, {
      key: h.props.workspace.workspaceId,
      props: {
        locale: 'en',
        workspace: h.props.workspace,
        search,
      },
    });
  },
});

const makeAccount = (
  id: string,
  name: string,
  overrides: {
    readonly industry?: 'services' | 'manufacturing' | null;
    readonly domainUrl?: string;
    readonly domainLabel?: string;
    readonly ownerId?: string | null;
    readonly ownerName?: string | null;
  } = {},
): AccountRecord => ({
  _id: id,
  workspaceId: 'ws-1',
  revision: 1,
  name,
  industry: overrides.industry === undefined ? 'services' : overrides.industry,
  domainName: {
    primaryLinkUrl: overrides.domainUrl ?? `${id}.example.com`,
    primaryLinkLabel: overrides.domainLabel ?? `${id}.example.com`,
    secondaryLinks: [],
  },
  accountOwnerId:
    overrides.ownerId === undefined ? 'owner-1' : overrides.ownerId,
  accountOwnerName:
    overrides.ownerName === undefined ? 'Olivia Owner' : overrides.ownerName,
  createdBy: 'owner-1',
  createdByName: 'Olivia Owner',
  createdAt: OCT_15_2026_MS,
  updatedAt: OCT_15_2026_MS,
  deletedAt: null,
  permissions: { canUpdate: true, canReassign: true, canTrash: true },
});

type MockConfig = {
  readonly url?: string;
  readonly priorUrl?: string;
  readonly role?: 'manager' | 'seller';
  readonly accounts?: readonly AccountRecord[];
  readonly views?: readonly AccountViewRecord[];
  readonly owners?: readonly EligibleOwner[];
  readonly queryList?: (
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexError<string> | ConvexRpcError>;
  readonly queryOwners?: (
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexError<string> | ConvexRpcError>;
  readonly queryViews?: (
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexError<string> | ConvexRpcError>;
  readonly removeViewHandler?: (
    args: ConvexArgs,
    views: AccountViewRecord[],
  ) => Effect.Effect<Value, ConvexError<string> | ConvexRpcError>;
};

const readPaginationCursor = (args: ConvexArgs): string | null => {
  const match = /"cursor":"(?<cursor>[^"]+)"/u.exec(
    JSON.stringify(args.paginationOpts ?? {}),
  );

  return match?.groups?.cursor ?? null;
};

type MutableViewFiltersValue = {
  industry?: 'services' | 'manufacturing' | null;
  ownerId?: string;
};

const toAccountValue = (account: AccountRecord): Value => ({
  ...account,
  domainName: {
    ...account.domainName,
    secondaryLinks: account.domainName.secondaryLinks.map((item) => ({
      ...item,
    })),
  },
});

const makeAccountPage = (
  accounts: readonly AccountRecord[],
  isDone = true,
  continueCursor = 'done',
): Value => ({
  page: accounts.map(toAccountValue),
  isDone,
  continueCursor,
});

const toViewValue = (view: AccountViewRecord): Value => {
  const filters: MutableViewFiltersValue = {};

  if (view.configuration.filters.industry !== undefined) {
    filters.industry = view.configuration.filters.industry;
  }

  if (view.configuration.filters.ownerId !== undefined) {
    filters.ownerId = view.configuration.filters.ownerId;
  }

  return {
    ...view,
    configuration: {
      columns: [...view.configuration.columns],
      search: view.configuration.search,
      filters,
      sort: { ...view.configuration.sort },
    },
  };
};

const decodeFilters = (value: Value | undefined) =>
  Option.getOrUndefined(Schema.decodeUnknownOption(FilterArgsSchema)(value));

const VirtualRefNodeSchema = Schema.Struct({
  tag: Schema.String,
  children: Schema.optional(
    Schema.Array(Schema.Struct({ text: Schema.optional(Schema.String) })),
  ),
});

const readFocusedLabel = (element: Element): string => {
  const domText = element.textContent?.trim() ?? '';

  if (domText !== '') {
    return domText;
  }

  const virtual = Option.getOrUndefined(
    Schema.decodeUnknownOption(VirtualRefNodeSchema)(element),
  );

  if (virtual === undefined) {
    return element.tagName;
  }

  const label = (virtual.children ?? [])
    .map((child) => child.text ?? '')
    .join(' ')
    .trim();

  return label === '' ? virtual.tag : label;
};

const makeSpyHostLayer = (focusedTargets: string[]) =>
  Layer.succeed(Html.Host, {
    focus: (element) => {
      focusedTargets.push(readFocusedLabel(element));
    },
    blur: Fn.constVoid,
    scrollIntoView: Fn.constVoid,
    measure: () => ({
      x: 0,
      y: 0,
      width: 120,
      height: 36,
      top: 0,
      right: 120,
      bottom: 36,
      left: 0,
    }),
    select: Fn.constVoid,
    requestSubmit: () => false,
    showPicker: () => false,
  });

const decodeSavedView = (
  viewId: string,
  args: ConvexArgs,
): Option.Option<AccountViewRecord> => {
  const decoded = Schema.decodeUnknownOption(SaveViewArgsSchema)(args);

  if (Option.isNone(decoded)) {
    return Option.none();
  }

  return Option.some({
    _id: viewId,
    name: decoded.value.name,
    scope: decoded.value.scope,
    revision: 1,
    configuration: decoded.value.configuration,
  });
};

const makeConvexTestEnv = (config: MockConfig = {}) => {
  const url = config.url ?? '/objects/companies?workspace=ws-1';
  const role = config.role ?? 'manager';
  const history = Router.memoryHistory(config.priorUrl ?? url);

  if (config.priorUrl !== undefined) {
    history.push(url, null);
  }

  const routerLayer = Router.memory({ routes: AppRoute, url, history });

  let accounts = [...(config.accounts ?? [])];
  let views = [...(config.views ?? [])];
  const owners = [...(config.owners ?? [])];

  const listCalls: ConvexArgs[] = [];
  const ownerCalls: ConvexArgs[] = [];
  const createCalls: ConvexArgs[] = [];
  const saveViewCalls: ConvexArgs[] = [];
  const removeViewCalls: ConvexArgs[] = [];
  const focusedTargets: string[] = [];

  const handleListQuery = (
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    listCalls.push(args);

    if (config.queryList === undefined) {
      return Effect.succeed(makeAccountPage(accounts));
    }

    return config.queryList(args);
  };

  const handleOwnersQuery = (
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    ownerCalls.push(args);

    if (config.queryOwners === undefined) {
      return Effect.succeed({
        page: owners,
        isDone: true,
        continueCursor: 'done',
      });
    }

    return config.queryOwners(args);
  };

  const handleViewsQuery = (
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    if (config.queryViews === undefined) {
      return Effect.succeed({
        page: views.map(toViewValue),
        isDone: true,
        continueCursor: 'done',
      });
    }

    return config.queryViews(args);
  };

  const handleQuery = (
    name: string,
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    if (name === 'workspaceCompanies:list') {
      return handleListQuery(args);
    }

    if (name === 'workspaceCompanies:listEligibleOwners') {
      return handleOwnersQuery(args);
    }

    if (name === 'accountViews:list') {
      return handleViewsQuery(args);
    }

    return Effect.succeed(null);
  };

  const handleSaveViewMutation = (args: ConvexArgs): Value => {
    saveViewCalls.push(args);
    const viewId = `view-saved-${String(saveViewCalls.length)}`;
    const parsed = decodeSavedView(viewId, args);

    if (Option.isSome(parsed)) {
      views = [...views, parsed.value];
    }

    return viewId;
  };

  const handleRemoveViewMutation = (
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    removeViewCalls.push(args);

    if (config.removeViewHandler !== undefined) {
      return config.removeViewHandler(args, views);
    }

    const targetId = isString(args.viewId) ? args.viewId : '';
    views = views.filter((item) => item._id !== targetId);

    return Effect.succeed(null);
  };

  const handleMutation = (
    name: string,
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexError<string> | ConvexRpcError> => {
    if (name === 'workspaceCompanies:create') {
      createCalls.push(args);
      const companyId = `comp-created-${String(createCalls.length)}`;
      const accountName = isString(args.name) ? args.name : 'Created';
      accounts = [...accounts, makeAccount(companyId, accountName)];

      return Effect.succeed(companyId);
    }

    if (name === 'accountViews:save') {
      return Effect.succeed(handleSaveViewMutation(args));
    }

    if (name === 'accountViews:remove') {
      return handleRemoveViewMutation(args);
    }

    return Effect.succeed(null);
  };

  const convex = ConvexClientService.makeMemory({
    query: handleQuery,
    mutation: handleMutation,
    initiallyConnected: true,
  });

  const serviceLayer = Layer.mergeAll(
    AccountService.layerLive,
    AccountViewService.layerLive,
  ).pipe(Layer.provideMerge(convex.layer));

  const commandsLayer = Layer.mergeAll(
    AccountCommandsLayer,
    AccountViewCommandsLayer,
  ).pipe(Layer.provideMerge(serviceLayer));

  return {
    history,
    listCalls,
    ownerCalls,
    createCalls,
    saveViewCalls,
    removeViewCalls,
    focusedTargets,
    setViews: (next: readonly AccountViewRecord[]) => {
      views = [...next];
    },
    workspace: { workspaceId: 'ws-1', name: 'North Sales', role } as const,
    layer: Layer.mergeAll(
      commandsLayer,
      routerLayer,
      makeSpyHostLayer(focusedTargets),
    ).pipe(Layer.provideMerge(TestHost.layer())),
  };
};

describe('CompaniesPage', () => {
  itEffect(
    'renders loading, empty, filtered-empty, and 25-per-page incremental load-more while preserving query',
    () =>
      Effect.gen(function* runListStatesTest() {
        const firstGate = yield* Deferred.make<Value>();

        const pageOne = Array.from({ length: 25 }, (_, index) =>
          makeAccount(`acc-${String(index + 1)}`, `Alpha ${String(index + 1)}`),
        );

        const pageTwo = [makeAccount('acc-26', 'Alpha 26')];

        let queryRound = 0;

        const env = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1&q=Alpha&industry=services&sort=desc',
          queryList: (args) => {
            queryRound += 1;

            if (queryRound === 1) {
              return Deferred.await(firstGate);
            }

            const cursor = readPaginationCursor(args);

            return Effect.succeed(
              cursor === 'cursor-2'
                ? makeAccountPage(pageTwo)
                : makeAccountPage(pageOne, false, 'cursor-2'),
            );
          },
        });

        yield* Effect.gen(function* driveStates() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: env.workspace,
          });

          yield* play.expect(Locator.text('Loading companies…')).toExist();

          yield* Deferred.succeed(
            firstGate,
            makeAccountPage(pageOne, false, 'cursor-2'),
          );
          yield* TestHost.settle;

          yield* play.expect(Locator.text('Filtered companies')).toExist();
          yield* play.expect(Locator.text('25 loaded')).toExist();
          yield* play.expect(Locator.text('Alpha 1')).toExist();
          yield* play.expect(Locator.text('Alpha 25')).toExist();
          yield* play
            .expect(
              Locator.text(
                formatIsoDate(
                  new Date(OCT_15_2026_MS),
                  DEFAULT_FORMAT_PREFERENCES,
                ),
              ),
            )
            .toExist();

          yield* play.click(HtmlLocator.role('button', { name: 'Load more' }));
          yield* play.expect(Locator.text('26 loaded')).toExist();
          yield* play.expect(Locator.text('Alpha 26')).toExist();

          const loadMoreArgs = env.listCalls.at(-1);
          expect(loadMoreArgs?.search).toBe('Alpha');
          expect(loadMoreArgs?.sortDirection).toBe('desc');
          expect(decodeFilters(loadMoreArgs?.filters)?.industry).toBe(
            'services',
          );
          expect(readPaginationCursor(loadMoreArgs ?? {})).toBe('cursor-2');
        }).pipe(Effect.scoped, Effect.provide(env.layer));

        const emptyEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1',
          accounts: [],
        });

        yield* Effect.gen(function* driveUnfilteredEmpty() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: emptyEnv.workspace,
          });

          yield* play.expect(Locator.text('No companies yet')).toExist();
        }).pipe(Effect.scoped, Effect.provide(emptyEnv.layer));

        const filteredEmptyEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1&q=missing',
          accounts: [],
        });

        yield* Effect.gen(function* driveFilteredEmpty() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: filteredEmptyEnv.workspace,
          });

          yield* play.expect(Locator.text('No companies match')).toExist();
        }).pipe(Effect.scoped, Effect.provide(filteredEmptyEnv.layer));
      }),
  );

  itEffect(
    'drives search, filters, sort, owner pagination, safe domain links, saved views CRUD, focus, and conflict handling',
    () =>
      Effect.gen(function* runManagerWorkflow() {
        const preloadedView: AccountViewRecord = {
          _id: 'view-1',
          name: 'Services A-Z',
          scope: 'private',
          revision: 3,
          configuration: {
            columns: ['account.name', 'account.industry', 'account.owner'],
            search: 'Acme',
            filters: { industry: 'services' },
            sort: { field: 'account.name', direction: 'asc' },
          },
        };

        const env = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1&q=Acme&industry=services&view=view-1',
          role: 'manager',
          accounts: [
            makeAccount('acc-1', 'Acme Logistics', {
              domainUrl: 'https://acme.example.com',
              domainLabel: 'acme.example.com',
            }),
            makeAccount('acc-2', 'Unsafe Domain Co', {
              industry: null,
              domainUrl: ['javascript', 'alert(1)'].join(':'),
              domainLabel: 'evil',
              ownerId: null,
              ownerName: null,
            }),
          ],
          views: [preloadedView],
          queryOwners: (args) => {
            const cursor = readPaginationCursor(args);

            return Effect.succeed(
              cursor === 'owners-2'
                ? {
                    page: [
                      { memberId: 'owner-2', displayName: 'Peter Partner' },
                    ],
                    isDone: true,
                    continueCursor: 'done',
                  }
                : {
                    page: [
                      { memberId: 'owner-1', displayName: 'Olivia Owner' },
                    ],
                    isDone: false,
                    continueCursor: 'owners-2',
                  },
            );
          },
          removeViewHandler: (args, currentViews) => {
            if (
              args.expectedRevision === 3 &&
              env.removeViewCalls.length === 1
            ) {
              return Effect.fail(new ConvexError('REVISION_CONFLICT'));
            }

            const viewIndex = currentViews.findIndex(
              (item) => item._id === args.viewId,
            );

            if (viewIndex !== -1) {
              currentViews.splice(viewIndex, 1);
            }

            return Effect.succeed(null);
          },
        });

        yield* Effect.gen(function* driveManager() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: env.workspace,
          });

          yield* play.expect(Locator.text('Acme Logistics')).toExist();
          yield* play
            .expect(HtmlLocator.role('link', { name: 'acme.example.com' }))
            .toHaveAttribute('href', 'https://acme.example.com/');
          yield* play
            .expect(HtmlLocator.role('link', { name: 'evil' }))
            .toBeAbsent();
          yield* play
            .expect(HtmlLocator.role('button', { name: 'Services A-Z' }))
            .toHaveAttribute('aria-current', 'true');

          yield* play.click(
            HtmlLocator.role('button', { name: 'Load more owners' }),
          );
          yield* play.click(
            HtmlLocator.role('combobox', { name: 'Filter by account owner' }),
          );
          yield* play.click(
            HtmlLocator.role('option', { name: 'Peter Partner' }),
          );

          expect(env.history.current().url).toContain('owner=owner-2');
          expect(env.history.current().url).not.toContain('view=view-1');

          yield* play.click(
            HtmlLocator.role('button', { name: 'Sort: Name A–Z' }),
          );
          expect(env.history.current().url).toContain('sort=desc');

          yield* play.type(HtmlLocator.label('Search companies'), 'Venture');
          yield* play.click(HtmlLocator.role('button', { name: 'Search' }));
          expect(env.history.current().url).toContain('q=Venture');
          yield* play.click(
            HtmlLocator.role('button', { name: 'Clear search' }),
          );
          expect(env.history.current().url).not.toContain('q=');

          yield* play.click(
            HtmlLocator.role('button', { name: 'Save current view' }),
          );
          yield* play.click(HtmlLocator.role('button', { name: 'Save view' }));
          yield* play
            .expect(Locator.text('Enter a view name of up to 100 characters.'))
            .toExist();

          yield* play.click(
            Locator.inside(
              HtmlLocator.role('form', { name: 'Save view' }),
              HtmlLocator.role('button', { name: 'Cancel' }),
            ),
          );
          yield* play
            .expect(HtmlLocator.role('form', { name: 'Save view' }))
            .toBeAbsent();
          expect(env.focusedTargets).toContain('Save current view');

          yield* play.click(
            HtmlLocator.role('button', { name: 'Save current view' }),
          );
          yield* play.type(HtmlLocator.label('View name'), 'Team Focus');
          yield* play.click(
            HtmlLocator.role('checkbox', { name: 'Share with workspace' }),
          );
          yield* play.click(HtmlLocator.role('button', { name: 'Save view' }));

          yield* play.expect(Locator.text('Team Focus')).toExist();
          yield* play.expect(Locator.text('Shared')).toExist();
          yield* play
            .expect(HtmlLocator.role('button', { name: 'Team Focus' }))
            .toHaveAttribute('aria-current', 'true');

          yield* play.click(
            HtmlLocator.role('button', { name: 'Delete view Services A-Z' }),
          );
          yield* play
            .expect(HtmlLocator.role('region', { name: 'Confirm delete view' }))
            .toExist();
          expect(env.focusedTargets.at(-1)).toBe('Cancel');

          yield* play.click(
            Locator.inside(
              HtmlLocator.role('region', { name: 'Confirm delete view' }),
              HtmlLocator.role('button', { name: 'Delete view' }),
            ),
          );
          yield* play
            .expect(Locator.text('This view changed. Cancel and try again.'))
            .toExist();

          env.setViews([
            { ...preloadedView, revision: 4 },
            {
              _id: 'view-saved-1',
              name: 'Team Focus',
              scope: 'workspace',
              revision: 1,
              configuration: preloadedView.configuration,
            },
          ]);

          yield* play.click(
            Locator.inside(
              HtmlLocator.role('region', { name: 'Confirm delete view' }),
              HtmlLocator.role('button', { name: 'Cancel' }),
            ),
          );
          yield* play.click(
            HtmlLocator.role('button', { name: 'Delete view Services A-Z' }),
          );
          yield* play.click(
            Locator.inside(
              HtmlLocator.role('region', { name: 'Confirm delete view' }),
              HtmlLocator.role('button', { name: 'Delete view' }),
            ),
          );
          yield* play
            .expect(HtmlLocator.role('button', { name: 'Services A-Z' }))
            .toBeAbsent();

          yield* play.click(
            HtmlLocator.role('button', { name: 'All companies' }),
          );
          expect(env.history.current().url).toBe(
            '/objects/companies?workspace=ws-1',
          );
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'enforces seller RBAC: hides owner filter, skips owner query, strips owner from shared views, and hides share/delete for shared views',
    () =>
      Effect.gen(function* runSellerRbacTest() {
        const sharedView: AccountViewRecord = {
          _id: 'view-shared',
          name: 'Shared Owners View',
          scope: 'workspace',
          revision: 1,
          configuration: {
            columns: ['account.name', 'account.industry', 'account.owner'],
            search: 'Solaris',
            filters: { industry: 'manufacturing', ownerId: 'owner-secret' },
            sort: { field: 'account.name', direction: 'desc' },
          },
        };

        const privateView: AccountViewRecord = {
          _id: 'view-private',
          name: 'My Private View',
          scope: 'private',
          revision: 1,
          configuration: {
            columns: ['account.name', 'account.industry', 'account.owner'],
            search: '',
            filters: {},
            sort: { field: 'account.name', direction: 'asc' },
          },
        };

        const env = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1&owner=owner-9',
          role: 'seller',
          accounts: [makeAccount('acc-1', 'Solaris Precision')],
          views: [sharedView, privateView],
        });

        yield* Effect.gen(function* driveSeller() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: env.workspace,
          });

          yield* play.expect(Locator.text('Solaris Precision')).toExist();
          expect(env.ownerCalls).toHaveLength(0);
          expect(env.listCalls[0]?.filters).toBeUndefined();

          yield* play
            .expect(
              HtmlLocator.role('combobox', { name: 'Filter by account owner' }),
            )
            .toBeAbsent();
          yield* play
            .expect(
              HtmlLocator.role('button', {
                name: 'Delete view Shared Owners View',
              }),
            )
            .toBeAbsent();
          yield* play
            .expect(
              HtmlLocator.role('button', {
                name: 'Delete view My Private View',
              }),
            )
            .toExist();

          yield* play.click(
            HtmlLocator.role('button', { name: 'Shared Owners View' }),
          );
          expect(env.history.current().url).toContain('q=Solaris');
          expect(env.history.current().url).not.toContain('owner=');
          expect(env.listCalls.at(-1)?.filters).toEqual({
            industry: 'manufacturing',
          });

          yield* play.click(
            HtmlLocator.role('button', { name: 'Save current view' }),
          );
          yield* play
            .expect(
              HtmlLocator.role('checkbox', { name: 'Share with workspace' }),
            )
            .toBeAbsent();
        }).pipe(Effect.scoped, Effect.provide(env.layer));
      }),
  );

  itEffect(
    'clears only unavailable owner filter (FORBIDDEN / ArgumentValidationError) while preserving other params, and preserves owner on unrelated error',
    () =>
      Effect.gen(function* runOwnerFallbackAndErrorTests() {
        const forbiddenUrl =
          '/objects/companies?workspace=ws-1&q=acme&industry=services&owner=owner-forbidden&sort=desc&view=view-1';

        const forbiddenEnv = makeConvexTestEnv({
          url: forbiddenUrl,
          queryList: (args) => {
            if (decodeFilters(args.filters)?.ownerId === 'owner-forbidden') {
              return Effect.fail(new ConvexError('FORBIDDEN'));
            }

            return Effect.succeed(
              makeAccountPage([
                makeAccount('acc-fallback', 'Fallback Accessible Co'),
              ]),
            );
          },
        });

        yield* Effect.gen(function* driveForbiddenFallback() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: forbiddenEnv.workspace,
          });

          yield* play
            .expect(HtmlLocator.role('status'))
            .toHaveText(
              'That owner filter is unavailable, so all companies are shown.',
            );
          yield* play.expect(Locator.text('Fallback Accessible Co')).toExist();
          yield* play.expect(HtmlLocator.role('alert')).toBeAbsent();
          expect(forbiddenEnv.history.current().url).toBe(
            '/objects/companies?workspace=ws-1&q=acme&industry=services&sort=desc&view=view-1',
          );

          yield* play.click(
            HtmlLocator.role('button', { name: 'Sort: Name Z–A' }),
          );
          yield* play.expect(HtmlLocator.role('status')).toBeAbsent();
        }).pipe(Effect.scoped, Effect.provide(forbiddenEnv.layer));

        const validationErrorEnv = makeConvexTestEnv({
          priorUrl: '/objects/companies?workspace=ws-1',
          url: '/objects/companies?workspace=ws-1&q=acme&owner=owner-stale',
          queryList: (args) => {
            if (decodeFilters(args.filters)?.ownerId === 'owner-stale') {
              return Effect.fail(
                new ConvexRpcError({
                  message: 'ArgumentValidationError: Invalid ownerId value',
                }),
              );
            }

            return Effect.succeed(
              makeAccountPage([
                makeAccount('acc-arg', 'Recovered From Validation Co'),
              ]),
            );
          },
        });

        yield* Effect.gen(function* driveArgFallback() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: validationErrorEnv.workspace,
          });

          yield* play
            .expect(Locator.text('Recovered From Validation Co'))
            .toExist();
          yield* play
            .expect(HtmlLocator.role('status'))
            .toHaveText(
              'That owner filter is unavailable, so all companies are shown.',
            );
          yield* play.expect(HtmlLocator.role('alert')).toBeAbsent();
          expect(validationErrorEnv.history.current().url).toBe(
            '/objects/companies?workspace=ws-1&q=acme',
          );

          validationErrorEnv.history.go(-1);
          yield* TestHost.settle;
          expect(validationErrorEnv.history.current().url).toBe(
            '/objects/companies?workspace=ws-1',
          );
          yield* play.expect(HtmlLocator.role('status')).toBeAbsent();
        }).pipe(Effect.scoped, Effect.provide(validationErrorEnv.layer));

        let failIndex = true;

        const indexErrorEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1&owner=owner-1',
          queryList: () =>
            failIndex
              ? Effect.fail(new ConvexError('ACCOUNT_QUERY_INDEX_NOT_READY'))
              : Effect.succeed(
                  makeAccountPage([
                    makeAccount('acc-retried', 'Retried Success Co'),
                  ]),
                ),
        });

        yield* Effect.gen(function* driveIndexError() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: indexErrorEnv.workspace,
          });

          yield* play.expect(HtmlLocator.role('alert')).toExist();
          yield* play
            .expect(Locator.text('Unable to load companies. Try again.'))
            .toExist();
          expect(indexErrorEnv.history.current().url).toContain(
            'owner=owner-1',
          );

          failIndex = false;
          yield* play.click(HtmlLocator.role('button', { name: 'Reload' }));
          yield* play.expect(Locator.text('Retried Success Co')).toExist();
        }).pipe(Effect.scoped, Effect.provide(indexErrorEnv.layer));
      }),
  );

  itEffect(
    'creates a new company via CompanyForm dialog and navigates to CompanyDetail on create or row click',
    () =>
      Effect.gen(function* runCreateAndNavigate() {
        const createEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1',
          accounts: [makeAccount('acc-existing', 'Existing Corp')],
          owners: [{ memberId: 'owner-1', displayName: 'Olivia Owner' }],
        });

        yield* Effect.gen(function* driveCreate() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: createEnv.workspace,
          });

          yield* play.click(
            HtmlLocator.role('button', { name: 'New company' }),
          );
          yield* play.expect(HtmlLocator.role('dialog')).toExist();
          yield* play.type(HtmlLocator.label('Name'), 'New Venture');
          yield* play.type(HtmlLocator.label('Domain Name'), 'newventure.com');
          yield* play.click(
            HtmlLocator.role('button', { name: 'Create company' }),
          );

          yield* play
            .expect(Locator.text('Detail:comp-created-1?workspace=ws-1'))
            .toExist();
          expect(createEnv.history.current().url).toBe(
            '/object/company/comp-created-1?workspace=ws-1',
          );
        }).pipe(Effect.scoped, Effect.provide(createEnv.layer));

        const linkEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1',
          accounts: [makeAccount('acc-row-9', 'Clickable Holdings')],
        });

        yield* Effect.gen(function* driveRowNavigation() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: linkEnv.workspace,
          });

          yield* play.click(
            HtmlLocator.role('link', { name: 'Clickable Holdings' }),
          );
          yield* play
            .expect(Locator.text('Detail:acc-row-9?workspace=ws-1'))
            .toExist();
          expect(linkEnv.history.current().url).toBe(
            '/object/company/acc-row-9?workspace=ws-1',
          );
        }).pipe(Effect.scoped, Effect.provide(linkEnv.layer));
      }),
  );

  itEffect(
    'clears stale pagination cursor during filter reload and renders saved-view load alert with reload recovery',
    () =>
      Effect.gen(function* runReloadRaceAndViewErrorTest() {
        const filterGate = yield* Deferred.make<Value>();
        let listAttempt = 0;

        const reloadEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1',
          queryList: () => {
            listAttempt += 1;

            if (listAttempt === 1) {
              return Effect.succeed(
                makeAccountPage(
                  [makeAccount('acc-p1', 'Alpha Page One')],
                  false,
                  'cursor-page-2',
                ),
              );
            }

            return Deferred.await(filterGate);
          },
        });

        yield* Effect.gen(function* driveReloadRace() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: reloadEnv.workspace,
          });

          yield* play
            .expect(HtmlLocator.role('button', { name: 'Load more' }))
            .toExist();

          yield* play.click(
            HtmlLocator.role('button', { name: 'Sort: Name A–Z' }),
          );
          yield* play.expect(Locator.text('Loading companies…')).toExist();
          yield* play
            .expect(HtmlLocator.role('button', { name: 'Load more' }))
            .toBeAbsent();

          yield* Deferred.succeed(
            filterGate,
            makeAccountPage([makeAccount('acc-z', 'Zeta Filtered')]),
          );
          yield* TestHost.settle;
          yield* play.expect(Locator.text('Zeta Filtered')).toExist();
        }).pipe(Effect.scoped, Effect.provide(reloadEnv.layer));

        let failViews = true;

        const recoveredView: AccountViewRecord = {
          _id: 'view-recovered',
          name: 'Recovered Saved View',
          scope: 'private',
          revision: 1,
          configuration: {
            columns: ['account.name', 'account.industry', 'account.owner'],
            search: '',
            filters: {},
            sort: { field: 'account.name', direction: 'asc' },
          },
        };

        const viewErrorEnv = makeConvexTestEnv({
          url: '/objects/companies?workspace=ws-1',
          accounts: [makeAccount('acc-ok', 'Normal Row')],
          queryViews: () =>
            failViews
              ? Effect.fail(new ConvexError('NETWORK_ERROR'))
              : Effect.succeed({
                  page: [toViewValue(recoveredView)],
                  isDone: true,
                  continueCursor: 'done',
                }),
        });

        yield* Effect.gen(function* driveViewsAlertRecovery() {
          const play = yield* HtmlPlay.make(CompaniesHarness, {
            ...(yield* Router.props(AppRoute)),
            workspace: viewErrorEnv.workspace,
          });

          yield* play.expect(Locator.text('Normal Row')).toExist();
          yield* play.expect(HtmlLocator.role('alert')).toExist();

          failViews = false;
          yield* play.click(HtmlLocator.role('button', { name: 'Reload' }));
          yield* play
            .expect(
              HtmlLocator.role('button', { name: 'Recovered Saved View' }),
            )
            .toExist();
          yield* play.expect(HtmlLocator.role('alert')).toBeAbsent();
        }).pipe(Effect.scoped, Effect.provide(viewErrorEnv.layer));
      }),
  );
});
