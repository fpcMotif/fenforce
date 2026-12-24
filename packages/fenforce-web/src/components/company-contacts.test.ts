// traits-ignore-file prefer-union-variant-guards: Test harness inspects route._tag directly in navigation assertions.
import { describe, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer, Schema } from 'effect';
import { LoadLinkedContactsCommand } from '../pages/objects/account-detail-commands.ts';
import { AppRoute } from '../routes.ts';
import { AccountService } from '../services/account-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { CompanyContacts } from './company-contacts.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const ContactsHarness = Html.component({
  name: 'ContactsHarness',
  props: Schema.Struct({ route: AppRoute }),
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
    model.route._tag === 'PersonDetail'
      ? h.div.children(`Person:${model.route.params.personId}`)
      : CompanyContacts(h, {
          props: {
            locale: 'en',
            workspaceId: 'ws-1',
            companyId: 'comp-1',
          },
        }),
});

describe('CompanyContacts', () => {
  itEffect(
    'lists linked contact summaries and navigates to the person detail route',
    () => {
      const url = '/object/company/comp-1?workspace=ws-1';
      const history = Router.memoryHistory(url);

      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: [
              {
                _id: 'person-1',
                accountId: 'comp-1',
                lastName: 'Synthetic',
                email: 'synthetic@example.test',
              },
            ],
            isDone: true,
            continueCursor: 'done',
          }),
      });

      const layer = LoadLinkedContactsCommand.layer.pipe(
        Layer.provideMerge(AccountService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(Router.memory({ routes: AppRoute, url, history })),
        Layer.provideMerge(TestHost.layer()),
      );

      return Effect.gen(function* runContactsCheck() {
        const play = yield* HtmlPlay.make(
          ContactsHarness,
          Router.props(AppRoute),
        );

        yield* play.expect(Locator.text('Synthetic')).toExist();
        yield* play.expect(Locator.text('synthetic@example.test')).toExist();

        yield* play.click(HtmlLocator.role('link', { name: 'Synthetic' }));
        yield* play.expect(Locator.text('Person:person-1')).toExist();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
