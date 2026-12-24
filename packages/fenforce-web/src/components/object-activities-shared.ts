// traits-ignore-file represent-missing-lookups-explicitly: Shared activity UI view model mirrors nullable Convex task and note fields.
import { UiSchema } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Array, Option, pipe, Schema } from 'effect';
import type { AccountTaskStatus } from '../domain/account-activity.ts';
import {
  NOTE_BODY_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateDueDate,
  validateNoteBody,
  validateTaskTitle,
} from '../domain/account-activity.ts';
import { DEFAULT_FORMAT_PREFERENCES, formatIsoDate } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { KitCheckbox } from '../kit/checkbox.ts';
import { KitField } from '../kit/field.ts';
import {
  inputControlStyle,
  inputInvalidStyle,
  KitInput,
} from '../kit/input.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { controlStyles } from './control-styles.ts';

export const ACTIVITY_SHARED_MODEL_FIELDS = {
  loading: Schema.Boolean,
  loadFailed: Schema.Boolean,
  taskTitle: Schema.String,
  taskDueDate: Schema.String,
  taskTitleInvalid: Schema.Boolean,
  taskDueDateInvalid: Schema.Boolean,
  taskSaving: Schema.Boolean,
  noteBody: Schema.String,
  noteInvalid: Schema.Boolean,
  noteSaving: Schema.Boolean,
  togglingIds: Schema.Array(Schema.String),
  toggleFailed: Schema.Boolean,
};

const INITIAL_TOGGLING_IDS: readonly string[] = [];

export const ACTIVITY_INITIAL_STATE = {
  loading: true,
  loadFailed: false,
  taskTitle: '',
  taskDueDate: '',
  taskTitleInvalid: false,
  taskDueDateInvalid: false,
  taskSaving: false,
  taskErrorCode: null,
  noteBody: '',
  noteInvalid: false,
  noteSaving: false,
  noteErrorCode: null,
  togglingIds: INITIAL_TOGGLING_IDS,
  toggleFailed: false,
};

export type SharedActivityItem = {
  readonly _id: string;
  readonly kind: 'task' | 'note';
  readonly title: string | null;
  readonly dueDate: string | null;
  readonly status: AccountTaskStatus | null;
  readonly body: string | null;
  readonly createdByName: string;
  readonly createdAt: number;
};

type SharedActivityRenderModel = {
  readonly loading: boolean;
  readonly loadFailed: boolean;
  readonly taskTitle: string;
  readonly taskDueDate: string;
  readonly taskTitleInvalid: boolean;
  readonly taskDueDateInvalid: boolean;
  readonly taskSaving: boolean;
  readonly taskErrorCode: string | null;
  readonly noteBody: string;
  readonly noteInvalid: boolean;
  readonly noteSaving: boolean;
  readonly noteErrorCode: string | null;
  readonly togglingIds: readonly string[];
  readonly toggleFailed: boolean;
};

export const TaskSubmissionPlan = UiSchema.TaggedEnum({
  Skip: {},
  Invalid: {
    patch: Schema.Struct({
      taskTitleInvalid: Schema.Boolean,
      taskDueDateInvalid: Schema.Boolean,
      taskErrorCode: Schema.Null,
    }),
  },
  Run: {
    patch: Schema.Struct({
      taskSaving: Schema.Boolean,
      taskTitleInvalid: Schema.Boolean,
      taskDueDateInvalid: Schema.Boolean,
      taskErrorCode: Schema.Null,
    }),
    title: Schema.String,
    dueDate: Schema.NullOr(Schema.String),
  },
});

export const NoteSubmissionPlan = UiSchema.TaggedEnum({
  Skip: {},
  Invalid: {
    patch: Schema.Struct({
      noteInvalid: Schema.Boolean,
      noteErrorCode: Schema.Null,
    }),
  },
  Run: {
    patch: Schema.Struct({
      noteSaving: Schema.Boolean,
      noteInvalid: Schema.Boolean,
      noteErrorCode: Schema.Null,
    }),
    body: Schema.String,
  },
});

export const TaskTogglePlan = UiSchema.TaggedEnum({
  Skip: {},
  Run: {
    patch: Schema.Struct({
      togglingIds: Schema.Array(Schema.String),
      toggleFailed: Schema.Boolean,
    }),
    status: Schema.Literals(['open', 'done']),
  },
});

