import { isNonEmptyString, isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Context, Effect, Layer, Option, Stream } from 'effect';
import type {
  AccountActivityFailureCode,
  AccountActivityPage,
  AccountTaskStatus,
  WatchAccountActivitiesUpdate,
} from '../domain/account-activity.ts';
import {
  ACCOUNT_ACTIVITIES_PAGE_SIZE,
  AccountActivityError,
  decodeAccountActivityPage,
  validateDueDate,
  validateNoteBody,
  validateTaskTitle,
} from '../domain/account-activity.ts';
import type { ConvexRpcError } from './convex-client-service.ts';
import { ConvexClientService } from './convex-client-service.ts';

type ListActivitiesInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly cursor?: Option.Option<string>;
  readonly numItems?: number;
};

type CreateTaskInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly title: string;
  readonly dueDate?: string | null;
};

type ToggleTaskInput = {
  readonly workspaceId: string;
  readonly activityId: string;
  readonly status: AccountTaskStatus;
};

type CreateNoteInput = {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly body: string;
};

type AccountActivityOperations = {
  readonly list: (
    input: ListActivitiesInput,
  ) => Effect.Effect<AccountActivityPage, AccountActivityError>;
  readonly watchList: (
    input: ListActivitiesInput,
  ) => Stream.Stream<WatchAccountActivitiesUpdate>;
  readonly createTask: (
    input: CreateTaskInput,
  ) => Effect.Effect<string, AccountActivityError>;
  readonly toggleTaskStatus: (
    input: ToggleTaskInput,
  ) => Effect.Effect<AccountTaskStatus, AccountActivityError>;
  readonly createNote: (
    input: CreateNoteInput,
  ) => Effect.Effect<string, AccountActivityError>;
};

const KNOWN_ACTIVITY_ERRORS = [
  'INVALID_TASK_TITLE',
  'INVALID_NOTE_BODY',
  'INVALID_DUE_DATE',
  'COMPANY_NOT_FOUND',
  'ACTIVITY_NOT_FOUND',
  'FORBIDDEN',
] as const;

const toActivityErrorCode = (
  code: string | undefined,
): AccountActivityFailureCode =>
  KNOWN_ACTIVITY_ERRORS.find((candidate) => candidate === code) ?? 'UNKNOWN';

const mapActivityError = (failure: ConvexRpcError): AccountActivityError =>
  new AccountActivityError({
    code: toActivityErrorCode(failure.code),
    reason: failure.message,
  });

const decodeActivityPageOrFail = (
  rawPage: Option.Option<AccountActivityPage>,
): Effect.Effect<AccountActivityPage, AccountActivityError> =>
  Effect.fromOption(rawPage).pipe(
    Effect.mapError(
      () =>
        new AccountActivityError({
          code: 'INVALID_ACTIVITY_PAGE',
          reason: 'INVALID_ACTIVITY_PAGE',
        }),
    ),
  );

const failValidation = (
  code: AccountActivityFailureCode,
): AccountActivityError => new AccountActivityError({ code, reason: code });

const validateCreateTaskPayload = (input: CreateTaskInput) =>
  Effect.gen(function* validateTaskFields() {
    const validTitle = yield* Effect.fromOption(
      validateTaskTitle(input.title),
    ).pipe(Effect.mapError(() => failValidation('INVALID_TASK_TITLE')));

    const validDueDate = yield* Effect.fromOption(
      validateDueDate(input.dueDate),
    ).pipe(Effect.mapError(() => failValidation('INVALID_DUE_DATE')));

    return {
      workspaceId: input.workspaceId,
      companyId: input.companyId,
      title: validTitle,
      dueDate: validDueDate,
    };
  });

const extractActivityId = (value: Value): string =>
  isString(value) && isNonEmptyString(value) ? value : '';

const toFailedActivityWatch = (failure: AccountActivityError) =>
  Stream.succeed<WatchAccountActivitiesUpdate>({
    _tag: 'Failed',
    code: failure.code,
  });

export class AccountActivityService extends Context.Service<
  AccountActivityService,
  AccountActivityOperations
>()('fenforce-web/AccountActivityService') {
  static readonly layerLive: Layer.Layer<
    AccountActivityService,
    never,
    ConvexClientService
  > = Layer.effect(
    AccountActivityService,
    Effect.gen(function* buildActivityService() {
      const client = yield* ConvexClientService;

      const listActivities = ({
        workspaceId,
        companyId,
        cursor = Option.none(),
        numItems = ACCOUNT_ACTIVITIES_PAGE_SIZE,
      }: ListActivitiesInput) =>
        client
          .query('accountActivities:list', {
            workspaceId,
            companyId,
            paginationOpts: { numItems, cursor: Option.getOrNull(cursor) },
          })
          .pipe(
            Effect.mapError(mapActivityError),
            Effect.flatMap((raw) =>
              decodeActivityPageOrFail(decodeAccountActivityPage(raw)),
            ),
          );

      return {
        list: listActivities,
        watchList: ({
          workspaceId,
          companyId,
          numItems = ACCOUNT_ACTIVITIES_PAGE_SIZE,
        }) =>
          client
            .watchQuery('accountActivities:list', {
              workspaceId,
              companyId,
              paginationOpts: { numItems, cursor: null },
            })
            .pipe(
              Stream.mapError(mapActivityError),
              Stream.mapEffect((raw) =>
                decodeActivityPageOrFail(decodeAccountActivityPage(raw)).pipe(
                  Effect.map((page): WatchAccountActivitiesUpdate => ({
                    _tag: 'Loaded',
                    page,
                  })),
                ),
              ),
              Stream.catch(toFailedActivityWatch),
            ),
        createTask: (input) =>
          validateCreateTaskPayload(input).pipe(
            Effect.flatMap((payload) =>
              client
                .mutation('accountActivities:createTask', payload)
                .pipe(Effect.mapError(mapActivityError)),
            ),
            Effect.map(extractActivityId),
          ),
        toggleTaskStatus: ({ workspaceId, activityId, status }) =>
          client
            .mutation('accountActivities:toggleTaskStatus', {
              workspaceId,
              activityId,
              status,
            })
            .pipe(Effect.mapError(mapActivityError), Effect.as(status)),
        createNote: ({ workspaceId, companyId, body }) =>
          Effect.gen(function* runCreateNote() {
            const validBody = validateNoteBody(body);

            if (Option.isNone(validBody)) {
              return yield* failValidation('INVALID_NOTE_BODY');
            }

            const activityId = yield* client
              .mutation('accountActivities:createNote', {
                workspaceId,
                companyId,
                body: validBody.value,
              })
              .pipe(Effect.mapError(mapActivityError));

            return extractActivityId(activityId);
          }),
      };
    }),
  );
}
