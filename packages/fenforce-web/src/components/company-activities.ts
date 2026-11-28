import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Option, Schema, Stream } from 'effect';
import type {
  AccountActivity,
  AccountActivityFailureCode,
} from '../domain/account-activity.ts';
import {
  AccountActivityFailureCodeSchema,
  AccountActivitySchema,
  NOTE_BODY_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateDueDate,
  validateNoteBody,
  validateTaskTitle,
  WatchAccountActivitiesUpdateSchema,
} from '../domain/account-activity.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { KitCheckbox } from '../kit/checkbox.ts';
import { KitField } from '../kit/field.ts';
import {
  inputControlStyle,
  inputInvalidStyle,
  KitInput,
} from '../kit/input.ts';
import { sx } from '../kit/sx.ts';
import {
  CreateAccountNoteCommand,
  CreateAccountTaskCommand,
  CreateActivityOutcome,
} from '../pages/objects/account-activity-commands.ts';
import {
  ToggleAccountTaskCommand,
  ToggleActivityTaskOutcome,
} from '../pages/objects/account-activity-toggle-command.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { AccountActivityService } from '../services/account-activity-service.ts';
import { controlStyles } from './control-styles.ts';

const ActivitiesMessage = UiSchema.TaggedEnum({
  FeedUpdated: { update: WatchAccountActivitiesUpdateSchema },
  UpdatedTaskTitle: { value: Schema.String },
  UpdatedTaskDueDate: { value: Schema.String },
  SubmittedTask: {},
  ReceivedTaskOutcome: { outcome: CreateActivityOutcome },
  UpdatedNoteBody: { value: Schema.String },
  SubmittedNote: {},
  ReceivedNoteOutcome: { outcome: CreateActivityOutcome },
  ToggledTask: { activityId: Schema.String, checked: Schema.Boolean },
  ReceivedToggleOutcome: { outcome: ToggleActivityTaskOutcome },
});

type ActivitiesMessageValue = typeof ActivitiesMessage.Type;

const ActivitiesModelSchema = Schema.Struct({
  loading: Schema.Boolean,
  loadFailed: Schema.Boolean,
  activities: Schema.Array(AccountActivitySchema),
  taskTitle: Schema.String,
  taskDueDate: Schema.String,
  taskTitleInvalid: Schema.Boolean,
  taskDueDateInvalid: Schema.Boolean,
  taskSaving: Schema.Boolean,
  taskErrorCode: Schema.NullOr(AccountActivityFailureCodeSchema),
  noteBody: Schema.String,
  noteInvalid: Schema.Boolean,
  noteSaving: Schema.Boolean,
  noteErrorCode: Schema.NullOr(AccountActivityFailureCodeSchema),
  togglingIds: Schema.Array(Schema.String),
  toggleFailed: Schema.Boolean,
});

type ActivitiesModel = typeof ActivitiesModelSchema.Type;

