import { describe, expect, itEffect } from '#testing/effect-test';
import { Router } from '@effect/ui';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Effect, Layer, Option, Schema } from 'effect';
import { App, AppCommandsLayer } from './app.ts';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { AppRoute } from './routes.ts';
import { AccountActivityService } from '#services/account-activity-service';
import { AccountService } from '#services/account-service';
import { AccountViewService } from '#services/account-view-service';
import { AttemptStorage } from '#services/attempt-storage';
import { AuthSessionService } from '#services/auth-session-service';
import { ContactActivityService } from '#services/contact-activity-service';
import { ContactService } from '#services/contact-service';
import type { ConvexArgs } from '#services/convex-client-service';
import {
  ConvexClientService,
  ConvexRpcError,
} from '#services/convex-client-service';
import { LinguiService, makeTranslator } from '#i18n/lingui-service';
import type { SupportedLocale } from '#domain/locale';
import { SUPPORTED_LOCALES } from '#domain/locale';
import { ThemeModeService } from '#services/theme-mode-service';
import { WorkspaceService } from '#services/workspace-service';

const SEEDED_CREATED_AT = Date.parse('2026-10-15T12:00:00Z');

const SEEDED_ACCOUNTS = [
  {
    _id: 'acc-northwind',
    workspaceId: 'ws-sales',
    revision: 1,
    name: 'Northwind Industrial',
    industry: 'manufacturing',
    domainName: {
      primaryLinkUrl: 'https://northwind.example.com',
      primaryLinkLabel: 'northwind.example.com',
      secondaryLinks: [],
    },
    accountOwnerId: 'owner-1',
    accountOwnerName: 'Olivia Owner',
    createdBy: 'owner-1',
    createdByName: 'Olivia Owner',
    createdAt: SEEDED_CREATED_AT,
    updatedAt: SEEDED_CREATED_AT,
    deletedAt: null,
    permissions: { canUpdate: true, canReassign: true, canTrash: true },
  },
  {
    _id: 'acc-solaris',
    workspaceId: 'ws-sales',
    revision: 1,
    name: 'Solaris Precision',
    industry: 'services',
    domainName: {
      primaryLinkUrl: 'https://solaris.example.com',
      primaryLinkLabel: 'solaris.example.com',
      secondaryLinks: [],
    },
    accountOwnerId: 'owner-1',
    accountOwnerName: 'Olivia Owner',
    createdBy: 'owner-1',
    createdByName: 'Olivia Owner',
    createdAt: SEEDED_CREATED_AT,
    updatedAt: SEEDED_CREATED_AT,
    deletedAt: null,
    permissions: { canUpdate: true, canReassign: true, canTrash: true },
  },
];

const listSeededCompanies = (args: ConvexArgs): Value => {
  const search = isString(args.search) ? args.search.trim().toLowerCase() : '';

  const page =
    search === ''
      ? SEEDED_ACCOUNTS
      : SEEDED_ACCOUNTS.filter((account) =>
          account.name.toLowerCase().includes(search),
        );

  return {
    page,
    isDone: true,
    continueCursor: 'done',
  };
};

const EMPTY_LIST_PAGE: Value = {
  page: [],
  isDone: true,
  continueCursor: 'done',
};

const SEEDED_CONTACT = {
  _id: 'contact-lin',
  workspaceId: 'ws-sales',
  accountId: 'acc-northwind',
  accountName: 'Northwind Industrial',
  lastName: 'Lin',
  email: 'lin@northwind.example.com',
  revision: 1,
  createdBy: 'owner-1',
  createdByName: 'Olivia Owner',
  createdAt: SEEDED_CREATED_AT,
  updatedAt: SEEDED_CREATED_AT,
  deletedAt: null,
  permissions: { canUpdate: true, canTrash: true, canRestore: false },
};

