// traits-ignore-file prefer-union-variant-guards: Test assertions inspect _tag on watch update events directly.
import { describe, expect, itEffect } from '#testing/effect-test';
import { isNonEmptyString } from '@sniptt/guards';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Option, Schema, Stream } from 'effect';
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

const handleDetailQuery = (name: string, trashed: boolean) => {
  if (name === 'workspaceCompanies:get') {
    return Effect.succeed(trashed ? null : SAMPLE_ACCOUNT);
  }

  if (name === 'workspaceCompanies:history') {
    return Effect.succeed({
      page: [
        {
          _id: 'audit-1',
          actorId: 'owner-1',
          actorName: 'Olivia Owner',
          beforeOwnerName: null,
          afterOwnerName: 'Olivia Owner',
          timestamp: 100,
          before: null,
          after: {
            name: 'Acme',
            industry: 'services',
            accountOwnerId: 'owner-1',
            domainName: SAMPLE_ACCOUNT.domainName,
            revision: 1,
            deletedAt: null,
          },
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (name === 'accountLifecycle:listTrash') {
    return Effect.succeed({
      page: trashed ? [{ ...SAMPLE_ACCOUNT, revision: 2, deletedAt: 200 }] : [],
      isDone: true,
      continueCursor: 'done',
    });
  }

  if (name === 'workspaceContacts:list') {
    return Effect.succeed({
      page: [
        {
          _id: 'contact-1',
          accountId: 'comp-1',
          lastName: 'Synthetic',
          email: null,
        },
      ],
      isDone: true,
      continueCursor: 'done',
    });
  }

  return Effect.succeed(null);
};

const handleDetailMutation = (name: string, markTrashed: () => void) => {
  if (name === 'accountLifecycle:trash') {
    markTrashed();

    return Effect.succeed({ revision: 2, changed: true });
  }

  if (name === 'accountLifecycle:restore') {
    return Effect.fail(new ConvexError('INVALID_ACCOUNT_OWNER'));
  }

  return Effect.succeed(
    name === 'accountLifecycle:reassignTrashed'
      ? { revision: 3, changed: true }
      : null,
  );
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

  itEffect(
    'supports detail get/watchGet, revision-checked update/lifecycle, history, trash watch, and linked contacts',
    () =>
      Effect.gen(function* testDetailAndLifecycle() {
        const mutations: { name: string; args: ConvexArgs }[] = [];
        let trashed = false;

        const memory = ConvexClientService.makeMemory({
          query: (name) => handleDetailQuery(name, trashed),
          mutation: (name, args) => {
            mutations.push({ name, args });

            return handleDetailMutation(name, () => {
              trashed = true;
            });
          },
        });

        const layer = AccountService.layerLive.pipe(
          Layer.provideMerge(memory.layer),
        );

        yield* Effect.gen(function* runChecks() {
          const service = yield* AccountService;

          const record = yield* service.get({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
          });

          expect(record?._id).toBe('comp-1');

          yield* service.update({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
            expectedRevision: 1,
            name: '  Acme Updated  ',
            industry: 'manufacturing',
            domainName: '',
            accountOwnerId: 'owner-1',
          });

          expect(mutations[0]?.name).toBe('workspaceCompanies:update');
          expect(mutations[0]?.args.expectedRevision).toBe(1);
          expect(mutations[0]?.args.domainName).toBe('');

          const history = yield* service.history({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
          });

          expect(history.items).toHaveLength(1);

          const contacts = yield* service.listLinkedContacts({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
          });

          expect(contacts.items[0]?.lastName).toBe('Synthetic');

          const trashOutcome = yield* service.trash({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
            expectedRevision: 1,
          });

          expect(trashOutcome).toEqual({ revision: 2, changed: true });

          const trashUpdates = yield* service
            .watchListTrash({ workspaceId: 'ws-1' })
            .pipe(Stream.take(1), Stream.runCollect);

          const [firstTrash] = trashUpdates;

          expect(firstTrash?._tag).toBe('Loaded');

          if (firstTrash?._tag === 'Loaded') {
            expect(firstTrash.page.items).toHaveLength(1);
          }

          const restoreError = yield* Effect.flip(
            service.restore({
              workspaceId: 'ws-1',
              companyId: 'comp-1',
              expectedRevision: 2,
            }),
          );

          expect(restoreError.code).toBe('INVALID_ACCOUNT_OWNER');

          const reassigned = yield* service.reassignTrashed({
            workspaceId: 'ws-1',
            companyId: 'comp-1',
            expectedRevision: 2,
            accountOwnerId: 'owner-2',
          });

          expect(reassigned).toEqual({ revision: 3, changed: true });
        }).pipe(Effect.provide(layer));
      }),
  );
});