const resolveTaskError = (
  code: AccountActivityFailureCode | null,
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

const resolveNoteError = (
  code: AccountActivityFailureCode | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  return code === 'INVALID_NOTE_BODY'
    ? t('Enter a note between 1 and 10,000 characters.')
    : t('Unable to save this activity. Try again.');
};

const renderTaskForm = (
  h: Html.H<ActivitiesMessageValue>,
  model: ActivitiesModel,
  canWrite: boolean,
  t: Translator,
) => {
  if (!canWrite) {
    return null;
  }

  const taskError = resolveTaskError(model.taskErrorCode, t);

  return h.form
    .class(sx(controlStyles.form))
    .on('submit', ActivitiesMessage.SubmittedTask())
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
                onUpdate: ({ value }) =>
                  ActivitiesMessage.UpdatedTaskTitle({ value }),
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
                onUpdate: ({ value }) =>
                  ActivitiesMessage.UpdatedTaskDueDate({ value }),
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

const renderNoteForm = (
  h: Html.H<ActivitiesMessageValue>,
  model: ActivitiesModel,
  canWrite: boolean,
  t: Translator,
) => {
  if (!canWrite) {
    return null;
  }

  const noteError = resolveNoteError(model.noteErrorCode, t);

  return h.form
    .class(sx(controlStyles.form))
    .on('submit', ActivitiesMessage.SubmittedNote())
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
            .on('input', ({ value }) =>
              ActivitiesMessage.UpdatedNoteBody({ value }),
            );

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

const renderActivityEntry = (
  h: Html.H<ActivitiesMessageValue>,
  entry: AccountActivity,
  canWrite: boolean,
  togglingIds: readonly string[],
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
            onToggle: (nextChecked) =>
              ActivitiesMessage.ToggledTask({
                activityId: entry._id,
                checked: nextChecked,
              }),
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

const renderActivitiesList = (
  h: Html.H<ActivitiesMessageValue>,
  model: ActivitiesModel,
  canWrite: boolean,
  t: Translator,
) => {
  if (model.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Loading activities…'));
  }

  if (model.loadFailed && model.activities.length === 0) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load activities. Try again.'));
  }

  if (model.activities.length === 0) {
    return h.p
      .class(sx(companiesStyles.mutedText))
      .children(t('No tasks or notes yet.'));
  }

  return h.ul
    .class(sx(companiesStyles.recordList))
    .children(
      ...model.activities.map((entry) =>
        renderActivityEntry(h, entry, canWrite, model.togglingIds, t),
      ),
    );
};

export const CompanyActivities = Html.component({
  name: 'CompanyActivities',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    companyId: Schema.String,
    canWrite: Schema.Boolean,
    connected: Schema.Boolean,
  }),
  model: ActivitiesModelSchema,
  message: ActivitiesMessage,
}).make({
  init: () => ({
    loading: true,
    loadFailed: false,
    activities: [],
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
    togglingIds: [],
    toggleFailed: false,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'company-activities-feed',
      `${props.workspaceId}|${props.companyId}`,
      () =>
        AccountActivityService.use((service) =>
          Effect.succeed(
            service.watchList({
              workspaceId: props.workspaceId,
              companyId: props.companyId,
            }),
          ),
        ).pipe(
          Stream.unwrap,
          Stream.map((update) => ActivitiesMessage.FeedUpdated({ update })),
        ),
    ),
  ],
  update: {
    FeedUpdated: ($, { update }) =>
      update._tag === 'Loaded'
        ? $.evolve({
            loading: false,
            loadFailed: false,
            activities: [...update.page.items],
          })
        : $.evolve({
            loading: false,
            loadFailed: true,
          }),
    UpdatedTaskTitle: ($, { value }) =>
      $.evolve({
        taskTitle: value,
        taskTitleInvalid: false,
        taskErrorCode: null,
      }),
    UpdatedTaskDueDate: ($, { value }) =>
      $.evolve({
        taskDueDate: value,
        taskDueDateInvalid: false,
        taskErrorCode: null,
      }),
    SubmittedTask: ($) => {
      if (!$.props.canWrite || $.model.taskSaving) {
        return $.model;
      }

      const validTitle = validateTaskTitle($.model.taskTitle);
      const validDueDate = validateDueDate($.model.taskDueDate);

      if (Option.isNone(validTitle) || Option.isNone(validDueDate)) {
        return $.evolve({
          taskTitleInvalid: Option.isNone(validTitle),
          taskDueDateInvalid: Option.isNone(validDueDate),
          taskErrorCode: null,
        });
      }

      return $.evolve({
        taskSaving: true,
        taskTitleInvalid: false,
        taskDueDateInvalid: false,
        taskErrorCode: null,
      }).run(
        CreateAccountTaskCommand.make({
          workspaceId: $.props.workspaceId,
          companyId: $.props.companyId,
          title: validTitle.value,
          dueDate: validDueDate.value,
        }).pipe(
          Command.map((outcome) =>
            ActivitiesMessage.ReceivedTaskOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedTaskOutcome: ($, { outcome }) =>
      CreateActivityOutcome.match(outcome, {
        Created: () =>
          $.evolve({
            taskSaving: false,
            taskTitle: '',
            taskDueDate: '',
            taskErrorCode: null,
          }),
        Failed: ({ code }) =>
          $.evolve({ taskSaving: false, taskErrorCode: code }),
      }),
    UpdatedNoteBody: ($, { value }) =>
      $.evolve({ noteBody: value, noteInvalid: false, noteErrorCode: null }),
    SubmittedNote: ($) => {
      if (!$.props.canWrite || $.model.noteSaving) {
        return $.model;
      }

      const validBody = validateNoteBody($.model.noteBody);

      if (Option.isNone(validBody)) {
        return $.evolve({ noteInvalid: true, noteErrorCode: null });
      }

      return $.evolve({
        noteSaving: true,
        noteInvalid: false,
        noteErrorCode: null,
      }).run(
        CreateAccountNoteCommand.make({
          workspaceId: $.props.workspaceId,
          companyId: $.props.companyId,
          body: validBody.value,
        }).pipe(
          Command.map((outcome) =>
            ActivitiesMessage.ReceivedNoteOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedNoteOutcome: ($, { outcome }) =>
      CreateActivityOutcome.match(outcome, {
        Created: () =>
          $.evolve({ noteSaving: false, noteBody: '', noteErrorCode: null }),
        Failed: ({ code }) =>
          $.evolve({ noteSaving: false, noteErrorCode: code }),
      }),
    ToggledTask: ($, { activityId, checked }) => {
      if (!$.props.canWrite || $.model.togglingIds.includes(activityId)) {
        return $.model;
      }

      return $.evolve({
        togglingIds: [...$.model.togglingIds, activityId],
        toggleFailed: false,
      }).run(
        ToggleAccountTaskCommand.make({
          workspaceId: $.props.workspaceId,
          activityId,
          status: checked ? 'done' : 'open',
        }).pipe(
          Command.map((outcome) =>
            ActivitiesMessage.ReceivedToggleOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedToggleOutcome: ($, { outcome }) =>
      ToggleActivityTaskOutcome.match(outcome, {
        Toggled: ({ activityId }) =>
          $.evolve({
            togglingIds: $.model.togglingIds.filter((id) => id !== activityId),
            toggleFailed: false,
          }),
        Failed: ({ activityId }) =>
          $.evolve({
            togglingIds: $.model.togglingIds.filter((id) => id !== activityId),
            toggleFailed: true,
          }),
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    const anyPending =
      model.taskSaving || model.noteSaving || model.togglingIds.length > 0;

    return h.section
      .attr('aria-label', t('Activities'))
      .class(sx(companiesStyles.savedViewsBox))
      .children(
        h.h2
          .class(sx(companiesStyles.toolbarHeading))
          .children(t('Activities')),
        anyPending && !h.props.connected
          ? h.p
              .attr('role', 'status')
              .class(sx(controlStyles.status))
              .children(
                t(
                  'Reconnecting… Your change will be confirmed when the connection returns.',
                ),
              )
          : undefined,
        model.toggleFailed
          ? h.p
              .attr('role', 'alert')
              .class(sx(controlStyles.alert))
              .children(t('Unable to update this task. Try again.'))
          : undefined,
        renderTaskForm(h, model, h.props.canWrite, t),
        renderNoteForm(h, model, h.props.canWrite, t),
        renderActivitiesList(h, model, h.props.canWrite, t),
      );
  },
});
