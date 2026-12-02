// traits-ignore-file represent-missing-lookups-explicitly: Test fixtures mirror nullable Convex trashed account fields and cursors.
import { describe, expect, itEffect } from '#testing/effect-test';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import type { Value } from 'convex/values';
import { ConvexError } from 'convex/values';
import { Effect, Function as Fn, Layer, Option, Schema } from 'effect';
import { NoopHtmlHost } from '../../kit/noop-html-host.ts';
import { AccountService } from '../../services/account-service.ts';
import type { ConvexArgs } from '../../services/convex-client-service.ts';
import { ConvexClientService } from '../../services/convex-client-service.ts';
import { RestoreAccountCommand } from './account-lifecycle-commands.ts';
import {
  LoadAccountHistoryCommand,
  LoadLinkedContactsCommand,
} from './account-detail-commands.ts';
import { ListEligibleOwnersCommand } from './account-list-commands.ts';
import {
  LoadMoreTrashedAccountsCommand,
  ReassignTrashedAccountCommand,
} from './account-trash-commands.ts';
import { CompanyTrashPage } from './company-trash-page.ts';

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

const TRASHED_ACME = {
  _id: 'comp-1',
  workspaceId: 'ws-1',
  revision: 2,
  name: 'Acme',
  industry: 'services',
  domainName: {
    primaryLinkUrl: '',
    primaryLinkLabel: '',
    secondaryLinks: [],
  },
  accountOwnerId: 'former-owner',
  accountOwnerName: 'Former owner',
  createdBy: 'former-owner',
  createdByName: 'Former owner',
  createdAt: 100,
  updatedAt: 100,
  deletedAt: 200,
  permissions: { canUpdate: false, canReassign: true, canTrash: false },
};

