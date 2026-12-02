// traits-ignore-file represent-missing-lookups-explicitly: Test fixtures mirror nullable Convex contact form props and initial account selection.
import { describe, expect, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Schema } from 'effect';
import { SelectedAccountSchema } from '../domain/account.ts';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import { AccountCommandsLayer } from '../pages/objects/account-create-command.ts';
import { ContactCommandsLayer } from '../pages/objects/contact-mutation-commands.ts';
import { AccountService } from '../services/account-service.ts';
import { ContactService } from '../services/contact-service.ts';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { ContactForm } from './contact-form.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  OnCreated: { contactId: Schema.String },
  OnUpdated: {},
  OnCancelled: {},
});

const FormHarness = Html.component({
  name: 'ContactFormHarness',
  props: Schema.Struct({
    connected: Schema.Boolean,
    mode: Schema.optional(Schema.Literals(['create', 'edit'])),
    expectedRevision: Schema.optional(Schema.Finite),
    initialAccount: Schema.optional(Schema.NullOr(SelectedAccountSchema)),
    initialLastName: Schema.optional(Schema.String),
    initialEmail: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({
    createdIds: Schema.Array(Schema.String),
    updatedCount: Schema.Finite,
    cancelCount: Schema.Finite,
  }),
  message: HarnessMessage,
}).make({
  init: () => ({
    createdIds: [],
    updatedCount: 0,
    cancelCount: 0,
  }),
  update: {
    OnCreated: ($, { contactId }) =>
      $.evolve({ createdIds: [...$.model.createdIds, contactId] }),
    OnUpdated: ($) => $.evolve({ updatedCount: $.model.updatedCount + 1 }),
    OnCancelled: ($) => $.evolve({ cancelCount: $.model.cancelCount + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      ContactForm(h, {
        props: {
          locale: 'en',
          workspaceId: 'ws-1',
          connected: h.props.connected,
          mode: h.props.mode,
          contactId: h.props.mode === 'edit' ? 'contact-1' : undefined,
          expectedRevision: h.props.expectedRevision,
          initialAccount: h.props.initialAccount,
          initialLastName: h.props.initialLastName,
          initialEmail: h.props.initialEmail,
        },
        onEmit: {
          CreatedContact: ({ contactId }) =>
            HarnessMessage.OnCreated({ contactId }),
          UpdatedContact: () => HarnessMessage.OnUpdated(),
          Cancelled: () => HarnessMessage.OnCancelled(),
        },
      }),
      h.p
        .attr('data-testid', 'contact-form-summary')
        .children(
          `created:${model.createdIds.join(',')}|updated:${String(model.updatedCount)}|cancelled:${String(model.cancelCount)}`,
        ),
    ),
});

const makeAccountOption = (id: string, name: string) => ({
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
  accountOwnerId: 'owner-1',
  accountOwnerName: 'Olivia Owner',
  createdBy: 'owner-1',
  createdByName: 'Olivia Owner',
  createdAt: 100,
  updatedAt: 100,
  deletedAt: null,
  permissions: { canUpdate: true, canReassign: true, canTrash: true },
});

const makeContactFormEnv = (
  options: {
    readonly mutationError?: ConvexError<string>;
  } = {},
) => {
  const mutations: ConvexArgs[] = [];

  const convex = ConvexClientService.makeMemory({
    query: (name) => {
      if (name === 'workspaceCompanies:list') {
        return Effect.succeed({
          page: [
            makeAccountOption('acc-1', 'Acme Corp'),
            makeAccountOption('acc-2', 'Beacon Labs'),
          ],
          isDone: true,
          continueCursor: 'done',
        });
      }

      return Effect.succeed({
        page: [],
        isDone: true,
        continueCursor: 'done',
      });
    },
    mutation: (_name, args) => {
      mutations.push(args);

      if (options.mutationError !== undefined) {
        return Effect.fail(options.mutationError);
      }

      return Effect.succeed('contact-created-1');
    },
  });

  const serviceLayer = Layer.mergeAll(
    AccountService.layerLive,
    ContactService.layerLive,
  ).pipe(Layer.provideMerge(convex.layer));

  const layer = Layer.mergeAll(AccountCommandsLayer, ContactCommandsLayer).pipe(
    Layer.provideMerge(serviceLayer),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return { mutations, layer };
};

describe('ContactForm', () => {
  itEffect(
    'validates required company, last name, and optional email on create',
    () => {
      const env = makeContactFormEnv();

      return Effect.gen(function* runCreateFlow() {
        const play = yield* HtmlPlay.make(FormHarness, { connected: true });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Create person' }),
        );
        yield* play.expect(Locator.text('Select a company.')).toExist();
        yield* play
          .expect(
            Locator.text('Enter a last name between 1 and 100 characters.'),
          )
          .toExist();

        expect(env.mutations).toHaveLength(0);

        yield* play.click(HtmlLocator.role('combobox', { name: 'Company' }));
        yield* play.click(HtmlLocator.role('option', { name: 'Acme Corp' }));
        yield* play.type(HtmlLocator.label('Last name'), '  Lin  ');
        yield* play.type(HtmlLocator.label('Email'), 'not an email');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create person' }),
        );

        yield* play
          .expect(Locator.text('Enter a valid email address or leave blank.'))
          .toExist();

        expect(env.mutations).toHaveLength(0);

        yield* play.type(HtmlLocator.label('Email'), '  lin@acme.example  ');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create person' }),
        );

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.accountId).toBe('acc-1');
        expect(env.mutations[0]?.lastName).toBe('Lin');
        expect(env.mutations[0]?.email).toBe('lin@acme.example');

        yield* play
          .expect(
            Locator.text('created:contact-created-1|updated:0|cancelled:0'),
          )
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'submits edit relinking with expectedRevision and preserves input on CONTACT_CHANGED and COMPANY_NOT_FOUND',
    () => {
      const relinkEnv = makeContactFormEnv();

      const conflictEnv = makeContactFormEnv({
        mutationError: new ConvexError('CONTACT_CHANGED'),
      });

      const missingCompanyEnv = makeContactFormEnv({
        mutationError: new ConvexError('COMPANY_NOT_FOUND'),
      });

      return Effect.gen(function* runEditAndErrors() {
        const editPlay = yield* HtmlPlay.make(FormHarness, {
          connected: true,
          mode: 'edit',
          expectedRevision: 4,
          initialAccount: { accountId: 'acc-1', accountName: 'Acme Corp' },
          initialLastName: 'Lin',
          initialEmail: 'lin@acme.example',
        }).pipe(Effect.provide(relinkEnv.layer));

        yield* editPlay.click(
          HtmlLocator.role('combobox', { name: 'Company' }),
        );
        yield* editPlay.click(
          HtmlLocator.role('option', { name: 'Beacon Labs' }),
        );
        yield* editPlay.type(HtmlLocator.label('Last name'), 'Chen');
        yield* editPlay.type(HtmlLocator.label('Email'), '');
        yield* editPlay.click(
          HtmlLocator.role('button', { name: 'Save changes' }),
        );

        expect(relinkEnv.mutations).toHaveLength(1);
        expect(relinkEnv.mutations[0]?.contactId).toBe('contact-1');
        expect(relinkEnv.mutations[0]?.expectedRevision).toBe(4);
        expect(relinkEnv.mutations[0]?.accountId).toBe('acc-2');
        expect(relinkEnv.mutations[0]?.lastName).toBe('Chen');
        expect(relinkEnv.mutations[0]?.email).toBeNull();

        const conflictPlay = yield* HtmlPlay.make(FormHarness, {
          connected: true,
          mode: 'edit',
          expectedRevision: 2,
          initialAccount: { accountId: 'acc-1', accountName: 'Acme Corp' },
          initialLastName: 'Lin',
          initialEmail: null,
        }).pipe(Effect.provide(conflictEnv.layer));

        yield* conflictPlay.type(
          HtmlLocator.label('Last name'),
          'Preserved Draft',
        );
        yield* conflictPlay.click(
          HtmlLocator.role('button', { name: 'Save changes' }),
        );

        yield* conflictPlay
          .expect(
            Locator.text(
              'This person changed while you were editing. Cancel and reopen it to load the latest version.',
            ),
          )
          .toExist();
        yield* conflictPlay
          .expect(HtmlLocator.label('Last name'))
          .toHaveValue('Preserved Draft');

        const companyMissingPlay = yield* HtmlPlay.make(FormHarness, {
          connected: true,
          mode: 'edit',
          expectedRevision: 2,
          initialAccount: { accountId: 'acc-1', accountName: 'Acme Corp' },
          initialLastName: 'Lin',
          initialEmail: null,
        }).pipe(Effect.provide(missingCompanyEnv.layer));

        yield* companyMissingPlay.type(
          HtmlLocator.label('Last name'),
          'Preserved Company Draft',
        );
        yield* companyMissingPlay.click(
          HtmlLocator.role('button', { name: 'Save changes' }),
        );

        yield* companyMissingPlay
          .expect(
            Locator.text(
              'That company is unavailable. Choose an accessible company.',
            ),
          )
          .toExist();
        yield* companyMissingPlay
          .expect(HtmlLocator.label('Last name'))
          .toHaveValue('Preserved Company Draft');

        const createMissingCompanyPlay = yield* HtmlPlay.make(FormHarness, {
          connected: true,
        }).pipe(Effect.provide(missingCompanyEnv.layer));

        yield* createMissingCompanyPlay.click(
          HtmlLocator.role('combobox', { name: 'Company' }),
        );
        yield* createMissingCompanyPlay.click(
          HtmlLocator.role('option', { name: 'Acme Corp' }),
        );
        yield* createMissingCompanyPlay.type(
          HtmlLocator.label('Last name'),
          'Create Draft',
        );
        yield* createMissingCompanyPlay.type(
          HtmlLocator.label('Email'),
          'draft@acme.example',
        );
        yield* createMissingCompanyPlay.click(
          HtmlLocator.role('button', { name: 'Create person' }),
        );

        yield* createMissingCompanyPlay
          .expect(
            Locator.text(
              'That company is unavailable. Choose an accessible company.',
            ),
          )
          .toExist();
        yield* createMissingCompanyPlay
          .expect(HtmlLocator.label('Last name'))
          .toHaveValue('Create Draft');
        yield* createMissingCompanyPlay
          .expect(HtmlLocator.label('Email'))
          .toHaveValue('draft@acme.example');
      }).pipe(Effect.scoped);
    },
  );
});
