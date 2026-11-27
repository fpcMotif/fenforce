import { describe, expect, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import { AccountCommandsLayer } from '../pages/objects/account-create-command.ts';
import { AccountService } from '../services/account-service.ts';
import type {
  ConvexArgs,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { CompanyForm } from './company-form.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  OnCreated: { companyId: Schema.String },
  OnCancelled: {},
  OnLoadMoreOwners: {},
});

const FormHarness = Html.component({
  name: 'FormHarness',
  props: Schema.Struct({
    canReassignOwner: Schema.Boolean,
    connected: Schema.Boolean,
  }),
  model: Schema.Struct({
    createdIds: Schema.Array(Schema.String),
    cancelCount: Schema.Finite,
    loadMoreOwnersCount: Schema.Finite,
  }),
  message: HarnessMessage,
}).make({
  init: () => ({ createdIds: [], cancelCount: 0, loadMoreOwnersCount: 0 }),
  update: {
    OnCreated: ($, { companyId }) =>
      $.evolve({ createdIds: [...$.model.createdIds, companyId] }),
    OnCancelled: ($) => $.evolve({ cancelCount: $.model.cancelCount + 1 }),
    OnLoadMoreOwners: ($) =>
      $.evolve({ loadMoreOwnersCount: $.model.loadMoreOwnersCount + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      CompanyForm(h, {
        props: {
          locale: 'en',
          workspaceId: 'ws-1',
          canReassignOwner: h.props.canReassignOwner,
          connected: h.props.connected,
          owners: [
            { memberId: 'owner-1', displayName: 'Olivia Owner' },
            { memberId: 'owner-2', displayName: 'Peter Partner' },
          ],
          ownersLoading: false,
          ownersCanLoadMore: true,
          ownersLoadingMore: false,
        },
        onEmit: {
          CreatedCompany: ({ companyId }) =>
            HarnessMessage.OnCreated({ companyId }),
          Cancelled: () => HarnessMessage.OnCancelled(),
          RequestedLoadMoreOwners: () => HarnessMessage.OnLoadMoreOwners(),
        },
      }),
      h.p
        .attr('data-testid', 'form-summary')
        .children(
          `created:${model.createdIds.join(',')}|cancelled:${String(model.cancelCount)}|owners:${String(model.loadMoreOwnersCount)}`,
        ),
    ),
});

const makeFormEnv = (
  options: {
    readonly mutationError?: ConvexError<string> | ConvexRpcError;
  } = {},
) => {
  const mutations: ConvexArgs[] = [];

  const convex = ConvexClientService.makeMemory({
    mutation: (_name, args) => {
      mutations.push(args);

      if (options.mutationError !== undefined) {
        return Effect.fail(options.mutationError);
      }

      return Effect.succeed('comp-created-1');
    },
  });

  const serviceLayer = AccountService.layerLive.pipe(
    Layer.provideMerge(convex.layer),
  );

  const layer = AccountCommandsLayer.pipe(
    Layer.provideMerge(serviceLayer),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return { mutations, layer };
};

describe('CompanyForm', () => {
  itEffect(
    'validates name and domain before mutating and submits valid manager creations',
    () => {
      const env = makeFormEnv();

      return Effect.gen(function* runManagerCreate() {
        const play = yield* HtmlPlay.make(FormHarness, {
          canReassignOwner: true,
          connected: true,
        });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Create company' }),
        );
        yield* play
          .expect(
            Locator.text('Enter a company name between 1 and 200 characters.'),
          )
          .toExist();
        expect(env.mutations).toHaveLength(0);

        yield* play.type(HtmlLocator.label('Name'), '  Acme Industrial  ');
        yield* play.type(HtmlLocator.label('Domain Name'), '192.168.1.1');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create company' }),
        );
        yield* play
          .expect(
            Locator.text('Enter a valid domain name such as example.com.'),
          )
          .toExist();
        expect(env.mutations).toHaveLength(0);

        yield* play.type(
          HtmlLocator.label('Domain Name'),
          'https://www.Acme.COM/contact',
        );
        yield* play.click(HtmlLocator.role('combobox', { name: 'Industry' }));
        yield* play.click(HtmlLocator.role('option', { name: 'Services' }));
        yield* play.click(
          HtmlLocator.role('combobox', { name: 'Account Owner' }),
        );
        yield* play.click(
          HtmlLocator.role('option', { name: 'Peter Partner' }),
        );

        yield* play.click(
          HtmlLocator.role('button', { name: 'Create company' }),
        );

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.name).toBe('Acme Industrial');
        expect(env.mutations[0]?.industry).toBe('services');
        expect(env.mutations[0]?.domainName).toBe('acme.com');
        expect(env.mutations[0]?.accountOwnerId).toBe('owner-2');
        yield* play
          .expect(Locator.text('created:comp-created-1|cancelled:0|owners:0'))
          .toExist();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more members' }),
        );
        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        yield* play
          .expect(Locator.text('created:comp-created-1|cancelled:1|owners:1'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'keeps owner read-only for sellers and preserves inputs on rejected writes',
    () => {
      const env = makeFormEnv({
        mutationError: new ConvexError('COMPANY_CHANGED'),
      });

      return Effect.gen(function* runSellerAndError() {
        const play = yield* HtmlPlay.make(FormHarness, {
          canReassignOwner: false,
          connected: false,
        });

        yield* play
          .expect(HtmlLocator.role('combobox', { name: 'Account Owner' }))
          .toBeAbsent();
        yield* play
          .expect(HtmlLocator.label('Account Owner'))
          .toHaveValue('You (default owner)');
        yield* play
          .expect(HtmlLocator.label('Account Owner'))
          .toHaveAttribute('readonly', '');

        yield* play.type(HtmlLocator.label('Name'), 'Acme Seller');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create company' }),
        );

        yield* play
          .expect(
            Locator.text(
              'This company changed while you were editing. Cancel and reopen it to load the latest version.',
            ),
          )
          .toExist();
        yield* play
          .expect(HtmlLocator.label('Name'))
          .toHaveValue('Acme Seller');
        yield* play
          .expect(Locator.text('created:|cancelled:0|owners:0'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
