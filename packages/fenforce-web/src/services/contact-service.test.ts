import { describe, expect, itEffect } from '#testing/effect-test';
import { ConvexError } from 'convex/values';
import { Effect, Layer, Stream } from 'effect';
import { DEFAULT_CONTACT_LIST_QUERY } from '../domain/contact-query.ts';
import type { ConvexArgs } from './convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from './convex-client-service.ts';
import { ContactService } from './contact-service.ts';

const SAMPLE_CONTACT = {
  _id: 'contact-1',
  workspaceId: 'ws-1',
  accountId: 'acc-1',
  accountName: 'Acme Corp',
  lastName: 'Lin',
  email: 'lin@acme.example',
  revision: 2,
  createdBy: 'member-1',
  createdByName: 'Seller A',
  createdAt: 100,
  updatedAt: 200,
  deletedAt: null,
  permissions: { canUpdate: true, canTrash: true, canRestore: false },
};

const resolveTestQuery = (name: string, args: ConvexArgs) => {
  if (args.accountId === 'acc-forbidden') {
    return Effect.fail(new ConvexError('COMPANY_NOT_FOUND'));
  }

  if (args.contactId === 'bad-id') {
    return Effect.fail(
      new ConvexRpcError({
        message: 'ArgumentValidationError: Invalid argument contactId for v.id',
      }),
    );
  }

  if (name === 'workspaceContacts:get') {
    return Effect.succeed(SAMPLE_CONTACT);
  }

  if (name === 'workspaceContacts:history') {
    return Effect.succeed({
      page: [],
      isDone: true,
      continueCursor: 'done',
    });
  }

  return Effect.succeed({
    page: [SAMPLE_CONTACT],
    isDone: true,
    continueCursor: 'done',
  });
};

describe('ContactService', () => {
  itEffect(
    'lists Contacts, classifies unavailable account filters, and surfaces malformed contact IDs safely',
    () => {
      const queries: { readonly name: string; readonly args: ConvexArgs }[] =
        [];

      const mutations: { readonly name: string; readonly args: ConvexArgs }[] =
        [];

      const listEnv = ConvexClientService.makeMemory({
        query: (name, args) => {
          queries.push({ name, args });

          return resolveTestQuery(name, args);
        },
        mutation: (name, args) => {
          mutations.push({ name, args });

          if (name === 'workspaceContacts:create') {
            return Effect.succeed('contact-created');
          }

          if (
            name === 'contactLifecycle:trash' ||
            name === 'contactLifecycle:restore'
          ) {
            return Effect.succeed({ revision: 3, changed: true });
          }

          return Effect.succeed({ revision: 3 });
        },
      });

      const layer = ContactService.layerLive.pipe(Layer.provide(listEnv.layer));

      return Effect.gen(function* runServiceTests() {
        const service = yield* ContactService;

        const listPage = yield* service.list({
          workspaceId: 'ws-1',
          query: DEFAULT_CONTACT_LIST_QUERY,
        });

        expect(listPage.items).toHaveLength(1);

        const unavailable = yield* service
          .list({
            workspaceId: 'ws-1',
            query: { search: '', accountId: 'acc-forbidden' },
          })
          .pipe(Effect.flip);

        expect(unavailable.code).toBe('ACCOUNT_FILTER_UNAVAILABLE');

        const watchBad = yield* service
          .watchGet({ workspaceId: 'ws-1', contactId: 'bad-id' })
          .pipe(Stream.take(1), Stream.runCollect);

        expect(watchBad[0]).toEqual({
          _tag: 'Failed',
          code: 'INVALID_CONTACT_ID',
        });

        const invalidName = yield* service
          .create({
            workspaceId: 'ws-1',
            accountId: 'acc-1',
            lastName: '   ',
            email: null,
          })
          .pipe(Effect.flip);

        expect(invalidName.code).toBe('INVALID_CONTACT_LAST_NAME');

        const created = yield* service.create({
          workspaceId: 'ws-1',
          accountId: 'acc-1',
          lastName: '  Chen  ',
          email: '  chen@acme.example  ',
          operationId: 'op-1',
        });

        expect(created).toBe('contact-created');
        expect(mutations[0]?.args.lastName).toBe('Chen');
        expect(mutations[0]?.args.email).toBe('chen@acme.example');

        yield* service.update({
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          expectedRevision: 2,
          lastName: 'Chen',
          email: '',
          accountId: 'acc-2',
          operationId: 'op-2',
        });

        expect(mutations[1]?.args.accountId).toBe('acc-2');
        expect(mutations[1]?.args.email).toBeNull();

        const trashed = yield* service.trash({
          workspaceId: 'ws-1',
          contactId: 'contact-1',
          expectedRevision: 2,
          operationId: 'op-3',
        });

        expect(trashed).toEqual({ revision: 3, changed: true });
      }).pipe(Effect.provide(layer));
    },
  );
});
