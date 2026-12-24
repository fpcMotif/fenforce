import { isNonEmptyString, isString } from '@sniptt/guards';
import type { Value } from 'convex/values';
import { Effect } from 'effect';
import {
  validateDueDate,
  validateNoteBody,
  validateTaskTitle,
} from '../domain/account-activity.ts';

type TaskFieldErrorCode = 'INVALID_TASK_TITLE' | 'INVALID_DUE_DATE';

export const validateCreateTaskFields = <TError>(
  title: string,
  dueDate: string | null | undefined,
  onInvalid: (code: TaskFieldErrorCode) => TError,
): Effect.Effect<
  { readonly title: string; readonly dueDate: string | null },
  TError
> =>
  Effect.gen(function* checkTaskFields() {
    const validTitle = yield* Effect.fromOption(validateTaskTitle(title)).pipe(
      Effect.mapError(() => onInvalid('INVALID_TASK_TITLE')),
    );

    const validDueDate = yield* Effect.fromOption(
      validateDueDate(dueDate),
    ).pipe(Effect.mapError(() => onInvalid('INVALID_DUE_DATE')));

    return { title: validTitle, dueDate: validDueDate };
  });

export const validateCreateNoteField = <TError>(
  body: string,
  onInvalid: (code: 'INVALID_NOTE_BODY') => TError,
): Effect.Effect<string, TError> =>
  Effect.fromOption(validateNoteBody(body)).pipe(
    Effect.mapError(() => onInvalid('INVALID_NOTE_BODY')),
  );

export const extractActivityId = (value: Value): string =>
  isString(value) && isNonEmptyString(value) ? value : '';
