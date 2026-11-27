import { describe, expect, itEffect } from '#testing/effect-test';
import { Router } from '@effect/ui';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import type { Value } from 'convex/values';
import { Effect, Layer, Option, Schema } from 'effect';
import { App, AppCommandsLayer } from './app.ts';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { AppRoute } from './routes.ts';
import { AttemptStorage } from '#services/attempt-storage';
import { AuthSessionService } from '#services/auth-session-service';
import type { ConvexArgs } from '#services/convex-client-service';
import { ConvexClientService } from '#services/convex-client-service';
import { LinguiService, makeTranslator } from '#i18n/lingui-service';
import type { SupportedLocale } from '#domain/locale';
import { SUPPORTED_LOCALES } from '#domain/locale';
import { ThemeModeService } from '#services/theme-mode-service';
import { WorkspaceService } from '#services/workspace-service';

const makeFullAppEnv = (url = '/objects/companies') => {
  const history = Router.memoryHistory(url);
  const routerLayer = Router.memory({ routes: AppRoute, url, history });

  const convex = ConvexClientService.makeMemory({
    initiallyConnected: true,
    action: (name): Effect.Effect<Value> => {
      if (name === 'auth:signIn') {
        return Effect.succeed({ tokens: { token: 'session-tok-1' } });
      }

      return Effect.succeed(null);
    },
    query: (name, args: ConvexArgs): Effect.Effect<Value> => {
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

      return Effect.succeed(null);
    },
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
    'completes sign-in -> session gate -> workspace -> companies proof -> token dialog -> sign-out',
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
        yield* play.expect(Locator.text('$185,000')).toExist();
        yield* play.expect(Locator.text('Oct 15, 2026')).toExist();

        yield* play.type(HtmlLocator.label('Search companies'), 'Solaris');
        yield* play.expect(Locator.text('Solaris Precision')).toExist();
        yield* play.expect(Locator.text('Northwind Industrial')).toBeAbsent();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Inspect tokens' }),
        );
        yield* play.expect(HtmlLocator.role('dialog')).toExist();
        yield* play.keydown(HtmlLocator.role('dialog'), 'Escape');
        yield* play.expect(HtmlLocator.role('dialog')).toBeAbsent();

        yield* play.click(HtmlLocator.role('switch', { name: 'Dark mode' }));
        yield* play
          .expect(HtmlLocator.role('switch', { name: 'Dark mode' }))
          .toHaveAttribute('aria-checked', 'true');

        yield* play.click(HtmlLocator.role('button', { name: 'People' }));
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
    'switches to RTL Arabic and keeps FormatPreferences currency and dates invariant',
    () => {
      const env = makeFullAppEnv('/objects/companies?workspace=ws-sales');

      return Effect.gen(function* runRtlAndFormatTest() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute));

        yield* play.click(
          HtmlLocator.role('button', {
            name: 'Continue with employee identity',
          }),
        );
        yield* play.expect(Locator.text('$185,000')).toExist();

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
        yield* play.expect(Locator.text('$185,000')).toExist();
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
});
