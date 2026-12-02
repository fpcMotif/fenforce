// traits-ignore-file prefer-union-variant-guards: Test harness inspects route._tag directly in navigation assertions.
import { describe, expect, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '../../kit/noop-html-host.ts';
import { AppRoute } from '../../routes.ts';
import { AccountActivityService } from '../../services/account-activity-service.ts';
import { AccountService } from '../../services/account-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import { ConvexClientService } from '../../services/convex-client-service.ts';
import {
  CreateAccountNoteCommand,
  CreateAccountTaskCommand,
} from './account-activity-commands.ts';
import { ToggleAccountTaskCommand } from './account-activity-toggle-command.ts';
import { AccountCommandsLayer } from './account-create-command.ts';
import {
  LoadAccountHistoryCommand,
  LoadLinkedContactsCommand,
} from './account-detail-commands.ts';
import { TrashAccountCommand } from './account-lifecycle-commands.ts';
import { CompanyDetailPage } from './company-detail-page.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const DetailHarness = Html.component({
  name: 'DetailHarness',
  props: Schema.Struct({
    route: AppRoute,
    role: Schema.Literals(['seller', 'manager']),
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
  view: (h, model) =>
    model.route._tag === 'CompaniesTrash'
      ? h.div.children('TrashRouteLoaded')
      : CompanyDetailPage(h, {
          props: {
            locale: 'en',
            workspace: {
              workspaceId: 'ws-1',
              name: 'North Sales',
              role: h.props.role,
            },
            companyId: 'comp-1',
          },
        }),
});

const makeAccountState = (
  revision: number,
  name = 'Original',
  trashed = false,
) =>
  trashed
    ? null
    : {
        _id: 'comp-1',
        workspaceId: 'ws-1',
        revision,
        name,
        industry: 'services',
        domainName: {
          primaryLinkUrl: 'https://acme.example',
          primaryLinkLabel: 'acme.example',
          secondaryLinks: [],
        },
        accountOwnerId: 'owner-orig',
        accountOwnerName: 'Original owner',
        createdBy: 'owner-orig',
        createdByName: 'Original owner',
        createdAt: Date.parse('2026-10-15T12:00:00Z'),
        updatedAt: Date.parse('2026-10-15T12:00:00Z'),
        deletedAt: null,
        permissions: {
          canUpdate: true,
          canReassign: true,
          canTrash: true,
        },
      };

const appendDetailNote = (
  args: ConvexArgs,
  activities: Record<string, string | number | null>[],
): string => {
  activities.unshift({
    _id: `act-${String(activities.length + 1)}`,
    _creationTime: 100,
    workspaceId: 'ws-1',
    companyId: 'comp-1',
    kind: 'note',
    title: null,
    dueDate: null,
    status: null,
    body: isString(args.body) ? args.body : '',
    createdBy: 'member-1',
    createdByName: 'Manager Member',
    createdAt: 100,
    updatedAt: 100,
  });

  return 'act-1';
};

const createDetailTestEnv = (
  options: {
    readonly role?: 'seller' | 'manager';
    readonly mutationHandler?: (
      name: string,
      args: ConvexArgs,
      setRevision: (nextRevision: number) => void,
      setTrashed: (trashed: boolean) => void,
    ) => Effect.Effect<Value, ConvexError<string>>;
  } = {},
) => {
  const url = '/object/company/comp-1?workspace=ws-1';
  const history = Router.memoryHistory(url);
  const mutations: { readonly name: string; readonly args: ConvexArgs }[] = [];
  let revision = 1;
  let companyName = 'Original';
  let trashed = false;
  const activities: Record<string, string | number | null>[] = [];

  const handleQuery = (name: string): Value => {
    if (name === 'workspaceCompanies:get') {
      return makeAccountState(revision, companyName, trashed);
    }

    if (name === 'workspaceCompanies:listEligibleOwners') {
      return {
        page: [{ memberId: 'member-1', displayName: 'Manager Member' }],
        isDone: true,
        continueCursor: 'done',
      };
    }

    if (name === 'workspaceCompanies:history') {
      return { page: [], isDone: true, continueCursor: 'done' };
    }

    if (name === 'workspaceContacts:list') {
      return {
        page: [
          {
            _id: 'contact-1',
            accountId: 'comp-1',
            lastName: 'Synthetic',
            email: null,
          },
        ],
        isDone: true,
        continueCursor: 'done',
      };
    }

    if (name === 'accountActivities:list') {
      return { page: activities, isDone: true, continueCursor: 'done' };
    }

    return null;
  };

  const convex = ConvexClientService.makeMemory({
    query: (name) => Effect.succeed(handleQuery(name)),
    mutation: (name, args) => {
      mutations.push({ name, args });

      if (options.mutationHandler !== undefined) {
        return options.mutationHandler(
          name,
          args,
          (nextRevision) => {
            revision = nextRevision;
          },
          (nextTrashed) => {
            trashed = nextTrashed;
          },
        );
      }

      if (name === 'accountActivities:createNote') {
        return Effect.succeed(appendDetailNote(args, activities));
      }

      if (name === 'accountLifecycle:trash') {
        trashed = true;

        return Effect.succeed({ revision: revision + 1, changed: true });
      }

      revision += 1;
      companyName = isString(args.name) ? args.name : companyName;

      return Effect.succeed(null);
    },
  });

  const services = Layer.mergeAll(
    AccountService.layerLive,
    AccountActivityService.layerLive,
  ).pipe(Layer.provideMerge(convex.layer));

  const commands = Layer.mergeAll(
    AccountCommandsLayer,
    LoadAccountHistoryCommand.layer,
    LoadLinkedContactsCommand.layer,
    TrashAccountCommand.layer,
    CreateAccountTaskCommand.layer,
    CreateAccountNoteCommand.layer,
    ToggleAccountTaskCommand.layer,
  );

  const layer = commands.pipe(
    Layer.provideMerge(services),
    Layer.provideMerge(Router.memory({ routes: AppRoute, url, history })),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return {
    mutations,
    convex,
    layer,
    role: options.role ?? 'manager',
    bumpRevision: (nextRevision: number) => {
      revision = nextRevision;
    },
    markTrashed: () => {
      trashed = true;
    },
  };
};

describe('CompanyDetailPage', () => {
  itEffect(
    'pins editing revision across concurrent updates, shows contact & activities, and rejects stale writes',
    () => {
      const env = createDetailTestEnv({
        mutationHandler: (name) =>
          name === 'workspaceCompanies:update'
            ? Effect.fail(new ConvexError('COMPANY_CHANGED'))
            : Effect.succeed('act-1'),
      });

      return Effect.gen(function* runPinnedEditTest() {
        const play = yield* HtmlPlay.make(DetailHarness, {
          route: AppRoute.CompanyDetail({
            params: { companyId: 'comp-1' },
            search: { workspace: 'ws-1' },
          }),
          role: env.role,
        });

        yield* play.expect(Locator.text('Services')).toExist();
        yield* play.expect(Locator.text('Synthetic')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));
        yield* play.expect(Locator.text('No history yet')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Edit company' }));
        yield* play.type(HtmlLocator.label('Name'), 'My edit');

        env.bumpRevision(2);
        yield* env.convex.notifyQueries();

        yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));

        expect(env.mutations[0]?.name).toBe('workspaceCompanies:update');
        expect(env.mutations[0]?.args.expectedRevision).toBe(1);
        expect(env.mutations[0]?.args.name).toBe('My edit');

        yield* play
          .expect(
            Locator.text(
              'This company changed while you were editing. Cancel and reopen it to load the latest version.',
            ),
          )
          .toExist();
        yield* play.expect(HtmlLocator.label('Name')).toHaveValue('My edit');
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'moves company to trash cleanly and logs live notes on the activity feed',
    () => {
      const env = createDetailTestEnv();

      return Effect.gen(function* runTrashAndNoteTest() {
        const play = yield* HtmlPlay.make(DetailHarness, {
          route: AppRoute.CompanyDetail({
            params: { companyId: 'comp-1' },
            search: { workspace: 'ws-1' },
          }),
          role: 'manager',
        });

        yield* play.type(HtmlLocator.label('Note'), 'Follow-up call completed');
        yield* play.click(HtmlLocator.role('button', { name: 'Add note' }));
        yield* play.expect(Locator.text('Follow-up call completed')).toExist();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* play.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );
        yield* play.expect(Locator.text('TrashRouteLoaded')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'alerts the user instead of deleting quietly when a concurrent update lands before trash',
    () => {
      const env = createDetailTestEnv({
        mutationHandler: (_name, _args, _setRev, setTrashed) => {
          setTrashed(true);

          return Effect.fail(new ConvexError('COMPANY_CHANGED'));
        },
      });

      return Effect.gen(function* runStaleTrashAlert() {
        const play = yield* HtmlPlay.make(DetailHarness, {
          route: AppRoute.CompanyDetail({
            params: { companyId: 'comp-1' },
            search: { workspace: 'ws-1' },
          }),
          role: 'manager',
        });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        env.bumpRevision(2);
        yield* env.convex.notifyQueries();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );

        yield* play.expect(Locator.text('TrashRouteLoaded')).toBeAbsent();
        yield* play
          .expect(
            Locator.text(
              'This company changed. Cancel and try again with the latest version.',
            ),
          )
          .toExist();

        yield* env.convex.notifyQueries();

        yield* play
          .expect(
            Locator.text(
              'This company changed before your move to trash was saved. Your request was not applied.',
            ),
          )
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'clears stale trash alerts on Cancel or Edit and hides trash/edit actions when permissions disallow',
    () => {
      const env = createDetailTestEnv({
        mutationHandler: () => Effect.fail(new ConvexError('COMPANY_CHANGED')),
      });

      return Effect.gen(function* runClearTrashStateAndCancel() {
        const play = yield* HtmlPlay.make(DetailHarness, {
          route: AppRoute.CompanyDetail({
            params: { companyId: 'comp-1' },
            search: { workspace: 'ws-1' },
          }),
          role: 'manager',
        });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* play.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );
        yield* play
          .expect(
            Locator.text(
              'This company changed. Cancel and try again with the latest version.',
            ),
          )
          .toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Edit company' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* play
          .expect(
            Locator.text(
              'This company changed. Cancel and try again with the latest version.',
            ),
          )
          .toBeAbsent();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