export const planTaskSubmission = (
  canWrite: boolean,
  taskSaving: boolean,
  title: string,
  dueDate: string,
) => {
  if (!canWrite || taskSaving) {
    return TaskSubmissionPlan.Skip();
  }

  const validTitle = validateTaskTitle(title);
  const validDueDate = validateDueDate(dueDate);

  if (Option.isNone(validTitle) || Option.isNone(validDueDate)) {
    return TaskSubmissionPlan.Invalid({
      patch: {
        taskTitleInvalid: Option.isNone(validTitle),
        taskDueDateInvalid: Option.isNone(validDueDate),
        taskErrorCode: null,
      },
    });
  }

  return TaskSubmissionPlan.Run({
    patch: {
      taskSaving: true,
      taskTitleInvalid: false,
      taskDueDateInvalid: false,
      taskErrorCode: null,
    },
    title: validTitle.value,
    dueDate: validDueDate.value,
  });
};

export const planNoteSubmission = (
  canWrite: boolean,
  noteSaving: boolean,
  noteBody: string,
) => {
  if (!canWrite || noteSaving) {
    return NoteSubmissionPlan.Skip();
  }

  const validBody = validateNoteBody(noteBody);

  if (Option.isNone(validBody)) {
    return NoteSubmissionPlan.Invalid({
      patch: { noteInvalid: true, noteErrorCode: null },
    });
  }

  return NoteSubmissionPlan.Run({
    patch: {
      noteSaving: true,
      noteInvalid: false,
      noteErrorCode: null,
    },
    body: validBody.value,
  });
};

export const planTaskToggle = (options: {
  readonly canWrite: boolean;
  readonly togglingIds: readonly string[];
  readonly activityId: string;
  readonly checked: boolean;
}) => {
  const { canWrite, togglingIds, activityId, checked } = options;

  if (
    !canWrite ||
    pipe(
      togglingIds,
      Array.some((id) => id === activityId),
    )
  ) {
    return TaskTogglePlan.Skip();
  }

  return TaskTogglePlan.Run({
    patch: {
      togglingIds: Array.append(togglingIds, activityId),
      toggleFailed: false,
    },
    status: checked ? ('done' as const) : ('open' as const),
  });
};

export const settleTogglePatch = (options: {
  readonly togglingIds: readonly string[];
  readonly activityId: string;
  readonly toggleFailed: boolean;
}) => ({
  togglingIds: pipe(
    options.togglingIds,
    Array.filter((id) => id !== options.activityId),
  ),
  toggleFailed: options.toggleFailed,
});

export const applyFeedWatchUpdate = <TItem>(
  update: {
    readonly _tag: 'Loaded' | 'Failed';
    readonly page?: { readonly items: readonly TItem[] };
  },
  applyItems: (items: readonly TItem[]) => {
    readonly loading: boolean;
    readonly loadFailed: boolean;
  },
) =>
  update._tag === 'Loaded' && update.page !== undefined
    ? applyItems([...update.page.items])
    : { loading: false, loadFailed: true };

export const CLEAR_TASK_FORM_PATCH = {
  taskSaving: false,
  taskTitle: '',
  taskDueDate: '',
  taskErrorCode: null,
};

export const CLEAR_NOTE_FORM_PATCH = {
  noteSaving: false,
  noteBody: '',
  noteErrorCode: null,
};

export const activityDraftFieldPatch = (
  field: 'taskTitle' | 'taskDueDate' | 'noteBody',
  value: string,
) => {
  if (field === 'taskTitle') {
    return { taskTitle: value, taskTitleInvalid: false, taskErrorCode: null };
  }

  if (field === 'taskDueDate') {
    return {
      taskDueDate: value,
      taskDueDateInvalid: false,
      taskErrorCode: null,
    };
  }

  return { noteBody: value, noteInvalid: false, noteErrorCode: null };
};

const resolveSharedTaskError = (
  code: string | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  if (code === 'INVALID_TASK_TITLE') {
    return t('Enter a task title between 1 and 200 characters.');
  }

  if (code === 'INVALID_DUE_DATE') {
    return t('Enter a due date as YYYY-MM-DD.');
  }

  return t('Unable to save this activity. Try again.');
};

const resolveSharedNoteError = (
  code: string | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  return code === 'INVALID_NOTE_BODY'
    ? t('Enter a note between 1 and 10,000 characters.')
    : t('Unable to save this activity. Try again.');
};

