// traits-ignore-file prefer-effect-array-helpers: Test virtual DOM helpers and assertions intentionally use plain JS arrays.
import { describe, expect, itEffect } from '#testing/effect-test';
import { Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { ConvexError } from 'convex/values';
import { Effect, Function as Fn, Layer, Option, Schema } from 'effect';
import { AppRoute } from '../../routes.ts';
import { ContactService } from '../../services/contact-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../../services/convex-client-service.ts';
import {
  LoadContactHistoryCommand,
  LoadMoreTrashedContactsCommand,
} from './contact-detail-commands.ts';
import { RestoreContactCommand } from './contact-lifecycle-commands.ts';
import { PeopleTrashPage } from './people-trash-page.ts';

const VirtualRefNodeSchema = Schema.Struct({
  tag: Schema.String,
  children: Schema.optional(
    Schema.Array(
      Schema.Struct({
        text: Schema.optional(Schema.String),
      }),
    ),
  ),
});

const readFocusedText = (element: Element): string => {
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

const TRASHED_LIN = {
  _id: 'contact-1',
  workspaceId: 'ws-1',
  accountId: 'acc-1',
  accountName: 'Acme Corp',
  lastName: 'Lin',
  email: 'lin@acme.example',
  revision: 2,
  createdBy: 'seller-1',
  createdByName: 'Jane Seller',
  createdAt: 100,
  updatedAt: 100,
  deletedAt: 200,
  permissions: { canUpdate: false, canTrash: false, canRestore: true },
};

const HarnessMessage = UiSchema.TaggedEnum({
  RouteChanged: { route: AppRoute },
});

const PeopleTrashHarness = Html.component({
  name: 'PeopleTrashHarness',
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
  view: (h, model) =>
    model.route._tag === 'People'
      ? h.div.children('PeopleRouteLoaded')
      : PeopleTrashPage(h, {
          props: {
            locale: 'en',
            workspace: {
              workspaceId: 'ws-1',
              name: 'North Sales',
              role: 'seller',
            },
          },
        }),
});

const TrashCursorArgsSchema = Schema.Struct({
  paginationOpts: Schema.Struct({ cursor: Schema.NullOr(Schema.String) }),
});

const makePeopleTrashEnv = (options: {
  readonly mutationHandler: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexError<string>>;
  readonly failTrashQuery?: boolean;
  readonly pageTwoItems?: readonly (typeof TRASHED_LIN)[];
}) => {
  const url = '/objects/people/trash?workspace=ws-1';
  const history = Router.memoryHistory(url);
  let trashedItems = [{ ...TRASHED_LIN }];
  const extraPage = [...(options.pageTwoItems ?? [])];
  const mutations: { readonly name: string; readonly args: ConvexArgs }[] = [];
  const focusedTargets: string[] = [];

  const resolveTrashPage = (
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexRpcError> => {
    if (options.failTrashQuery === true) {
      return Effect.fail(new ConvexRpcError({ message: 'offline' }));
    }

    const decoded = Option.getOrUndefined(
      Schema.decodeUnknownOption(TrashCursorArgsSchema)(args),
    );

    const cursor = decoded?.paginationOpts.cursor ?? null;

    if (isString(cursor)) {
      return Effect.succeed({
        page: extraPage,
        isDone: true,
        continueCursor: 'done',
      });
    }

    return Effect.succeed({
      page: trashedItems,
      isDone: extraPage.length === 0,
      continueCursor: extraPage.length === 0 ? 'done' : 'trash-page-2',
    });
  };

  const handleQuery = (
    name: string,
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexRpcError> => {
    if (name === 'contactLifecycle:listTrash') {
      return resolveTrashPage(args);
    }

    if (name === 'workspaceContacts:history') {
      return Effect.succeed({
        page: [
          {
            _id: 'audit-contact-1',
            contactId: 'contact-1',
            actorId: 'seller-1',
            actorName: 'Jane Seller',
            timestamp: Date.parse('2026-11-20T00:00:00Z'),
            before: {
              account: {
                restricted: false,
                accountId: 'acc-1',
                accountName: 'Acme Corp',
              },
              lastName: 'Lin',
              email: 'lin@acme.example',
              revision: 1,
              deletedAt: null,
            },
            after: {
              account: {
                restricted: false,
                accountId: 'acc-1',
                accountName: 'Acme Corp',
              },
              lastName: 'Lin',
              email: 'lin@acme.example',
              revision: 2,
              deletedAt: 200,
            },
          },
        ],
        isDone: true,
        continueCursor: 'done',
      });
    }

    return Effect.succeed(null);
  };

  const convex = ConvexClientService.makeMemory({
    query: (name, args) => handleQuery(name, args),
    mutation: (name, args) => {
      mutations.push({ name, args });

      return options.mutationHandler(name, args);
    },
  });

  const spyHost = Layer.succeed(Html.Host, {
    focus: (element) => {
      focusedTargets.push(readFocusedText(element));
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

  const commands = Layer.mergeAll(
    RestoreContactCommand.layer,
    LoadMoreTrashedContactsCommand.layer,
    LoadContactHistoryCommand.layer,
  );

  const layer = commands.pipe(
    Layer.provideMerge(ContactService.layerLive),
    Layer.provideMerge(convex.layer),
    Layer.provideMerge(Router.memory({ routes: AppRoute, url, history })),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(spyHost),
  );

  return {
    mutations,
    focusedTargets,
    convex,
    layer,
    setTrashedItems: (next: typeof trashedItems) => {
      trashedItems = [...next];
    },
  };
};

describe('PeopleTrashPage', () => {
  itEffect(
    'preserves relationship attribution and history, restores contacts, and focuses Trash heading',
    () => {
      const env = makePeopleTrashEnv({
        mutationHandler: () => {
          env.setTrashedItems([]);

          return Effect.succeed({ revision: 3, changed: true });
        },
      });

      return Effect.gen(function* runRestoreFlow() {
        const play = yield* HtmlPlay.make(PeopleTrashHarness, {
          route: AppRoute.PeopleTrash({ search: { workspace: 'ws-1' } }),
        });

        yield* play.expect(Locator.text('Lin')).toExist();
        yield* play.expect(Locator.text('Company: Acme Corp')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));
        yield* play.expect(Locator.text('Revision 2')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Restore' }));

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.name).toBe('contactLifecycle:restore');
        expect(env.mutations[0]?.args.expectedRevision).toBe(2);

        yield* play
          .expect(Locator.text('Person restored. It is available in People.'))
          .toExist();
        yield* play.expect(Locator.text('Trash is empty')).toExist();

        expect(env.focusedTargets.at(-1)).toBe('Trash');
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'surfaces a stale restore alert when another update mutates the trashed contact first',
    () => {
      const env = makePeopleTrashEnv({
        mutationHandler: () => {
          env.setTrashedItems([]);

          return Effect.fail(new ConvexError('CONTACT_CHANGED'));
        },
      });

      return Effect.gen(function* runStaleRestoreAlert() {
        const play = yield* HtmlPlay.make(PeopleTrashHarness, {
          route: AppRoute.PeopleTrash({ search: { workspace: 'ws-1' } }),
        });

        yield* play.click(HtmlLocator.role('button', { name: 'Restore' }));

        yield* play
          .expect(
            Locator.text(
              'This person changed before your restore was saved. Your request was not applied.',
            ),
          )
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'preserves loaded page 2+ items across live updates and renders load failure banner',
    () => {
      const pagedEnv = makePeopleTrashEnv({
        pageTwoItems: [{ ...TRASHED_LIN, _id: 'contact-2', lastName: 'Chen' }],
        mutationHandler: () => Effect.succeed({ revision: 3, changed: true }),
      });

      const failedEnv = makePeopleTrashEnv({
        failTrashQuery: true,
        mutationHandler: () => Effect.succeed({ revision: 3, changed: true }),
      });

      return Effect.gen(function* runPaginationAndFailure() {
        const play = yield* HtmlPlay.make(PeopleTrashHarness, {
          route: AppRoute.PeopleTrash({ search: { workspace: 'ws-1' } }),
        }).pipe(Effect.provide(pagedEnv.layer));

        yield* play.click(HtmlLocator.role('button', { name: 'Load more' }));
        yield* play.expect(Locator.text('Chen')).toExist();

        pagedEnv.setTrashedItems([{ ...TRASHED_LIN, lastName: 'Lin Updated' }]);
        yield* pagedEnv.convex.notifyQueries();

        yield* play.expect(Locator.text('Lin Updated')).toExist();
        yield* play.expect(Locator.text('Chen')).toExist();

        const failedPlay = yield* HtmlPlay.make(PeopleTrashHarness, {
          route: AppRoute.PeopleTrash({ search: { workspace: 'ws-1' } }),
        }).pipe(Effect.provide(failedEnv.layer));

        yield* failedPlay
          .expect(Locator.text('Unable to load trash. Try again.'))
          .toExist();
      }).pipe(Effect.scoped);
    },
  );
});
