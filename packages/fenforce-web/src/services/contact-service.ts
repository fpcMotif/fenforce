// traits-ignore-file read-time-and-randomness-through-effect: Mutation idempotency keys fall back to crypto.randomUUID at the Convex boundary.
// traits-ignore-file derive-tagged-constructors: WatchContactTrashUpdateSchema is a domain Schema.Union without TaggedEnum shorthand constructors.
import {
  isNonEmptyString,
  isNull,
  isString,
  isUndefined,
} from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Context, Effect, Layer, Option, Stream } from 'effect';
import type {
  ContactFailureCode,
  ContactHistoryPage,
  ContactLifecycleResult,
  ContactListPage,
  ContactRecord,
  WatchContactTrashUpdate,
  WatchContactUpdate,
} from '../domain/contact.ts';
import {
  CONTACT_HISTORY_PAGE_SIZE,
  CONTACT_PAGE_SIZE,
  ContactActionError,
  decodeContactHistoryPage,
  decodeContactLifecycleResult,
  decodeContactListPage,
  decodeContactRecord,
  isMalformedConvexIdError,
  isUnavailableAccountFilterError,
  validateContactEmail,
  validateContactLastName,
} from '../domain/contact.ts';
import type { ContactListQuery } from '../domain/contact-query.ts';
import {
  DEFAULT_CONTACT_LIST_QUERY,
  toContactListArgs,
} from '../domain/contact-query.ts';
import type { ConvexArgs, ConvexRpcError } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

type ListContactsInput = {
  readonly workspaceId: string;
  readonly query: ContactListQuery;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type GetContactInput = {
  readonly workspaceId: string;
  readonly contactId: string;
};

type CreateContactInput = {
  readonly workspaceId: string;
  readonly accountId: string;
  readonly lastName: string;
  readonly email?: string | null;
  readonly operationId?: string;
};

type UpdateContactInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly expectedRevision: number;
  readonly accountId?: string;
  readonly lastName: string;
  readonly email?: string | null;
  readonly operationId?: string;
};

type ContactHistoryInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type LifecycleContactInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly expectedRevision: number;
  readonly operationId?: string;
};

