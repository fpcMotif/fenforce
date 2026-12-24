import { describe, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer } from 'effect';
import { LoadAccountHistoryCommand } from '../pages/objects/account-detail-commands.ts';
import { AccountService } from '../services/account-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { CompanyHistory } from './company-history.ts';

describe('CompanyHistory', () => {
  itEffect(
    'reveals actor names, revision numbers, and before/after values on expand',
    () => {
      const convex = ConvexClientService.makeMemory({
        query: () =>
          Effect.succeed({
            page: [
              {
                _id: 'audit-1',
                actorId: 'emp-secret-1',
                actorName: 'Jane Seller',
                beforeOwnerName: null,
                afterOwnerName: 'Jane Seller',
                timestamp: Date.parse('2026-11-20T00:00:00Z'),
                before: null,
                after: {
                  revision: 1,
                  name: 'Acme',
                  industry: 'services',
                  accountOwnerId: 'emp-secret-1',
                  domainName: {
                    primaryLinkLabel: 'example.test',
                    primaryLinkUrl: 'https://example.test',
                    secondaryLinks: [],
                  },
                  deletedAt: null,
                },
              },
            ],
            isDone: true,
            continueCursor: 'done',
          }),
      });

      const layer = LoadAccountHistoryCommand.layer.pipe(
        Layer.provideMerge(AccountService.layerLive),
        Layer.provideMerge(convex.layer),
        Layer.provideMerge(TestHost.layer()),
      );

      return Effect.gen(function* runHistoryCheck() {
        const play = yield* HtmlPlay.make(CompanyHistory, {
          locale: 'en',
          workspaceId: 'ws-1',
          companyId: 'comp-1',
        });

        yield* play.expect(Locator.text('Revision 1')).toBeAbsent();

        yield* play.click(HtmlLocator.role('button', { name: 'Show history' }));

        yield* play.expect(Locator.text('Revision 1')).toExist();
        yield* play
          .expect(Locator.text('Nov 20, 2026 · Changed by: Jane Seller'))
          .toExist();

        yield* play.click(Locator.text('Before'));
        yield* play.expect(Locator.text('Not created yet')).toExist();

        yield* play.click(Locator.text('After'));
        yield* play.expect(Locator.text('Acme')).toExist();
        yield* play.expect(Locator.text('Jane Seller')).toExist();
        yield* play.expect(Locator.text('emp-secret-1')).toBeAbsent();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