type ActivitiesHandlers<TMsg> = {
  readonly onTaskTitle: (value: string) => NoInfer<TMsg>;
  readonly onDueDate: (value: string) => NoInfer<TMsg>;
  readonly onSubmitTask: NoInfer<TMsg>;
  readonly onNoteBody: (value: string) => NoInfer<TMsg>;
  readonly onSubmitNote: NoInfer<TMsg>;
  readonly onToggleTask: (
    activityId: string,
    checked: boolean,
  ) => NoInfer<TMsg>;
};

export const makeDraftFieldHandlers = <TMsg>(options: {
  readonly onDraft: (
    field: 'taskTitle' | 'taskDueDate' | 'noteBody',
    value: string,
  ) => NoInfer<TMsg>;
  readonly onSubmitTask: NoInfer<TMsg>;
  readonly onSubmitNote: NoInfer<TMsg>;
  readonly onToggleTask: (
    activityId: string,
    checked: boolean,
  ) => NoInfer<TMsg>;
}): ActivitiesHandlers<TMsg> => ({
  onTaskTitle: (value) => options.onDraft('taskTitle', value),
  onDueDate: (value) => options.onDraft('taskDueDate', value),
  onSubmitTask: options.onSubmitTask,
  onNoteBody: (value) => options.onDraft('noteBody', value),
  onSubmitNote: options.onSubmitNote,
  onToggleTask: options.onToggleTask,
});

const renderTaskForm = <TMsg>(
  h: Html.H<TMsg>,
  options: {
    readonly model: SharedActivityRenderModel;
    readonly handlers: ActivitiesHandlers<TMsg>;
    readonly t: Translator;
  },
) => {
  const { model, handlers, t } = options;
  const taskError = resolveSharedTaskError(model.taskErrorCode, t);

  return h.form
    .class(sx(controlStyles.form))
    .on('submit', handlers.onSubmitTask)
    .children(
      h.div.class(sx(companiesStyles.controlsRow)).children(
        h.div.class(sx(companiesStyles.searchBoxWrap)).children(
          KitField(h, {
            key: 'activity-task-title',
            label: t('Task title'),
            invalid: model.taskTitleInvalid,
            errorMessage: model.taskTitleInvalid
              ? t('Enter a task title between 1 and 200 characters.')
              : undefined,
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.taskTitle, disabled: model.taskSaving },
                name: 'taskTitle',
                maxLength: TASK_TITLE_MAX_LENGTH,
                invalid: model.taskTitleInvalid,
                onUpdate: ({ value }) => handlers.onTaskTitle(value),
              }),
          }),
        ),
        h.div.class(sx(companiesStyles.filterFieldWrap)).children(
          KitField(h, {
            key: 'activity-task-due-date',
            label: t('Due date'),
            invalid: model.taskDueDateInvalid,
            errorMessage: model.taskDueDateInvalid
              ? t('Enter a due date as YYYY-MM-DD.')
              : undefined,
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.taskDueDate, disabled: model.taskSaving },
                name: 'taskDueDate',
                placeholder: 'YYYY-MM-DD',
                invalid: model.taskDueDateInvalid,
                onUpdate: ({ value }) => handlers.onDueDate(value),
              }),
          }),
        ),
        KitButton(h, {
          variant: 'secondary',
          type: 'submit',
          disabled: model.taskSaving,
          focusableWhenDisabled: true,
        }).children(model.taskSaving ? t('Saving…') : t('Add task')),
      ),
      taskError === undefined
        ? undefined
        : h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(taskError),
    );
};

const renderNoteForm = <TMsg>(
  h: Html.H<TMsg>,
  model: SharedActivityRenderModel,
  handlers: ActivitiesHandlers<TMsg>,
  t: Translator,
) => {
  const noteError = resolveSharedNoteError(model.noteErrorCode, t);

  return h.form
    .class(sx(controlStyles.form))
    .on('submit', handlers.onSubmitNote)
    .children(
      KitField(h, {
        key: 'activity-note-body',
        label: t('Note'),
        invalid: model.noteInvalid,
        errorMessage: model.noteInvalid
          ? t('Enter a note between 1 and 10,000 characters.')
          : undefined,
        control: (field) => {
          const base = field
            .control(h.textarea)
            .value(model.noteBody)
            .attr('name', 'noteBody')
            .attr('maxlength', String(NOTE_BODY_MAX_LENGTH))
            .class(
              sx(
                inputControlStyle,
                model.noteInvalid && inputInvalidStyle,
                companiesStyles.textarea,
              ),
            )
            .on('input', ({ value }) => handlers.onNoteBody(value));

          return model.noteSaving ? base.attr('disabled', '') : base;
        },
      }),
      noteError === undefined
        ? undefined
        : h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(noteError),
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          type: 'submit',
          disabled: model.noteSaving,
          focusableWhenDisabled: true,
        }).children(model.noteSaving ? t('Saving…') : t('Add note')),
      ),
    );
};

