import { describe, expect, itEffect } from '#testing/effect-test';
import { isNonEmptyString } from '@sniptt/guards';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Option, Schema } from 'effect';
import {
  ACCOUNT_OWNERS_PAGE_SIZE,
  ACCOUNT_PAGE_SIZE,
} from '../domain/account.ts';
import { DEFAULT_ACCOUNT_LIST_QUERY } from '../domain/account-query.ts';
import type { ConvexArgs } from './convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from './convex-client-service.ts';
import { AccountService } from './account-service.ts';

const OwnerFilterSchema = Schema.Struct({
  ownerId: Schema.optional(Schema.String),
});

const CursorArgsSchema = Schema.Struct({
  cursor: Schema.NullOr(Schema.String),
});

const SAMPLE_ACCOUNT = {
  _id: 'comp-1',
  workspaceId: 'ws-1',
  revision: 1,
  name: 'Acme',
  industry: 'services',
  domainName: {
    primaryLinkUrl: 'https://acme.com',
    primaryLinkLabel: 'acme.com',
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
};

describe('AccountService', () => {
  itEffect(
    'lists paginated accounts, lists eligible owners, and creates accounts with operationId',
    () =>
      Effect.gen(function* testAccountOperations() {
        const queryCalls: { name: string; args: ConvexArgs }[] = [];
        const mutationCalls: { name: string; args: ConvexArgs }[] = [];

        const memory = ConvexClientService.makeMemory({
          query: (name, args) => {
            queryCalls.push({ name, args });

            if (name === 'workspaceCompanies:listEligibleOwners') {
              return Effect.succeed({
                page: [{ memberId: 'owner-1', displayName: 'Olivia Owner' }],
                isDone: true,
                continueCursor: 'done',
              });
            }

            return Effect.succeed({
              page: [SAMPLE_ACCOUNT],
              isDone: false,
              continueCursor: 'cursor-2',
              scannedCount: 1,
            });
          },
          mutation: (name, args) => {
            mutationCalls.push({ name, args });

            return Effect.succeed('comp-new-1');
          },
        });

        const layer = AccountService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runOperations() {
          const service = yield* AccountService;

          const accountsPage = yield* service.list({
            workspaceId: 'ws-1',
            query: {
              search: 'acme',
              industry: 'none',
              ownerId: 'owner-1',
              sortDirection: 'desc',
            },
          });

          const ownersPage = yield* service.listEligibleOwners({
            workspaceId: 'ws-1',
          });

          const createdId = yield* service.create({
            workspaceId: 'ws-1',
            name: '  Northwind  ',
            industry: 'services',
            domainName: 'https://www.Northwind.com/about',
            accountOwnerId: null,
          });

          expect(accountsPage.items).toHaveLength(1);
          expect(accountsPage.continueCursor).toBe('cursor-2');
          expect(ownersPage.items).toHaveLength(1);
          expect(createdId).toBe('comp-new-1');

          expect(queryCalls[0]).toEqual({
            name: 'workspaceCompanies:list',
            args: {
              workspaceId: 'ws-1',
              paginationOpts: { numItems: ACCOUNT_PAGE_SIZE, cursor: null },
              search: 'acme',
              filters: { industry: null, ownerId: 'owner-1' },
              sortDirection: 'desc',
            },
          });
          expect(queryCalls[1]).toEqual({
            name: 'workspaceCompanies:listEligibleOwners',
            args: {
              workspaceId: 'ws-1',
              paginationOpts: {
                numItems: ACCOUNT_OWNERS_PAGE_SIZE,
                cursor: null,
              },
            },
          });
          expect(mutationCalls[0]?.name).toBe('workspaceCompanies:create');
          expect(mutationCalls[0]?.args.name).toBe('Northwind');
          expect(mutationCalls[0]?.args.industry).toBe('services');
          expect(mutationCalls[0]?.args.domainName).toBe('northwind.com');
          expect(isNonEmptyString(mutationCalls[0]?.args.operationId)).toBe(
            true,
          );
          expect('accountOwnerId' in (mutationCalls[0]?.args ?? {})).toBe(
            false,
          );
        }).pipe(Effect.provide(layer));
      }),
  );

  itEffect(
    'maps unavailable owner filters without swallowing unrelated backend errors',
    () =>
      Effect.gen(function* testOwnerErrorMapping() {
        const memory = ConvexClientService.makeMemory({
          query: (_name, args) => {
            const filters = Option.getOrUndefined(
              Schema.decodeUnknownOption(OwnerFilterSchema)(args.filters),
            );

            if (filters?.ownerId === 'foreign-owner') {
              return Effect.fail(new ConvexError('FORBIDDEN'));
            }

            if (filters?.ownerId === 'malformed-owner') {
              return Effect.fail(
                new ConvexRpcError({
                  message:
                    'ArgumentValidationError: Path: .filters.ownerId Value: "malformed-owner"',
                }),
              );
            }

            return Effect.fail(
              new ConvexError('ACCOUNT_QUERY_INDEX_NOT_READY'),
            );
          },
        });

        const layer = AccountService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runErrorCases() {
          const service = yield* AccountService;

          const forbiddenError = yield* Effect.flip(
            service.list({
              workspaceId: 'ws-1',
              query: {
                ...DEFAULT_ACCOUNT_LIST_QUERY,
                ownerId: 'foreign-owner',
              },
            }),
          );

          const malformedError = yield* Effect.flip(
            service.list({
              workspaceId: 'ws-1',
              query: {
                ...DEFAULT_ACCOUNT_LIST_QUERY,
                ownerId: 'malformed-owner',
              },
            }),
          );

          const indexError = yield* Effect.flip(
            service.list({
              workspaceId: 'ws-1',
              query: { ...DEFAULT_ACCOUNT_LIST_QUERY, ownerId: 'other-owner' },
            }),
          );

          expect(forbiddenError.code).toBe('OWNER_FILTER_UNAVAILABLE');
          expect(malformedError.code).toBe('OWNER_FILTER_UNAVAILABLE');
          expect(indexError.code).toBe('UNKNOWN');
        }).pipe(Effect.provide(layer));
      }),
  );

  itEffect(
    'rejects invalid account name and domain locally before mutating Convex',
    () =>
      Effect.gen(function* testLocalValidation() {
        let mutationCount = 0;

        const memory = ConvexClientService.makeMemory({
          mutation: () => {
            mutationCount += 1;

            return Effect.succeed('should-not-run');
          },
        });

        const layer = AccountService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runInvalidCreates() {
          const service = yield* AccountService;

          const nameError = yield* Effect.flip(
            service.create({
              workspaceId: 'ws-1',
              name: '   ',
              industry: null,
              domainName: null,
              accountOwnerId: null,
            }),
          );

          const domainError = yield* Effect.flip(
            service.create({
              workspaceId: 'ws-1',
              name: 'Acme',
              industry: null,
              domainName: '192.168.0.1',
              accountOwnerId: null,
            }),
          );

          expect(nameError.code).toBe('INVALID_COMPANY_NAME');
          expect(domainError.code).toBe('INVALID_DOMAIN_NAME');
          expect(mutationCount).toBe(0);
        }).pipe(Effect.provide(layer));
      }),
  );

  itEffect('passes cursor when paginating accounts', () =>
    Effect.gen(function* testPaginationCursor() {
      const seenCursors: (string | null)[] = [];

      const memory = ConvexClientService.makeMemory({
        query: (_name, args) => {
          const pagination = Option.getOrUndefined(
            Schema.decodeUnknownOption(CursorArgsSchema)(args.paginationOpts),
          );

          seenCursors.push(pagination?.cursor ?? null);

          return Effect.succeed({
            page: [],
            isDone: true,
            continueCursor: 'done',
          });
        },
      });

      const layer = AccountService.layerLive.pipe(
        Layer.provideMerge(memory.layer),
      );

      yield* Effect.gen(function* runPaged() {
        const service = yield* AccountService;

        yield* service.list({
          workspaceId: 'ws-1',
          query: DEFAULT_ACCOUNT_LIST_QUERY,
          cursor: Option.some('cursor-1'),
        });

        expect(seenCursors).toEqual(['cursor-1']);
      }).pipe(Effect.provide(layer));
    }),
  );
});
