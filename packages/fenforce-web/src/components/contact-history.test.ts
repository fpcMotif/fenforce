import { describe, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { isString } from '@sniptt/guards';
import { Effect, Layer, Option, Schema } from 'effect';
import { LoadContactHistoryCommand } from '../pages/objects/contact-detail-commands.ts';
import { ContactService } from '../services/contact-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { ContactHistory } from './contact-history.ts';

const AUDIT_ENTRY_2 = {
  _id: 'audit-2',
  contactId: 'contact-1',
  actorId: 'seller-secret',
  actorName: 'Jane Seller',
  timestamp: Date.parse('2026-11-21T00:00:00Z'),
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
    account: { restricted: true },
    lastName: 'Lin-Updated',
    email: null,
    revision: 2,
    deletedAt: null,
  },
};

const AUDIT_ENTRY_3 = {
  _id: 'audit-3',
  contactId: 'contact-1',
  actorId: 'manager-1',
  actorName: 'Sam Manager',
  timestamp: Date.parse('2026-11-22T00:00:00Z'),
  before: null,
  after: {
    account: {
      restricted: false,
      accountId: 'acc-1',
      accountName: 'Acme Corp',
    },
    lastName: 'Lin',
    email: null,
    revision: 3,
    deletedAt: 500,
  },
};

const nthMatch = (
  locator: ReturnType<typeof Locator.text>,
  index: number,
): ReturnType<typeof Locator.text> => ({
  description: `${locator.description}[${String(index)}]`,
  all: (root) => {
    const match = locator.all(root)[index];

    return match === undefined ? [] : [match];
  },
});

const CursorArgsSchema = Schema.Struct({
  paginationOpts: Schema.Struct({ cursor: Schema.NullOr(Schema.String) }),
});

describe('ContactHistory', () => {
  itEffect(
    'refreshes on re-expand, loads more with failure recovery, and protects restricted company labels',
    () => {
      let includeCreatedAndTrashed = false;
      let failLoadMore = true;

      const convex = ConvexClientService.makeMemory({
        query: (_name, args) => {
          const decoded = Option.getOrUndefined(
            Schema.decodeUnknownOption(CursorArgsSchema)(args),
          );

          const cursor = decoded?.paginationOpts.cursor ?? null;

          if (isString(cursor)) {
            return failLoadMore
              ? Effect.fail(new ConvexRpcError({ message: 'network blip' }))
              : Effect.succeed({
                  page: [AUDIT_ENTRY_3],
                  isDone: true,
                  continueCursor: 'done',
                });
          }

          return Effect.succeed({
            page: includeCreatedAndTrashed
              ? [AUDIT_ENTRY_3, AUDIT_ENTRY_2]
              : [AUDIT_ENTRY_2],
            isDone: false,
            continueCursor: 'cursor-1',
          });
        },
      });

      const layer = LoadContactHistoryCommand.layer.pipe(
        Layer.provideMerge(ContactService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
      );

      return Effect.gen(function* runContactHistoryCheck() {
        const play = yield* HtmlPlay.make(ContactHistory, {
          locale: 'en',
          workspaceId: 'ws-1',
          contactId: 'contact-1',
        });

        yield* play.expect(Locator.text('Revision 2')).toBeAbsent();

        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));

        yield* play.expect(Locator.text('Revision 2')).toExist();
        yield* play
          .expect(Locator.text('Nov 21, 2026 · Changed by: Jane Seller'))
          .toExist();

        yield* play.click(Locator.text('Before'));
        yield* play.expect(Locator.text('Acme Corp')).toExist();
        yield* play.expect(Locator.text('lin@acme.example')).toExist();

        yield* play.click(Locator.text('After'));
        yield* play.expect(Locator.text('Lin-Updated')).toExist();
        yield* play.expect(Locator.text('Restricted company')).toExist();
        yield* play.expect(Locator.text('seller-secret')).toBeAbsent();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more history' }),
        );
        yield* play
          .expect(Locator.text('Unable to load history. Try again.'))
          .toExist();
        yield* play.expect(Locator.text('Revision 2')).toExist();

        failLoadMore = false;
        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more history' }),
        );
        yield* play.expect(Locator.text('Revision 3')).toExist();
        yield* play.click(nthMatch(Locator.text('Before'), 1));
        yield* play.expect(Locator.text('Not created yet')).toExist();
        yield* play.click(nthMatch(Locator.text('After'), 1));
        yield* play.expect(Locator.text('Trashed')).toExist();

        includeCreatedAndTrashed = true;
        yield* play.click(HtmlLocator.role('button', { name: 'Hide history' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));
        yield* play
          .expect(Locator.text('Nov 22, 2026 · Changed by: Sam Manager'))
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
