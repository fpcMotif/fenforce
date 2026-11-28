import { Context, Effect, Layer, Option, Stream } from 'effect';
import type { AccountTaskStatus } from '../domain/account-activity.ts';
import type {
  ContactActivityFailureCode,
  ContactActivityPage,
  WatchContactActivitiesUpdate,
} from '../domain/contact-activity.ts';
import {
  CONTACT_ACTIVITIES_PAGE_SIZE,
  ContactActivityError,
  decodeContactActivityPage,
} from '../domain/contact-activity.ts';
import {
  extractActivityId,
  validateCreateNoteField,
  validateCreateTaskFields,
} from './activity-shared.ts';
import type { ConvexRpcError } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

type ListContactActivitiesInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type CreateContactTaskInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly title: string;
  readonly dueDate?: string | null;
};

type ToggleContactTaskInput = {
  readonly workspaceId: string;
  readonly activityId: string;
  readonly status: AccountTaskStatus;
};

type CreateContactNoteInput = {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly body: string;
};

type ContactActivityOperations = {
  readonly list: (
    input: ListContactActivitiesInput,
  ) => Effect.Effect<ContactActivityPage, ContactActivityError>;
  readonly watchList: (
    input: ListContactActivitiesInput,
  ) => Stream.Stream<WatchContactActivitiesUpdate>;
  readonly createTask: (
    input: CreateContactTaskInput,
  ) => Effect.Effect<string, ContactActivityError>;
  readonly toggleTaskStatus: (
    input: ToggleContactTaskInput,
  ) => Effect.Effect<AccountTaskStatus, ContactActivityError>;
  readonly createNote: (
    input: CreateContactNoteInput,
  ) => Effect.Effect<string, ContactActivityError>;
};

const KNOWN_CONTACT_ACTIVITY_ERRORS = [
  'INVALID_TASK_TITLE',
  'INVALID_NOTE_BODY',
  'INVALID_DUE_DATE',
  'CONTACT_NOT_FOUND',
  'ACTIVITY_NOT_FOUND',
  'FORBIDDEN',
] as const;

const toContactActivityErrorCode = (
  code: string | undefined,
): ContactActivityFailureCode =>
  KNOWN_CONTACT_ACTIVITY_ERRORS.find((candidate) => candidate === code) ??
  'UNKNOWN';

const mapContactActivityError = (
  failure: ConvexRpcError,
): ContactActivityError =>
  new ContactActivityError({
    code: toContactActivityErrorCode(failure.code),
    reason: failure.message,
  });

const failContactActivity = (
  code: ContactActivityFailureCode,
): ContactActivityError => new ContactActivityError({ code, reason: code });

const decodeContactActivityPageOrFail = (
  rawPage: Option.Option<ContactActivityPage>,
): Effect.Effect<ContactActivityPage, ContactActivityError> =>
  Effect.fromOption(rawPage).pipe(
    Effect.mapError(() => failContactActivity('INVALID_ACTIVITY_PAGE')),
  );

const toFailedWatch = (failure: ContactActivityError) =>
  Stream.succeed<WatchContactActivitiesUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

export class ContactActivityService extends Context.Service<
  ContactActivityService,
  ContactActivityOperations
>()('fenforce-web/ContactActivityService') {
  static readonly layerLive: Layer.Layer<
    ContactActivityService,
    never,
    ConvexClientService
  > = Layer.effect(
    ContactActivityService,
    Effect.gen(function* buildContactActivityService() {
      const client = yield* ConvexClientService;

      return {
        list: ({
          workspaceId,
          contactId,
          cursor = Option.none(),
          numItems = CONTACT_ACTIVITIES_PAGE_SIZE,
        }) =>
          client
            .query('contactActivities:list', {
              workspaceId,
              contactId,
              paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
            })
            .pipe(
              Effect.mapError(mapContactActivityError),
              Effect.flatMap((raw) =>
                decodeContactActivityPageOrFail(decodeContactActivityPage(raw)),
              ),
            ),
        watchList: ({
          workspaceId,
          contactId,
          numItems = CONTACT_ACTIVITIES_PAGE_SIZE,
        }) =>
          client
            .watchQuery('contactActivities:list', {
              workspaceId,
              contactId,
              paginationOpts: { numItems, cursor: null },
            })
            .pipe(
              Stream.mapError(mapContactActivityError),
              Stream.mapEffect((raw) =>
                decodeContactActivityPageOrFail(
                  decodeContactActivityPage(raw),
                ).pipe(
                  Effect.map((page): WatchContactActivitiesUpdate => ({
                    _tag: 'Loaded',
                    page,
                  })),
                ),
              ),
              Stream.catch(toFailedWatch),
            ),
        createTask: ({ workspaceId, contactId, title, dueDate }) =>
          validateCreateTaskFields(title, dueDate, failContactActivity).pipe(
            Effect.flatMap((fields) =>
              client
                .mutation('contactActivities:createTask', {
                  workspaceId,
                  contactId,
                  title: fields.title,
                  dueDate: fields.dueDate,
                })
                .pipe(Effect.mapError(mapContactActivityError)),
            ),
            Effect.map(extractActivityId),
          ),
        toggleTaskStatus: ({ workspaceId, activityId, status }) =>
          client
            .mutation('contactActivities:toggleTaskStatus', {
              workspaceId,
              activityId,
              status,
            })
            .pipe(Effect.mapError(mapContactActivityError), Effect.as(status)),
        createNote: ({ workspaceId, contactId, body }) =>
          validateCreateNoteField(body, failContactActivity).pipe(
            Effect.flatMap((validBody) =>
              client
                .mutation('contactActivities:createNote', {
                  workspaceId,
                  contactId,
                  body: validBody,
                })
                .pipe(Effect.mapError(mapContactActivityError)),
            ),
            Effect.map(extractActivityId),
          ),
      };
    }),
  );
}
