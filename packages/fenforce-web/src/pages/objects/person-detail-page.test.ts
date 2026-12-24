// traits-ignore-file prefer-union-variant-guards: Test harness inspects route._tag directly in navigation assertions.
// traits-ignore-file represent-missing-lookups-explicitly: Test fixtures mirror Convex nullable contact record fields.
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
import { AccountService } from '../../services/account-service.ts';
import { ContactActivityService } from '../../services/contact-activity-service.ts';
import { ContactService } from '../../services/contact-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../../services/convex-client-service.ts';
import { AccountCommandsLayer } from './account-create-command.ts';
import {
  CreateContactNoteCommand,
  CreateContactTaskCommand,
} from './contact-activity-commands.ts';
import { ToggleContactTaskCommand } from './contact-activity-toggle-command.ts';
import { LoadContactHistoryCommand } from './contact-detail-commands.ts';
import { TrashContactCommand } from './contact-lifecycle-commands.ts';
import { ContactCommandsLayer } from './contact-mutation-commands.ts';
import { PersonDetailPage } from './person-detail-page.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const PersonDetailHarness = Html.component({
  name: 'PersonDetailHarness',
  props: Schema.Struct({
    route: AppRoute,
    personId: Schema.String,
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
    if (model.route._tag === 'People') {
      return h.div.children('PeopleRouteLoaded');
    }

    if (model.route._tag === 'PeopleTrash') {
      return h.div.children('PeopleTrashRouteLoaded');
    }

    if (model.route._tag === 'CompanyDetail') {
      return h.div.children(`CompanyDetail:${model.route.params.companyId}`);
    }

    return PersonDetailPage(h, {
      props: {
        locale: 'en',
        workspace: { workspaceId: 'ws-1', name: 'North Sales', role: 'seller' },
        personId: h.props.personId,
      },
    });
  },
});

const makeContactState = (
  revision: number,
  lastName: string,
  missing: boolean,
) =>
  missing
    ? null
    : {
        _id: 'contact-1',
        workspaceId: 'ws-1',
        accountId: 'acc-1',
        accountName: 'Acme Corp',
        lastName,
        email: 'lin@acme.example',
        revision,
        createdBy: 'seller-1',
        createdByName: 'Jane Seller',
        createdAt: Date.parse('2026-11-20T12:00:00Z'),
        updatedAt: Date.parse('2026-11-20T12:00:00Z'),
        deletedAt: null,
        permissions: { canUpdate: true, canTrash: true, canRestore: false },
      };