type ListTrashContactsInput = {
  readonly workspaceId: string;
  readonly query?: ContactListQuery;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type ContactOperations = {
  readonly list: (
    input: ListContactsInput,
  ) => Effect.Effect<ContactListPage, ContactActionError>;
  readonly get: (
    input: GetContactInput,
  ) => Effect.Effect<ContactRecord | null, ContactActionError>;
  readonly watchGet: (
    input: GetContactInput,
  ) => Stream.Stream<WatchContactUpdate>;
  readonly create: (
    input: CreateContactInput,
  ) => Effect.Effect<string, ContactActionError>;
  readonly update: (
    input: UpdateContactInput,
  ) => Effect.Effect<void, ContactActionError>;
  readonly history: (
    input: ContactHistoryInput,
  ) => Effect.Effect<ContactHistoryPage, ContactActionError>;
  readonly trash: (
    input: LifecycleContactInput,
  ) => Effect.Effect<ContactLifecycleResult, ContactActionError>;
  readonly restore: (
    input: LifecycleContactInput,
  ) => Effect.Effect<ContactLifecycleResult, ContactActionError>;
  readonly listTrash: (
    input: ListTrashContactsInput,
  ) => Effect.Effect<ContactListPage, ContactActionError>;
  readonly watchListTrash: (
    input: ListTrashContactsInput,
  ) => Stream.Stream<WatchContactTrashUpdate>;
};

const KNOWN_CONTACT_ERROR_CODES = [
  'INVALID_CONTACT_LAST_NAME',
  'INVALID_CONTACT_EMAIL',
  'INVALID_CONTACT_SEARCH',
  'INVALID_CONTACT_CURSOR',
  'CONTACT_CHANGED',
  'CONTACT_NOT_FOUND',
  'COMPANY_NOT_FOUND',
  'FORBIDDEN',
] as const;

const toContactErrorCode = (failure: ConvexRpcError): ContactFailureCode => {
  const matched = KNOWN_CONTACT_ERROR_CODES.find(
    (candidate) => candidate === failure.code,
  );

  if (matched !== undefined) {
    return matched;
  }

  return isMalformedConvexIdError(failure) ? 'INVALID_CONTACT_ID' : 'UNKNOWN';
};

const mapContactError = (failure: ConvexRpcError): ContactActionError =>
  new ContactActionError({
    code: toContactErrorCode(failure),
    reason: failure.message,
  });

const mapListContactError = (
  query: ContactListQuery,
  failure: ConvexRpcError,
): ContactActionError => {
  if (!isNull(query.accountId) && isUnavailableAccountFilterError(failure)) {
    return new ContactActionError({
      code: 'ACCOUNT_FILTER_UNAVAILABLE',
      reason: failure.message,
    });
  }

  return mapContactError(failure);
};

const decodeOrFail = <TData>(
  decoded: Option.Option<TData>,
  code: ContactFailureCode = 'INVALID_CONTACT_PAGE',
): Effect.Effect<TData, ContactActionError> =>
  Effect.fromOption(decoded).pipe(
    Effect.mapError(() => new ContactActionError({ code, reason: code })),
  );

const failValidation = (code: ContactFailureCode): ContactActionError =>
  new ContactActionError({ code, reason: code });

const validateContactFields = (
  lastName: string,
  email: string | null | undefined,
): Effect.Effect<
  { readonly lastName: string; readonly email: string | null },
  ContactActionError
> =>
  Effect.gen(function* checkContactFields() {
    const validLastName = yield* Effect.fromOption(
      validateContactLastName(lastName),
    ).pipe(Effect.mapError(() => failValidation('INVALID_CONTACT_LAST_NAME')));

    const validEmail = yield* Effect.fromOption(
      validateContactEmail(email),
    ).pipe(Effect.mapError(() => failValidation('INVALID_CONTACT_EMAIL')));

    return { lastName: validLastName, email: validEmail };
  });

const runDecodedQuery = <TData>(
  client: typeof ConvexClientService.Service,
  name: string,
  args: ConvexArgs,
  decoder: (raw: Value | null | undefined) => Option.Option<TData>,
): Effect.Effect<TData, ContactActionError> =>
  client.query(name, args).pipe(
    Effect.mapError(mapContactError),
    Effect.flatMap((raw) => decodeOrFail(decoder(raw))),
  );

const runLifecycleMutation = (
  client: typeof ConvexClientService.Service,
  name: string,
  args: ConvexArgs,
): Effect.Effect<ContactLifecycleResult, ContactActionError> =>
  client.mutation(name, args).pipe(
    Effect.mapError(mapContactError),
    Effect.flatMap((raw) => decodeOrFail(decodeContactLifecycleResult(raw))),
  );

const toFailedContactWatch = (failure: ContactActionError) =>
  Stream.succeed<WatchContactUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

const toFailedTrashWatch = (failure: ContactActionError) =>
  Stream.succeed<WatchContactTrashUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

type MutableUpdateContactArgs = {
  operationId: string;
  workspaceId: string;
  contactId: string;
  expectedRevision: number;
  lastName: string;
  email: string | null;
  accountId?: string;
};

const buildUpdateContactArgs = (
  input: UpdateContactInput,
  fields: { readonly lastName: string; readonly email: string | null },
): ConvexArgs => {
  const args: MutableUpdateContactArgs = {
    operationId: input.operationId ?? crypto.randomUUID(),
    workspaceId: input.workspaceId,
    contactId: input.contactId,
    expectedRevision: input.expectedRevision,
    lastName: fields.lastName,
    email: fields.email,
  };

  if (!isUndefined(input.accountId) && isNonEmptyString(input.accountId)) {
    args.accountId = input.accountId;
  }

  return args;
};

export class ContactService extends Context.Service<
  ContactService,
  ContactOperations
>()('fenforce-web/ContactService') {
  static readonly layerLive: Layer.Layer<
    ContactService,
    never,
    ConvexClientService
  > = Layer.effect(
    ContactService,
    Effect.gen(function* buildContactService() {
      const client = yield* ConvexClientService;

      return {
        list: ({
          workspaceId,
          query,
          cursor = Option.none(),
          numItems = CONTACT_PAGE_SIZE,
        }) =>
          client
            .query(
              'workspaceContacts:list',
              toContactListArgs(
                workspaceId,
                query,
                Option.getOrNull(cursor),
                numItems,
              ),
            )
            .pipe(
              Effect.mapError((failure) => mapListContactError(query, failure)),
              Effect.flatMap((raw) => decodeOrFail(decodeContactListPage(raw))),
            ),
        get: ({ workspaceId, contactId }) =>
          runDecodedQuery(
            client,
            'workspaceContacts:get',
            { workspaceId, contactId },
            decodeContactRecord,
          ),
        watchGet: ({ workspaceId, contactId }) =>
          client
            .watchQuery('workspaceContacts:get', { workspaceId, contactId })
            .pipe(
              Stream.mapError(mapContactError),
              Stream.mapEffect((raw) =>
                decodeOrFail(decodeContactRecord(raw)).pipe(
                  Effect.map((contact): WatchContactUpdate => ({
                    _tag: 'Loaded',
                    contact,
                  })),
                ),
              ),
              Stream.catch(toFailedContactWatch),
            ),
        create: ({ workspaceId, accountId, lastName, email, operationId }) =>
          Effect.gen(function* runCreateContact() {
            if (!isNonEmptyString(accountId)) {
              return yield* failValidation('COMPANY_NOT_FOUND');
            }

            const fields = yield* validateContactFields(lastName, email);

            const createdId = yield* client
              .mutation('workspaceContacts:create', {
                operationId: operationId ?? crypto.randomUUID(),
                workspaceId,
                accountId,
                lastName: fields.lastName,
                email: fields.email,
              })
              .pipe(Effect.mapError(mapContactError));

            if (!isString(createdId) || !isNonEmptyString(createdId)) {
              return yield* failValidation('INVALID_CONTACT_ID');
            }

            return createdId;
          }),
        update: (input) =>
          validateContactFields(input.lastName, input.email).pipe(
            Effect.flatMap((fields) =>
              client
                .mutation(
                  'workspaceContacts:update',
                  buildUpdateContactArgs(input, fields),
                )
                .pipe(Effect.mapError(mapContactError)),
            ),
            Effect.asVoid,
          ),
        history: ({
          workspaceId,
          contactId,
          cursor = Option.none(),
          numItems = CONTACT_HISTORY_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'workspaceContacts:history',
            {
              workspaceId,
              contactId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            },
            decodeContactHistoryPage,
          ),
        trash: ({ workspaceId, contactId, expectedRevision, operationId }) =>
          runLifecycleMutation(client, 'contactLifecycle:trash', {
            operationId: operationId ?? crypto.randomUUID(),
            workspaceId,
            contactId,
            expectedRevision,
          }),
        restore: ({ workspaceId, contactId, expectedRevision, operationId }) =>
          runLifecycleMutation(client, 'contactLifecycle:restore', {
            operationId: operationId ?? crypto.randomUUID(),
            workspaceId,
            contactId,
            expectedRevision,
          }),
        listTrash: ({
          workspaceId,
          query = DEFAULT_CONTACT_LIST_QUERY,
          cursor = Option.none(),
          numItems = CONTACT_PAGE_SIZE,
        }) =>
          runDecodedQuery(
            client,
            'contactLifecycle:listTrash',
            toContactListArgs(
              workspaceId,
              query,
              Option.getOrNull(cursor),
              numItems,
            ),
            decodeContactListPage,
          ),
        watchListTrash: ({
          workspaceId,
          query = DEFAULT_CONTACT_LIST_QUERY,
          numItems = CONTACT_PAGE_SIZE,
        }) =>
          client
            .watchQuery(
              'contactLifecycle:listTrash',
              toContactListArgs(workspaceId, query, null, numItems),
            )
            .pipe(
              Stream.mapError(mapContactError),
              Stream.mapEffect((raw) =>
                decodeOrFail(decodeContactListPage(raw)).pipe(
                  Effect.map((page): WatchContactTrashUpdate => ({
                    _tag: 'Loaded',
                    page,
                  })),
                ),
              ),
              Stream.catch(toFailedTrashWatch),
            ),
      };
    }),
  );
}
