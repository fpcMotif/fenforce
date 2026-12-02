// traits-ignore-file prefer-union-variant-guards: Test harness inspects route._tag directly in navigation assertions.
import { describe, expect, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '../../kit/noop-html-host.ts';
import { AppRoute } from '../../routes.ts';
import { AccountService } from '../../services/account-service.ts';
import { ContactService } from '../../services/contact-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../../services/convex-client-service.ts';
import { AccountCommandsLayer } from './account-create-command.ts';
import { ListContactsCommand } from './contact-list-commands.ts';
import { ContactCommandsLayer } from './contact-mutation-commands.ts';
import { PeoplePage } from './people-page.ts';

const CREATED_MS = Date.parse('2026-11-20T12:00:00Z');

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const PeopleHarness = Html.component({
  name: 'PeopleHarness',
  props: Schema.Struct({
    route: AppRoute,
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
    if (model.route._tag === 'PersonDetail') {
      return h.div.children(
        `PersonDetail:${model.route.params.personId}?workspace=${model.route.search.workspace ?? ''}`,
      );
    }

    if (model.route._tag === 'CompanyDetail') {
      return h.div.children(
        `CompanyDetail:${model.route.params.companyId}?workspace=${model.route.search.workspace ?? ''}`,
      );
    }

    if (model.route._tag === 'PeopleTrash') {
      return h.div.children('PeopleTrashLoaded');
    }

    const search =
      model.route._tag === 'People'
        ? model.route.search
        : { workspace: 'ws-1' };

    return PeoplePage(h, {
      props: {
        locale: 'en',
        workspace: { workspaceId: 'ws-1', name: 'North Sales', role: 'seller' },
        search,
      },
    });
  },
});

const makeAccountRow = (id: string, name: string) => ({
  _id: id,
  workspaceId: 'ws-1',
  revision: 1,
  name,
  industry: 'services',
  domainName: {
    primaryLinkUrl: 'https://acme.example',
    primaryLinkLabel: 'acme.example',
    secondaryLinks: [],
  },
  accountOwnerId: 'seller-1',
  accountOwnerName: 'Jane Seller',
  createdBy: 'seller-1',
  createdByName: 'Jane Seller',
  createdAt: CREATED_MS,
  updatedAt: CREATED_MS,
  deletedAt: null,
  permissions: { canUpdate: true, canReassign: false, canTrash: true },
});

const makeContactRow = (id: string, lastName: string, accountId: string) => ({
  _id: id,
  workspaceId: 'ws-1',
  accountId,
  accountName: accountId === 'acc-2' ? 'Beacon Labs' : 'Acme Corp',
  lastName,
  email: `${lastName.toLowerCase()}@example.test`,
  revision: 1,
  createdBy: 'seller-1',
  createdByName: 'Jane Seller',
  createdAt: CREATED_MS,
  updatedAt: CREATED_MS,
  deletedAt: null,
  permissions: { canUpdate: true, canTrash: true, canRestore: false },
});

const paginateFilteredContacts = (
  args: ConvexArgs,
  filtered: ReturnType<typeof makeContactRow>[],
) => {
  if (args.accountId !== undefined || args.paginationOpts === undefined) {
    return null;
  }

  const cursor = JSON.stringify(args.paginationOpts);
  const [firstRow, secondRow] = filtered;

  if (cursor.includes('"cursor":null') && filtered.length === 2) {
    return Effect.succeed({
      page: firstRow === undefined ? [] : [firstRow],
      isDone: false,
      continueCursor: 'page-2',
    });
  }

  if (cursor.includes('"cursor":"page-2"')) {
    return Effect.succeed({
      page: secondRow === undefined ? [] : [secondRow],
      isDone: true,
      continueCursor: 'done',
    });
  }

  return null;
};

const resolvePeopleQuery = (name: string, args: ConvexArgs) => {
  if (name === 'workspaceCompanies:list') {
    return Effect.succeed({
      page: [
        makeAccountRow('acc-1', 'Acme Corp'),
        makeAccountRow('acc-2', 'Beacon Labs'),
      ],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (args.accountId === 'acc-forbidden') {
    return Effect.fail(new ConvexError('COMPANY_NOT_FOUND'));
  }

  if (args.accountId === 'bad-id') {
    return Effect.fail(
      new ConvexRpcError({
        message: 'ArgumentValidationError: Invalid argument accountId for v.id',
      }),
    );
  }

  const rows = [
    makeContactRow('contact-1', 'Lin', 'acc-1'),
    makeContactRow('contact-2', 'Chen', 'acc-2'),
  ];

  const searchText = isString(args.search) ? args.search.toLowerCase() : '';

  const bySearch =
    searchText === ''
      ? rows
      : rows.filter((row) => row.lastName.toLowerCase().includes(searchText));

  const filtered = isString(args.accountId)
    ? bySearch.filter((row) => row.accountId === args.accountId)
    : bySearch;

  const paginated = paginateFilteredContacts(args, filtered);

  if (paginated !== null) {
    return paginated;
  }

  return Effect.succeed({
    page: filtered,
    isDone: true,
    continueCursor: 'done',
  });
};

const makePeopleEnv = (initialUrl: string) => {
  const history = Router.memoryHistory(initialUrl);
  const mutations: ConvexArgs[] = [];

  const convex = ConvexClientService.makeMemory({
    query: (name, args) => resolvePeopleQuery(name, args),
    mutation: (_name, args) => {
      mutations.push(args);

      return Effect.succeed('contact-new-1');
    },
  });

  const services = Layer.mergeAll(
    AccountService.layerLive,
    ContactService.layerLive,
  ).pipe(Layer.provideMerge(convex.layer));

  const commands = Layer.mergeAll(
    AccountCommandsLayer,
    ListContactsCommand.layer,
    ContactCommandsLayer,
  );

  const layer = commands.pipe(
    Layer.provideMerge(services),
    Layer.provideMerge(
      Router.memory({ routes: AppRoute, url: initialUrl, history }),
    ),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return { mutations, layer };
};

describe('PeoplePage', () => {
  itEffect(
    'paginates, filters by search and AccountPicker, creates new contacts, and links to detail/trash routes',
    () => {
      const env = makePeopleEnv('/objects/people?workspace=ws-1');

      return Effect.gen(function* runPeopleFlow() {
        const play = yield* HtmlPlay.make(PeopleHarness, {
          route: AppRoute.People({ search: { workspace: 'ws-1' } }),
        });

        yield* play.expect(Locator.text('Lin')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Load more' }));
        yield* play.expect(Locator.text('Chen')).toExist();

        yield* play.click(
          HtmlLocator.role('combobox', { name: 'Filter by company' }),
        );
        yield* play.click(HtmlLocator.role('option', { name: 'Beacon Labs' }));

        yield* play.expect(Locator.text('Chen')).toExist();
        yield* play.expect(Locator.text('Lin')).toBeAbsent();

        yield* play.type(HtmlLocator.label('Search people'), 'Lin');
        yield* play.click(HtmlLocator.role('button', { name: 'Search' }));

        yield* play.expect(Locator.text('No people match')).toExist();

        yield* play.type(HtmlLocator.label('Search people'), 'x'.repeat(101));
        yield* play.click(HtmlLocator.role('button', { name: 'Search' }));
        yield* play
          .expect(Locator.text('Enter a search of up to 100 characters.'))
          .toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
        yield* play.click(
          HtmlLocator.role('combobox', { name: 'Filter by company' }),
        );
        yield* play.click(
          HtmlLocator.role('option', { name: 'All companies' }),
        );

        yield* play.expect(Locator.text('Lin')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'New person' }));
        yield* play.click(HtmlLocator.role('combobox', { name: 'Company' }));
        yield* play.click(HtmlLocator.role('option', { name: 'Acme Corp' }));
        yield* play.type(HtmlLocator.label('Last name'), '  Tanaka  ');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create person' }),
        );

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.lastName).toBe('Tanaka');

        yield* play
          .expect(Locator.text('PersonDetail:contact-new-1?workspace=ws-1'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'hides records and allows recovery when ?account= is forbidden or malformed',
    () => {
      const env = makePeopleEnv(
        '/objects/people?workspace=ws-1&account=acc-forbidden',
      );

      const malformedEnv = makePeopleEnv(
        '/objects/people?workspace=ws-1&account=bad-id&q=Lin',
      );

      return Effect.gen(function* runForbiddenFilterFlow() {
        const play = yield* HtmlPlay.make(PeopleHarness, {
          route: AppRoute.People({
            search: { workspace: 'ws-1', account: 'acc-forbidden' },
          }),
        }).pipe(Effect.provide(env.layer));

        yield* play
          .expect(
            Locator.text(
              'That company filter is unavailable or invalid, so no people are shown.',
            ),
          )
          .toExist();
        yield* play.expect(Locator.text('Lin')).toBeAbsent();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Clear company filter' }),
        );

        yield* play.expect(Locator.text('Lin')).toExist();

        const malformedPlay = yield* HtmlPlay.make(PeopleHarness, {
          route: AppRoute.People({
            search: { workspace: 'ws-1', account: 'bad-id', q: 'Lin' },
          }),
        }).pipe(Effect.provide(malformedEnv.layer));

        yield* malformedPlay
          .expect(
            Locator.text(
              'That company filter is unavailable or invalid, so no people are shown.',
            ),
          )
          .toExist();
        yield* malformedPlay.expect(Locator.text('Lin')).toBeAbsent();
        yield* malformedPlay.click(
          HtmlLocator.role('button', { name: 'Clear company filter' }),
        );
        yield* malformedPlay.expect(Locator.text('Lin')).toExist();
        yield* malformedPlay.expect(Locator.text('Chen')).toBeAbsent();
      }).pipe(Effect.scoped);
    },
  );
});
