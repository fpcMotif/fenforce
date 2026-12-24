import { describe, expect, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import { AccountCommandsLayer } from '../pages/objects/account-create-command.ts';
import { UpdateAccountCommand } from '../pages/objects/account-update-command.ts';
import { AccountService } from '../services/account-service.ts';
import type {
  ConvexArgs,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { CompanyForm } from './company-form.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  OnCreated: { companyId: Schema.String },
  OnUpdated: {},
  OnCancelled: {},
  OnLoadMoreOwners: {},
});

const FormHarness = Html.component({
  name: 'FormHarness',
  props: Schema.Struct({
    canReassignOwner: Schema.Boolean,
    connected: Schema.Boolean,
    mode: Schema.optional(Schema.Literals(['create', 'edit'])),
    expectedRevision: Schema.optional(Schema.Finite),
  }),
  model: Schema.Struct({
    createdIds: Schema.Array(Schema.String),
    updatedCount: Schema.Finite,
    cancelCount: Schema.Finite,
    loadMoreOwnersCount: Schema.Finite,
  }),
  message: HarnessMessage,
}).make({
  init: () => ({
    createdIds: [],
    updatedCount: 0,
    cancelCount: 0,
    loadMoreOwnersCount: 0,
  }),
  update: {
    OnCreated: ($, { companyId }) =>
      $.evolve({ createdIds: [...$.model.createdIds, companyId] }),
    OnUpdated: ($) => $.evolve({ updatedCount: $.model.updatedCount + 1 }),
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
          mode: h.props.mode,
          companyId: h.props.mode === 'edit' ? 'comp-1' : undefined,
          expectedRevision: h.props.expectedRevision,
          initialName: h.props.mode === 'edit' ? 'Original Co' : undefined,
          initialIndustry: h.props.mode === 'edit' ? 'services' : undefined,
          initialDomainName:
            h.props.mode === 'edit' ? 'original.example' : undefined,
          initialAccountOwnerId:
            h.props.mode === 'edit' ? 'owner-1' : undefined,
          currentOwnerName:
            h.props.mode === 'edit' ? 'Olivia Owner' : undefined,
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
          UpdatedCompany: () => HarnessMessage.OnUpdated(),
          Cancelled: () => HarnessMessage.OnCancelled(),
          RequestedLoadMoreOwners: () => HarnessMessage.OnLoadMoreOwners(),
        },
      }),
      h.p
        .attr('data-testid', 'form-summary')
        .children(
          `created:${model.createdIds.join(',')}|updated:${String(model.updatedCount)}|cancelled:${String(model.cancelCount)}|owners:${String(model.loadMoreOwnersCount)}`,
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

  const layer = Layer.mergeAll(
    AccountCommandsLayer,
    UpdateAccountCommand.layer,
  ).pipe(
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
          .expect(
            Locator.text(
              'created:comp-created-1|updated:0|cancelled:0|owners:0',
            ),
          )
          .toExist();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more members' }),
        );
        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        yield* play
          .expect(
            Locator.text(
              'created:comp-created-1|updated:0|cancelled:1|owners:1',
            ),
          )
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
          .expect(Locator.text('created:|updated:0|cancelled:0|owners:0'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'submits edit updates with pinned expectedRevision and displays read-only currentOwnerName',
    () => {
      const env = makeFormEnv();

      return Effect.gen(function* runEditSubmit() {
        const play = yield* HtmlPlay.make(FormHarness, {
          canReassignOwner: false,
          connected: true,
          mode: 'edit',
          expectedRevision: 4,
        });

        yield* play
          .expect(HtmlLocator.label('Account Owner'))
          .toHaveValue('Olivia Owner');
        yield* play
          .expect(HtmlLocator.label('Name'))
          .toHaveValue('Original Co');

        yield* play.type(HtmlLocator.label('Name'), 'Edited Co');
        yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.companyId).toBe('comp-1');
        expect(env.mutations[0]?.expectedRevision).toBe(4);
        expect(env.mutations[0]?.name).toBe('Edited Co');
        yield* play
          .expect(Locator.text('created:|updated:1|cancelled:0|owners:0'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'falls back to Selected owner for missing names, omits unchanged owner on edit, and maps INVALID_ACCOUNT_OWNER',
    () => {
      const env = makeFormEnv({
        mutationError: new ConvexError('INVALID_ACCOUNT_OWNER'),
      });

      const OutOfPageHarness = Html.component({
        name: 'OutOfPageHarness',
        props: Schema.Struct({}),
        model: Schema.Struct({}),
        message: HarnessMessage,
      }).make({
        init: () => ({}),
        update: {
          OnCreated: ($) => $.model,
          OnUpdated: ($) => $.model,
          OnCancelled: ($) => $.model,
          OnLoadMoreOwners: ($) => $.model,
        },
        view: (h) =>
          CompanyForm(h, {
            props: {
              locale: 'en',
              workspaceId: 'ws-1',
              canReassignOwner: true,
              connected: true,
              mode: 'edit',
              companyId: 'comp-1',
              expectedRevision: 5,
              initialName: 'Original Co',
              initialIndustry: 'services',
              initialDomainName: 'original.example',
              initialAccountOwnerId: 'owner-out-of-page',
              currentOwnerName: null,
              owners: [{ memberId: 'owner-2', displayName: 'Peter Partner' }],
              ownersLoading: false,
              ownersCanLoadMore: false,
              ownersLoadingMore: false,
            },
            onEmit: {
              CreatedCompany: ({ companyId }) =>
                HarnessMessage.OnCreated({ companyId }),
              UpdatedCompany: () => HarnessMessage.OnUpdated(),
              Cancelled: () => HarnessMessage.OnCancelled(),
              RequestedLoadMoreOwners: () => HarnessMessage.OnLoadMoreOwners(),
            },
          }),
      });

      return Effect.gen(function* runOwnerFallbackAndError() {
        const play = yield* HtmlPlay.make(OutOfPageHarness, {});

        yield* play.expect(Locator.text('Selected owner')).toExist();
        yield* play.expect(Locator.text('owner-out-of-page')).toBeAbsent();

        yield* play.type(HtmlLocator.label('Name'), 'Edited Name');
        yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));

        expect(env.mutations[0]?.accountOwnerId).toBeUndefined();

        yield* play.click(
          HtmlLocator.role('combobox', { name: 'Account Owner' }),
        );
        yield* play.click(
          HtmlLocator.role('option', { name: 'Peter Partner' }),
        );
        yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));

        expect(env.mutations[1]?.accountOwnerId).toBe('owner-2');
        yield* play
          .expect(
            Locator.text(
              'Unable to assign that owner. Choose an active workspace member.',
            ),
          )
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