const renderActivityRow = <TMsg>(
  h: Html.H<TMsg>,
  entry: SharedActivityItem,
  canWrite: boolean,
  togglingIds: readonly string[],
  onToggleTask: (activityId: string, checked: boolean) => NoInfer<TMsg>,
  t: Translator,
) => {
  const createdDate = formatIsoDate(
    new Date(entry.createdAt),
    DEFAULT_FORMAT_PREFERENCES,
  );

  if (entry.kind === 'task') {
    const checked = entry.status === 'done';
    const title = entry.title ?? t('Task');

    return h.li
      .key(entry._id)
      .class(sx(companiesStyles.inlineCard))
      .children(
        h.div.class(sx(companiesStyles.recordRow)).children(
          KitCheckbox(h, {
            key: entry._id,
            label: title,
            checked,
            disabled: !canWrite || togglingIds.includes(entry._id),
            onToggle: (nextChecked) => onToggleTask(entry._id, nextChecked),
          }),
          h.span
            .class(sx(companiesStyles.sharedBadge))
            .children(checked ? t('Done') : t('Open')),
        ),
        entry.dueDate === null
          ? undefined
          : h.p
              .class(sx(companiesStyles.mutedText))
              .children(`${t('Due')}: ${entry.dueDate}`),
        h.p
          .class(sx(companiesStyles.mutedText))
          .children(`${entry.createdByName} · ${createdDate}`),
      );
  }

  return h.li
    .key(entry._id)
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.p.class(sx(companiesStyles.detailValue)).children(entry.body ?? ''),
      h.p
        .class(sx(companiesStyles.mutedText))
        .children(`${entry.createdByName} · ${createdDate}`),
    );
};

const renderActivitiesBody = <TMsg>(
  h: Html.H<TMsg>,
  model: SharedActivityRenderModel,
  items: readonly SharedActivityItem[],
  canWrite: boolean,
  onToggleTask: (activityId: string, checked: boolean) => NoInfer<TMsg>,
  t: Translator,
) => {
  if (model.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Loading activities…'));
  }

  if (model.loadFailed && items.length === 0) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load activities. Try again.'));
  }

  if (Array.isReadonlyArrayEmpty(items)) {
    return h.p
      .class(sx(companiesStyles.mutedText))
      .children(t('No tasks or notes yet.'));
  }

  return h.ul.class(sx(companiesStyles.recordList)).children(
    ...pipe(
      items,
      Array.map((entry) =>
        renderActivityRow(
          h,
          entry,
          canWrite,
          model.togglingIds,
          onToggleTask,
          t,
        ),
      ),
    ),
  );
};

export const renderActivitiesPanel = <TMsg>(
  h: Html.H<TMsg>,
  options: {
    readonly state: SharedActivityRenderModel;
    readonly items: readonly SharedActivityItem[];
    readonly canWrite: boolean;
    readonly connected: boolean;
    readonly handlers: ActivitiesHandlers<TMsg>;
    readonly t: Translator;
  },
) => {
  const { state, t } = options;

  const anyPending =
    state.taskSaving ||
    state.noteSaving ||
    Array.isReadonlyArrayNonEmpty(state.togglingIds);

  return h.section
    .attr('aria-label', t('Activities'))
    .class(sx(companiesStyles.savedViewsBox))
    .children(
      h.h2.class(sx(companiesStyles.toolbarHeading)).children(t('Activities')),
      anyPending && !options.connected
        ? h.p
            .attr('role', 'status')
            .class(sx(controlStyles.status))
            .children(
              t(
                'Reconnecting… Your change will be confirmed when the connection returns.',
              ),
            )
        : undefined,
      state.toggleFailed
        ? h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(t('Unable to update this task. Try again.'))
        : undefined,
      options.canWrite
        ? renderTaskForm(h, { model: state, handlers: options.handlers, t })
        : undefined,
      options.canWrite
        ? renderNoteForm(h, state, options.handlers, t)
        : undefined,
      renderActivitiesBody(
        h,
        state,
        options.items,
        options.canWrite,
        options.handlers.onToggleTask,
        t,
      ),
    );
};
