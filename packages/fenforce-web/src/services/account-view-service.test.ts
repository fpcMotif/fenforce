import { describe, expect, itEffect } from '#testing/effect-test';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Option } from 'effect';
import {
  ACCOUNT_VIEW_PAGE_SIZE,
  DEFAULT_ACCOUNT_LIST_QUERY,
  toAccountViewConfiguration,
} from '../domain/account-query.ts';
import type { ConvexArgs } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';
import { AccountViewService } from './account-view-service.ts';

describe('AccountViewService', () => {
  itEffect('lists, saves, and removes saved views with revision checks', () =>
    Effect.gen(function* testViewCrud() {
      const queryCalls: { name: string; args: ConvexArgs }[] = [];
      const mutationCalls: { name: string; args: ConvexArgs }[] = [];

      const memory = ConvexClientService.makeMemory({
        query: (name, args) => {
          queryCalls.push({ name, args });

          return Effect.succeed({
            page: [
              {
                _id: 'view-1',
                name: 'Shared services',
                scope: 'workspace',
                revision: 3,
                configuration: {
                  columns: ['account.name'],
                  search: '',
                  filters: { industry: 'services' },
                  sort: { field: 'account.name', direction: 'asc' },
                },
              },
            ],
            isDone: true,
            continueCursor: 'done',
          });
        },
        mutation: (name, args) => {
          mutationCalls.push({ name, args });

          return Effect.succeed(
            name === 'accountViews:save' ? 'view-new' : null,
          );
        },
      });

      const layer = AccountViewService.layerLive.pipe(
        Layer.provideMerge(memory.layer),
      );

      yield* Effect.gen(function* runCrud() {
        const service = yield* AccountViewService;

        const listed = yield* service.list({
          workspaceId: 'ws-1',
          cursor: Option.none(),
        });

        const configuration = toAccountViewConfiguration({
          ...DEFAULT_ACCOUNT_LIST_QUERY,
          industry: 'services',
        });

        const createdViewId = yield* service.save({
          workspaceId: 'ws-1',
          name: '  Mine  ',
          scope: 'workspace',
          configuration,
        });

        yield* service.remove({
          workspaceId: 'ws-1',
          viewId: 'view-1',
          expectedRevision: 3,
        });

        expect(listed.items).toHaveLength(1);
        expect(createdViewId).toBe('view-new');
        expect(queryCalls[0]).toEqual({
          name: 'accountViews:list',
          args: {
            workspaceId: 'ws-1',
            paginationOpts: {
              numItems: ACCOUNT_VIEW_PAGE_SIZE,
              cursor: null,
            },
          },
        });
        expect(mutationCalls[0]).toEqual({
          name: 'accountViews:save',
          args: {
            workspaceId: 'ws-1',
            name: 'Mine',
            scope: 'workspace',
            configuration: {
              columns: [...configuration.columns],
              search: configuration.search,
              filters: { ...configuration.filters },
              sort: { ...configuration.sort },
            },
          },
        });
        expect(mutationCalls[1]).toEqual({
          name: 'accountViews:remove',
          args: {
            workspaceId: 'ws-1',
            viewId: 'view-1',
            expectedRevision: 3,
          },
        });
      }).pipe(Effect.provide(layer));
    }),
  );

  itEffect(
    'validates view names locally and maps Convex error codes on save and remove',
    () =>
      Effect.gen(function* testViewErrors() {
        let saveCalls = 0;

        const memory = ConvexClientService.makeMemory({
          mutation: (name) => {
            if (name === 'accountViews:save') {
              saveCalls += 1;

              return Effect.fail(new ConvexError('INVALID_VIEW_NAME'));
            }

            return Effect.fail(new ConvexError('REVISION_CONFLICT'));
          },
        });

        const layer = AccountViewService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runErrors() {
          const service = yield* AccountViewService;

          const configuration = toAccountViewConfiguration(
            DEFAULT_ACCOUNT_LIST_QUERY,
          );

          const emptyError = yield* Effect.flip(
            service.save({
              workspaceId: 'ws-1',
              name: '   ',
              scope: 'private',
              configuration,
            }),
          );

          expect(emptyError.code).toBe('INVALID_VIEW_NAME');
          expect(saveCalls).toBe(0);

          const serverError = yield* Effect.flip(
            service.save({
              workspaceId: 'ws-1',
              name: 'Valid name',
              scope: 'private',
              configuration,
            }),
          );

          const conflictError = yield* Effect.flip(
            service.remove({
              workspaceId: 'ws-1',
              viewId: 'view-1',
              expectedRevision: 1,
            }),
          );

          expect(serverError.code).toBe('INVALID_VIEW_NAME');
          expect(conflictError.code).toBe('REVISION_CONFLICT');
        }).pipe(Effect.provide(layer));
      }),
  );
});