const handleCompanyAppQuery = (
  name: string,
  args: ConvexArgs,
): Effect.Effect<Value, ConvexRpcError> => {
  if (name === 'workspaceCompanies:list') {
    return Effect.succeed(listSeededCompanies(args));
  }

  if (name === 'workspaceCompanies:get') {
    return Effect.succeed(SEEDED_ACCOUNTS[0] ?? null);
  }

  if (name === 'workspaceCompanies:listEligibleOwners') {
    return Effect.succeed({
      page: [{ memberId: 'owner-1', displayName: 'Olivia Owner' }],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (name === 'workspaceContacts:list') {
    return Effect.succeed({
      page: [SEEDED_CONTACT],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (name === 'workspaceContacts:get') {
    if (args.contactId === 'bad-id') {
      return Effect.fail(
        new ConvexRpcError({
          message:
            'ArgumentValidationError: Invalid argument contactId for v.id',
        }),
      );
    }

    return Effect.succeed(SEEDED_CONTACT);
  }

  return Effect.succeed(EMPTY_LIST_PAGE);
};

const handleAppQuery = (
  name: string,
  args: ConvexArgs,
): Effect.Effect<Value, ConvexRpcError> => {
  if (name === 'employeeIdentity:session') {
    return Effect.succeed({ userId: 'emp-1', expiresAt: 9_999_999_999 });
  }

  if (name === 'workspaces:listMine') {
    return Effect.succeed({
      page: [
        { workspaceId: 'ws-sales', name: 'North Sales', role: 'manager' },
        { workspaceId: 'ws-admin', name: 'HQ Admin', role: 'admin' },
      ],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (name === 'workspaces:getMine') {
    return Effect.succeed(
      args.workspaceId === 'ws-admin'
        ? { workspaceId: 'ws-admin', name: 'HQ Admin', role: 'admin' }
        : { workspaceId: 'ws-sales', name: 'North Sales', role: 'manager' },
    );
  }

  return handleCompanyAppQuery(name, args);
};

const handleAppMutation = (name: string): Value => {
  if (name === 'workspaceCompanies:create') {
    return 'comp-app-1';
  }

  if (name === 'workspaceContacts:create') {
    return 'contact-app-1';
  }

  if (name === 'accountViews:save') {
    return 'view-app-1';
  }

  return null;
};

const makeFullAppEnv = (url = '/objects/companies') => {
  const history = Router.memoryHistory(url);
  const routerLayer = Router.memory({ routes: AppRoute, url, history });

  const convex = ConvexClientService.makeMemory({
    initiallyConnected: true,
    action: (name): Effect.Effect<Value> =>
      Effect.succeed(
        name === 'auth:signIn' ? { tokens: { token: 'session-tok-1' } } : null,
      ),
    query: handleAppQuery,
    mutation: (name): Effect.Effect<Value> =>
      Effect.succeed(handleAppMutation(name)),
  });

  const coreServices = Layer.mergeAll(
    convex.layer,
    AttemptStorage.layerMemory(),
    LinguiService.makeLayer('en'),
    ThemeModeService.layerMemory,
    routerLayer,
    NoopHtmlHost,
  );

  const domainServices = Layer.mergeAll(
    AuthSessionService.layerLive,
    WorkspaceService.layerLive,
    AccountService.layerLive,
    AccountViewService.layerLive,
    AccountActivityService.layerLive,
    ContactService.layerLive,
    ContactActivityService.layerLive,
  ).pipe(Layer.provideMerge(coreServices));

  const layer = AppCommandsLayer.pipe(
    Layer.provideMerge(domainServices),
    Layer.provideMerge(TestHost.layer()),
  );

  return { convex, history, layer };
};

const HeadHtmlSchema = Schema.Struct({
  html: Schema.Struct({
    lang: Schema.optional(Schema.String),
    dir: Schema.optional(Schema.String),
  }),
});

const readHtmlHead = (headValue: { readonly title?: string | undefined }) =>
  Option.getOrUndefined(Schema.decodeUnknownOption(HeadHtmlSchema)(headValue));

describe('App root integration', () => {
  itEffect(
    'completes sign-in -> session gate -> workspace -> companies list & search -> New company dialog -> sign-out',
    () => {
      const env = makeFullAppEnv('/objects/companies');

      return Effect.gen(function* runFullFlow() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

        yield* play
          .expect(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          )
          .toExist();

        yield* play.click(
          HtmlLocator.role('button', {
            name: 'Continue with employee identity',
          }),
        );

        yield* play.expect(Locator.text('Northwind Industrial')).toExist();
        yield* play.expect(Locator.text('Oct 15, 2026')).toExist();

        yield* play.type(HtmlLocator.label('Search companies'), 'Solaris');
        yield* play.click(HtmlLocator.role('button', { name: 'Search' }));
        yield* play.expect(Locator.text('Solaris Precision')).toExist();
        yield* play.expect(Locator.text('Northwind Industrial')).toBeAbsent();

        yield* play.click(HtmlLocator.role('button', { name: 'New company' }));
        yield* play.expect(HtmlLocator.role('dialog')).toExist();
        yield* play.keydown(HtmlLocator.role('dialog'), 'Escape');
        yield* play.expect(HtmlLocator.role('dialog')).toBeAbsent();

        yield* play.click(HtmlLocator.role('switch', { name: 'Dark mode' }));
        yield* play
          .expect(HtmlLocator.role('switch', { name: 'Dark mode' }))
          .toHaveAttribute('aria-checked', 'true');

        yield* play.click(
          HtmlLocator.role('button', { name: 'Sales projects' }),
        );
        yield* play.expect(Locator.text('Deferred route')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Sign out' }));
        yield* play
          .expect(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          )
          .toExist();
        expect(env.convex.clearCacheCount()).toBeGreaterThanOrEqual(1);
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'switches to RTL Arabic and keeps FormatPreferences dates invariant across locales',
    () => {
      const env = makeFullAppEnv('/objects/companies?workspace=ws-sales');

      return Effect.gen(function* runRtlAndFormatTest() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

        yield* play.click(
          HtmlLocator.role('button', {
            name: 'Continue with employee identity',
          }),
        );
        yield* play.expect(Locator.text('Oct 15, 2026')).toExist();

        const localesToCheck: readonly SupportedLocale[] = [
          'zh-CN',
          'zh-TW',
          'pseudo-en',
          'ar-SA',
          'he-IL',
        ];

        let activeLocale: SupportedLocale = 'en';

        for (const nextLocale of localesToCheck) {
          const t = makeTranslator(activeLocale);

          const entry = SUPPORTED_LOCALES.find(
            (item) => item.code === nextLocale,
          );

          yield* play.click(
            HtmlLocator.role('combobox', { name: t('Language') }),
          );
          yield* play.click(Locator.text(entry?.label ?? nextLocale));
          expect(readHtmlHead(play.root.head())?.html.lang).toBe(nextLocale);
          activeLocale = nextLocale;
        }

        yield* play.expect(Locator.attr('dir', 'rtl')).toExist();
        yield* play.expect(Locator.text('Oct 15, 2026')).toExist();
        expect(readHtmlHead(play.root.head())?.html.dir).toBe('rtl');
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'loads lazy Members page for admin workspace and NotFound fallback',
    () => {
      const adminEnv = makeFullAppEnv('/settings/members?workspace=ws-admin');
      const notFoundEnv = makeFullAppEnv('/missing/path?workspace=ws-sales');

      return Effect.gen(function* runLazyRoutes() {
        yield* Effect.gen(function* runAdmin() {
          const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );
          yield* play
            .expect(Locator.text('Administration · ws-admin'))
            .toExist();
        }).pipe(Effect.scoped, Effect.provide(adminEnv.layer));

        yield* Effect.gen(function* runNotFound() {
          const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );
          yield* play.expect(Locator.text('Page not found')).toExist();
        }).pipe(Effect.scoped, Effect.provide(notFoundEnv.layer));
      });
    },
  );

  itEffect(
    'loads lazy Account detail and trash pages with dark mode tokens and localized labels',
    () => {
      const detailEnv = makeFullAppEnv(
        '/object/company/acc-northwind?workspace=ws-sales',
      );

      return Effect.gen(function* runDetailAndTrashLazyRoutes() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

        yield* play.click(
          HtmlLocator.role('button', {
            name: 'Continue with employee identity',
          }),
        );

        yield* play
          .expect(HtmlLocator.role('heading', { name: 'Northwind Industrial' }))
          .toExist();
        yield* play.expect(Locator.text('Activities')).toExist();

        yield* play.click(HtmlLocator.role('switch', { name: 'Dark mode' }));
        yield* play
          .expect(HtmlLocator.role('switch', { name: 'Dark mode' }))
          .toHaveAttribute('aria-checked', 'true');

        yield* play.click(HtmlLocator.role('combobox', { name: 'Language' }));
        yield* play.click(Locator.text('简体中文'));
        yield* play.expect(Locator.text('活动动态')).toExist();
        yield* play.expect(Locator.text('移至回收站')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: '回收站' }));
        yield* play.expect(Locator.text('回收站为空')).toExist();
      }).pipe(Effect.scoped, Effect.provide(detailEnv.layer));
    },
  );

  itEffect(
    'loads lazy People, PersonDetail, and PeopleTrash routes including safe malformed ID handling and RTL locale',
    () => {
      const peopleEnv = makeFullAppEnv('/objects/people?workspace=ws-sales');

      const badPersonEnv = makeFullAppEnv(
        '/object/person/bad-id?workspace=ws-sales',
      );

      const peopleTrashEnv = makeFullAppEnv(
        '/objects/people/trash?workspace=ws-sales',
      );

      return Effect.gen(function* runContactLazyRoutes() {
        yield* Effect.gen(function* runPeopleFlow() {
          const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );

          yield* play.expect(Locator.text('Lin')).toExist();

          yield* play.click(
            Locator.inside(
              Locator.tag('main'),
              HtmlLocator.role('button', { name: 'Trash' }),
            ),
          );
          yield* play
            .expect(Locator.text('Objects / People / Trash'))
            .toExist();
          yield* play.click(
            HtmlLocator.role('button', { name: 'Back to people' }),
          );
          yield* play.expect(Locator.text('Lin')).toExist();

          yield* play.click(Locator.text('Lin'));

          yield* play
            .expect(HtmlLocator.role('heading', { name: 'Lin' }))
            .toExist();
          yield* play.expect(Locator.text('Person details')).toExist();

          yield* play.click(
            HtmlLocator.role('link', { name: 'Northwind Industrial' }),
          );
          yield* play
            .expect(
              HtmlLocator.role('heading', { name: 'Northwind Industrial' }),
            )
            .toExist();
        }).pipe(Effect.scoped, Effect.provide(peopleEnv.layer));

        yield* Effect.gen(function* runPeopleTrashRtl() {
          const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );

          yield* play
            .expect(Locator.text('Objects / People / Trash'))
            .toExist();
          yield* play.expect(Locator.text('Trash is empty')).toExist();

          yield* play.click(HtmlLocator.role('combobox', { name: 'Language' }));
          yield* play.click(Locator.text('العربية'));

          yield* play
            .expect(Locator.text('العناصر / الأشخاص / سلة المهملات'))
            .toExist();
          yield* play
            .expect(HtmlLocator.role('heading', { name: 'سلة المهملات' }))
            .toExist();
        }).pipe(Effect.scoped, Effect.provide(peopleTrashEnv.layer));

        yield* Effect.gen(function* runMalformedPerson() {
          const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

          yield* play.click(
            HtmlLocator.role('button', {
              name: 'Continue with employee identity',
            }),
          );

          yield* play.expect(Locator.text('Person unavailable')).toExist();
        }).pipe(Effect.scoped, Effect.provide(badPersonEnv.layer));
      });
    },
  );
});