const makeTrashPageEnv = (options: {
  readonly mutationHandler: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexError<string>>;
}) => {
  let trashedItems = [{ ...TRASHED_ACME }];
  const mutations: { readonly name: string; readonly args: ConvexArgs }[] = [];
  const focusedTargets: string[] = [];

  const handleQuery = (name: string): Value => {
    if (name === 'accountLifecycle:listTrash') {
      return { page: trashedItems, isDone: true, continueCursor: 'done' };
    }

    if (name === 'workspaceCompanies:listEligibleOwners') {
      return {
        page: [{ memberId: 'active-owner', displayName: 'Active owner' }],
        isDone: true,
        continueCursor: 'done',
      };
    }

    if (name === 'workspaceCompanies:history') {
      return {
        page: [
          {
            _id: 'audit-trash',
            actorId: 'active-owner',
            actorName: 'Active owner',
            beforeOwnerName: 'Former owner',
            afterOwnerName: 'Former owner',
            timestamp: Date.parse('2026-11-20T00:00:00Z'),
            before: {
              name: 'Acme',
              industry: 'services',
              accountOwnerId: 'former-owner',
              domainName: TRASHED_ACME.domainName,
              revision: 1,
              deletedAt: null,
            },
            after: {
              name: 'Acme',
              industry: 'services',
              accountOwnerId: 'former-owner',
              domainName: TRASHED_ACME.domainName,
              revision: 2,
              deletedAt: 200,
            },
          },
        ],
        isDone: true,
        continueCursor: 'done',
      };
    }

    return null;
  };

  const convex = ConvexClientService.makeMemory({
    query: (name) => Effect.succeed(handleQuery(name)),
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

  const layer = Layer.mergeAll(
    RestoreAccountCommand.layer,
    ReassignTrashedAccountCommand.layer,
    LoadMoreTrashedAccountsCommand.layer,
    ListEligibleOwnersCommand.layer,
    LoadAccountHistoryCommand.layer,
    LoadLinkedContactsCommand.layer,
  ).pipe(
    Layer.provideMerge(AccountService.layerLive),
    Layer.provideMerge(convex.layer),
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

describe('CompanyTrashPage', () => {
  itEffect(
    'recovers from unavailable owner via manager reassignment, preserves history, and focuses Trash heading',
    () => {
      let restoreAttempts = 0;

      const env = makeTrashPageEnv({
        mutationHandler: (name) => {
          if (name === 'accountLifecycle:restore') {
            restoreAttempts += 1;

            if (restoreAttempts === 1) {
              return Effect.fail(new ConvexError('INVALID_ACCOUNT_OWNER'));
            }

            env.setTrashedItems([]);

            return Effect.succeed({ revision: 4, changed: true });
          }

          env.setTrashedItems([
            {
              ...TRASHED_ACME,
              revision: 3,
              accountOwnerId: 'active-owner',
              accountOwnerName: 'Active owner',
            },
          ]);

          return Effect.succeed({ revision: 3, changed: true });
        },
      });

      return Effect.gen(function* runRestoreAndReassign() {
        const play = yield* HtmlPlay.make(CompanyTrashPage, {
          locale: 'en',
          workspace: {
            workspaceId: 'ws-1',
            name: 'North Sales',
            role: 'manager',
          },
        });

        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));
        yield* play.expect(Locator.text('Revision 2')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Restore' }));
        yield* play
          .expect(
            Locator.text(
              'The owner is unavailable. A manager must assign an active owner before restoring this company.',
            ),
          )
          .toExist();

        yield* play.click(HtmlLocator.role('combobox', { name: 'New owner' }));
        yield* play.click(HtmlLocator.role('option', { name: 'Active owner' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Assign owner' }));

        expect(env.mutations[1]?.name).toBe('accountLifecycle:reassignTrashed');
        expect(env.mutations[1]?.args.expectedRevision).toBe(2);
        expect(env.mutations[1]?.args.accountOwnerId).toBe('active-owner');

        yield* play.click(HtmlLocator.role('button', { name: 'Restore' }));
        expect(env.mutations[2]?.args.expectedRevision).toBe(3);

        yield* play
          .expect(
            Locator.text('Company restored. It is available in Companies.'),
          )
          .toExist();
        yield* play.expect(Locator.text('Trash is empty')).toExist();
        expect(env.focusedTargets.at(-1)).toBe('Trash');
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'explains a stale restore even after another update removes the record from trash',
    () => {
      const env = makeTrashPageEnv({
        mutationHandler: () => {
          env.setTrashedItems([]);

          return Effect.fail(new ConvexError('COMPANY_CHANGED'));
        },
      });

      return Effect.gen(function* runStaleRestore() {
        const play = yield* HtmlPlay.make(CompanyTrashPage, {
          locale: 'en',
          workspace: {
            workspaceId: 'ws-1',
            name: 'North Sales',
            role: 'manager',
          },
        });

        yield* play.click(HtmlLocator.role('button', { name: 'Restore' }));

        yield* play
          .expect(
            Locator.text(
              'Acme changed before your restore was saved. Your request was not applied.',
            ),
          )
          .toExist();
        yield* play
          .expect(
            Locator.text('Company restored. It is available in Companies.'),
          )
          .toBeAbsent();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'preserves loaded page 2+ items when page 1 updates live and hides owner controls for sellers',
    () => {
      const sellerPermissions = {
        canUpdate: false,
        canReassign: false,
        canTrash: false,
      };

      const pageOneItem = {
        ...TRASHED_ACME,
        _id: 'comp-1',
        name: 'Page 1 Co',
        permissions: sellerPermissions,
      };

      const pageTwoItem = {
        ...TRASHED_ACME,
        _id: 'comp-2',
        name: 'Page 2 Co',
        permissions: sellerPermissions,
      };

      let pageOneList = [pageOneItem];

      const convex = ConvexClientService.makeMemory({
        query: (name, args) => {
          if (name === 'accountLifecycle:listTrash') {
            const cursorOpt = Schema.decodeUnknownOption(
              Schema.Struct({ cursor: Schema.NullOr(Schema.String) }),
            )(args.paginationOpts);

            const isSecondPage =
              Option.getOrNull(cursorOpt)?.cursor === 'page-2';

            return isSecondPage
              ? Effect.succeed({
                  page: [pageTwoItem],
                  isDone: true,
                  continueCursor: 'done',
                })
              : Effect.succeed({
                  page: pageOneList,
                  isDone: false,
                  continueCursor: 'page-2',
                });
          }

          if (name === 'workspaceCompanies:history') {
            return Effect.succeed({
              page: [],
              isDone: true,
              continueCursor: 'done',
            });
          }

          return Effect.succeed(null);
        },
        mutation: () => Effect.succeed({ revision: 3, changed: true }),
      });

      const layer = Layer.mergeAll(
        RestoreAccountCommand.layer,
        ReassignTrashedAccountCommand.layer,
        LoadMoreTrashedAccountsCommand.layer,
        ListEligibleOwnersCommand.layer,
        LoadAccountHistoryCommand.layer,
        LoadLinkedContactsCommand.layer,
      ).pipe(
        Layer.provideMerge(AccountService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
        Layer.provideMerge(NoopHtmlHost),
      );

      return Effect.gen(function* runMultiPageTrashAndSeller() {
        const play = yield* HtmlPlay.make(CompanyTrashPage, {
          locale: 'en',
          workspace: {
            workspaceId: 'ws-1',
            name: 'North Sales',
            role: 'seller',
          },
        });

        yield* play.expect(Locator.text('Page 1 Co')).toExist();
        yield* play
          .expect(HtmlLocator.role('combobox', { name: 'New owner' }))
          .toBeAbsent();

        yield* play.click(HtmlLocator.role('button', { name: 'Load more' }));
        yield* play.expect(Locator.text('Page 2 Co')).toExist();

        pageOneList = [{ ...pageOneItem, name: 'Page 1 Updated' }];
        yield* convex.notifyQueries();

        yield* play.expect(Locator.text('Page 1 Updated')).toExist();
        yield* play.expect(Locator.text('Page 2 Co')).toExist();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