const createPersonDetailEnv = (
  options: {
    readonly contactId?: string;
    readonly missing?: boolean;
    readonly forbidden?: boolean;
    readonly mutationHandler?: (
      name: string,
      args: ConvexArgs,
      setTrashed: (next: boolean) => void,
    ) => Effect.Effect<Value, ConvexError<string>>;
  } = {},
) => {
  const targetId = options.contactId ?? 'contact-1';
  const url = `/object/person/${targetId}?workspace=ws-1`;
  const history = Router.memoryHistory(url);
  const mutations: { readonly name: string; readonly args: ConvexArgs }[] = [];
  let revision = 1;
  let lastName = 'Lin';
  let trashed = options.missing ?? false;
  const activities: Record<string, string | number | null>[] = [];

  const resolveQueryGuard = () => {
    if (options.forbidden === true) {
      return Effect.fail(new ConvexError('FORBIDDEN'));
    }

    if (targetId === 'bad-id') {
      return Effect.fail(
        new ConvexRpcError({
          message:
            'ArgumentValidationError: Invalid argument contactId for v.id',
        }),
      );
    }

    return null;
  };

  const resolveQuery = (name: string) => {
    const blocked = resolveQueryGuard();

    if (blocked !== null) {
      return blocked;
    }

    if (name === 'workspaceContacts:get') {
      return Effect.succeed(makeContactState(revision, lastName, trashed));
    }

    if (name === 'workspaceContacts:history') {
      return Effect.succeed({ page: [], isDone: true, continueCursor: 'done' });
    }

    if (name === 'contactActivities:list') {
      return Effect.succeed({
        page: activities,
        isDone: true,
        continueCursor: 'done',
      });
    }

    if (name === 'workspaceCompanies:list') {
      return Effect.succeed({
        page: [
          {
            _id: 'acc-1',
            workspaceId: 'ws-1',
            revision: 1,
            name: 'Acme Corp',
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
            createdAt: 100,
            updatedAt: 100,
            deletedAt: null,
            permissions: {
              canUpdate: true,
              canReassign: false,
              canTrash: true,
            },
          },
        ],
        isDone: true,
        continueCursor: 'done',
      });
    }

    return Effect.succeed(null);
  };

  const recordNoteMutation = (args: ConvexArgs) => {
    const id = `cact-${String(activities.length + 1)}`;

    activities.unshift({
      _id: id,
      workspaceId: 'ws-1',
      contactId: targetId,
      kind: 'note',
      title: null,
      dueDate: null,
      status: null,
      body: isString(args.body) ? args.body : '',
      createdBy: 'seller-1',
      createdByName: 'Jane Seller',
      createdAt: 100,
      updatedAt: 100,
    });

    return Effect.succeed(id);
  };

  const applyDefaultMutation = (name: string, args: ConvexArgs) => {
    if (name === 'contactActivities:createNote') {
      return recordNoteMutation(args);
    }

    if (name === 'contactLifecycle:trash') {
      trashed = true;

      return Effect.succeed({ revision: revision + 1, changed: true });
    }

    revision += 1;
    lastName = isString(args.lastName) ? args.lastName : lastName;

    return Effect.succeed({ revision });
  };

  const convex = ConvexClientService.makeMemory({
    query: resolveQuery,
    mutation: (name, args) => {
      mutations.push({ name, args });

      if (options.mutationHandler !== undefined) {
        return options.mutationHandler(name, args, (next) => {
          trashed = next;
        });
      }

      return applyDefaultMutation(name, args);
    },
  });

  const services = Layer.mergeAll(
    AccountService.layerLive,
    ContactService.layerLive,
    ContactActivityService.layerLive,
  ).pipe(Layer.provideMerge(convex.layer));

  const commands = Layer.mergeAll(
    AccountCommandsLayer,
    ContactCommandsLayer,
    LoadContactHistoryCommand.layer,
    TrashContactCommand.layer,
    CreateContactTaskCommand.layer,
    CreateContactNoteCommand.layer,
    ToggleContactTaskCommand.layer,
  );

  const layer = commands.pipe(
    Layer.provideMerge(services),
    Layer.provideMerge(Router.memory({ routes: AppRoute, url, history })),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return {
    targetId,
    mutations,
    convex,
    layer,
    bumpRevision: (next: number) => {
      revision = next;
    },
  };
};

describe('PersonDetailPage', () => {
  itEffect(
    'displays contact details, Account link, pinned edit revision, history, live notes, and moves to trash',
    () => {
      const staleEnv = createPersonDetailEnv({
        mutationHandler: (name) =>
          name === 'workspaceContacts:update'
            ? Effect.fail(new ConvexError('CONTACT_CHANGED'))
            : Effect.succeed({ revision: 2, changed: true }),
      });

      const liveEnv = createPersonDetailEnv();

      return Effect.gen(function* runDetailTests() {
        const stalePlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(staleEnv.layer));

        yield* stalePlay.expect(Locator.text('lin@acme.example')).toExist();

        yield* stalePlay.click(
          HtmlLocator.role('button', { name: 'Show history' }),
        );
        yield* stalePlay.expect(Locator.text('No history yet')).toExist();

        yield* stalePlay.click(
          HtmlLocator.role('button', { name: 'Edit person' }),
        );
        yield* stalePlay.type(HtmlLocator.label('Last name'), 'Draft Last');

        staleEnv.bumpRevision(2);
        yield* staleEnv.convex.notifyQueries();

        yield* stalePlay.click(
          HtmlLocator.role('button', { name: 'Save changes' }),
        );

        expect(staleEnv.mutations[0]?.args.expectedRevision).toBe(1);

        yield* stalePlay
          .expect(
            Locator.text(
              'This person changed while you were editing. Cancel and reopen it to load the latest version.',
            ),
          )
          .toExist();
        yield* stalePlay
          .expect(HtmlLocator.label('Last name'))
          .toHaveValue('Draft Last');

        const livePlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(liveEnv.layer));

        yield* livePlay.type(HtmlLocator.label('Note'), 'Called front desk');
        yield* livePlay.click(HtmlLocator.role('button', { name: 'Add note' }));
        yield* livePlay.expect(Locator.text('Called front desk')).toExist();

        yield* livePlay.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* livePlay.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );

        yield* livePlay
          .expect(Locator.text('PeopleTrashRouteLoaded'))
          .toExist();

        const navEnv = createPersonDetailEnv();

        const navPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(navEnv.layer));

        yield* navPlay.click(HtmlLocator.role('link', { name: 'Acme Corp' }));
        yield* navPlay.expect(Locator.text('CompanyDetail:acc-1')).toExist();
      }).pipe(Effect.scoped);
    },
  );

  itEffect(
    'renders safe unavailable states for malformed, forbidden, or missing person IDs',
    () => {
      const badEnv = createPersonDetailEnv({ contactId: 'bad-id' });
      const forbiddenEnv = createPersonDetailEnv({ forbidden: true });
      const missingEnv = createPersonDetailEnv({ missing: true });

      return Effect.gen(function* runSafeErrors() {
        const badPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'bad-id' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'bad-id',
        }).pipe(Effect.provide(badEnv.layer));

        yield* badPlay.expect(Locator.text('Person unavailable')).toExist();

        yield* badPlay.click(
          HtmlLocator.role('button', { name: 'Back to people' }),
        );
        yield* badPlay.expect(Locator.text('PeopleRouteLoaded')).toExist();

        const forbiddenPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(forbiddenEnv.layer));

        yield* forbiddenPlay.expect(Locator.text('Person not found')).toExist();

        const missingPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(missingEnv.layer));

        yield* missingPlay.expect(Locator.text('Person not found')).toExist();
      }).pipe(Effect.scoped);
    },
  );

  itEffect(
    'clears stale trash alerts on Cancel or Edit and surfaces concurrent removal alerts',
    () => {
      const alertOnlyEnv = createPersonDetailEnv({
        mutationHandler: () => Effect.fail(new ConvexError('CONTACT_CHANGED')),
      });

      const staleTrashEnv = createPersonDetailEnv({
        mutationHandler: (_name, _args, setTrashed) => {
          setTrashed(true);

          return Effect.fail(new ConvexError('CONTACT_CHANGED'));
        },
      });

      return Effect.gen(function* runStaleTrashTransitions() {
        const clearAlertPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(alertOnlyEnv.layer));

        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );
        yield* clearAlertPlay
          .expect(
            Locator.text(
              'This person changed. Cancel and try again with the latest version.',
            ),
          )
          .toExist();

        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Cancel' }),
        );
        yield* clearAlertPlay
          .expect(
            Locator.text(
              'This person changed. Cancel and try again with the latest version.',
            ),
          )
          .toBeAbsent();

        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );
        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Edit person' }),
        );
        yield* clearAlertPlay
          .expect(HtmlLocator.role('button', { name: 'Move to trash' }))
          .toBeAbsent();
        yield* clearAlertPlay.click(
          HtmlLocator.role('button', { name: 'Cancel' }),
        );
        yield* clearAlertPlay
          .expect(
            Locator.text(
              'This person changed. Cancel and try again with the latest version.',
            ),
          )
          .toBeAbsent();

        const trashPlay = yield* HtmlPlay.make(PersonDetailHarness, {
          route: AppRoute.PersonDetail({
            params: { personId: 'contact-1' },
            search: { workspace: 'ws-1' },
          }),
          personId: 'contact-1',
        }).pipe(Effect.provide(staleTrashEnv.layer));

        yield* trashPlay.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* trashPlay.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );

        yield* trashPlay
          .expect(Locator.text('PeopleTrashRouteLoaded'))
          .toBeAbsent();
        yield* trashPlay
          .expect(
            Locator.text(
              'This person changed. Cancel and try again with the latest version.',
            ),
          )
          .toExist();

        yield* staleTrashEnv.convex.notifyQueries();

        yield* trashPlay
          .expect(
            Locator.text(
              'This person changed before your move to trash was saved. Your request was not applied.',
            ),
          )
          .toExist();
      }).pipe(Effect.scoped);
    },
  );
});
