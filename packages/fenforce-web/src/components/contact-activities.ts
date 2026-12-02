// traits-ignore-file represent-missing-lookups-explicitly: Nullable activity error and dueDate fields mirror Convex schema wire payloads.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Schema, Stream } from 'effect';
import {
  ContactActivityFailureCodeSchema,
  ContactActivitySchema,
  WatchContactActivitiesUpdateSchema,
} from '../domain/contact-activity.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import {
  CreateContactActivityOutcome,
  CreateContactNoteCommand,
  CreateContactTaskCommand,
} from '../pages/objects/contact-activity-commands.ts';
import {
  ToggleContactTaskCommand,
  ToggleContactTaskOutcome,
} from '../pages/objects/contact-activity-toggle-command.ts';
import { ContactActivityService } from '../services/contact-activity-service.ts';
import {
  ACTIVITY_INITIAL_STATE,
  ACTIVITY_SHARED_MODEL_FIELDS,
  activityDraftFieldPatch,
  applyFeedWatchUpdate,
  CLEAR_NOTE_FORM_PATCH,
  CLEAR_TASK_FORM_PATCH,
  makeDraftFieldHandlers,
  NoteSubmissionPlan,
  planNoteSubmission,
  planTaskSubmission,
  planTaskToggle,
  renderActivitiesPanel,
  settleTogglePatch,
  TaskSubmissionPlan,
  TaskTogglePlan,
} from './object-activities-shared.ts';

const ActivitiesMessage = UiSchema.TaggedEnum({
  FeedUpdated: { update: WatchContactActivitiesUpdateSchema },
  ChangedDraft: {
    field: Schema.Literals(['taskTitle', 'taskDueDate', 'noteBody']),
    value: Schema.String,
  },
  SubmittedEntry: { kind: Schema.Literals(['task', 'note']) },
  ReceivedTaskOutcome: { outcome: CreateContactActivityOutcome },
  ReceivedNoteOutcome: { outcome: CreateContactActivityOutcome },
  ToggledTask: { activityId: Schema.String, checked: Schema.Boolean },
  ReceivedToggleOutcome: { outcome: ToggleContactTaskOutcome },
});

const ActivitiesModelSchema = Schema.Struct({
  ...ACTIVITY_SHARED_MODEL_FIELDS,
  items: Schema.Array(ContactActivitySchema),
  taskErrorCode: Schema.NullOr(ContactActivityFailureCodeSchema),
  noteErrorCode: Schema.NullOr(ContactActivityFailureCodeSchema),
});

type ContactActivitiesModel = typeof ActivitiesModelSchema.Type;

type ContactActivitiesMessageValue = typeof ActivitiesMessage.Type;

const watchContactActivityUpdates = (workspaceId: string, contactId: string) =>
  ContactActivityService.use((service) =>
    Effect.succeed(service.watchList({ workspaceId, contactId })),
  ).pipe(
    Stream.unwrap,
    Stream.map((update) => ActivitiesMessage.FeedUpdated({ update })),
  );

const runCreateContactTask = (
  workspaceId: string,
  contactId: string,
  title: string,
  dueDate: string | null,
) =>
  CreateContactTaskCommand.make({
    workspaceId,
    contactId,
    title,
    dueDate,
  }).pipe(
    Command.map((outcome) =>
      ActivitiesMessage.ReceivedTaskOutcome({ outcome }),
    ),
  );

const runCreateContactNote = (
  workspaceId: string,
  contactId: string,
  body: string,
) =>
  CreateContactNoteCommand.make({
    workspaceId,
    contactId,
    body,
  }).pipe(
    Command.map((outcome) =>
      ActivitiesMessage.ReceivedNoteOutcome({ outcome }),
    ),
  );

const runToggleContactTask = (
  workspaceId: string,
  activityId: string,
  status: 'open' | 'done',
) =>
  ToggleContactTaskCommand.make({
    workspaceId,
    activityId,
    status,
  }).pipe(
    Command.map((outcome) =>
      ActivitiesMessage.ReceivedToggleOutcome({ outcome }),
    ),
  );

const renderContactActivities = (
  h: Html.H<ContactActivitiesMessageValue>,
  model: ContactActivitiesModel,
  canWrite: boolean,
  connected: boolean,
  locale: typeof SupportedLocaleSchema.Type,
) =>
  renderActivitiesPanel(h, {
    state: model,
    items: model.items,
    canWrite,
    connected,
    handlers: makeDraftFieldHandlers({
      onDraft: (field, value) =>
        ActivitiesMessage.ChangedDraft({ field, value }),
      onSubmitTask: ActivitiesMessage.SubmittedEntry({ kind: 'task' }),
      onSubmitNote: ActivitiesMessage.SubmittedEntry({ kind: 'note' }),
      onToggleTask: (activityId, checked) =>
        ActivitiesMessage.ToggledTask({ activityId, checked }),
    }),
    t: makeTranslator(locale),
  });

export const ContactActivities = Html.component({
  name: 'ContactActivities',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    contactId: Schema.String,
    canWrite: Schema.Boolean,
    connected: Schema.Boolean,
  }),
  model: ActivitiesModelSchema,
  message: ActivitiesMessage,
}).make({
  init: () => ({ ...ACTIVITY_INITIAL_STATE, items: [] }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'contact-activities-feed',
      `${props.workspaceId}|${props.contactId}`,
      () => watchContactActivityUpdates(props.workspaceId, props.contactId),
    ),
  ],
  update: {
    FeedUpdated: ($, { update }) =>
      $.evolve(
        applyFeedWatchUpdate(update, (items) => ({
          loading: false,
          loadFailed: false,
          items,
        })),
      ),
    ChangedDraft: ($, { field, value }) =>
      $.evolve(activityDraftFieldPatch(field, value)),
    ReceivedToggleOutcome: ($, { outcome }) =>
      $.evolve(
        settleTogglePatch({
          togglingIds: $.model.togglingIds,
          activityId: outcome.activityId,
          toggleFailed: ToggleContactTaskOutcome.guards.Failed(outcome),
        }),
      ),
    ToggledTask: ($, { activityId, checked }) => {
      const plan = planTaskToggle({
        canWrite: $.props.canWrite,
        togglingIds: $.model.togglingIds,
        activityId,
        checked,
      });

      if (TaskTogglePlan.guards.Skip(plan)) {
        return $.model;
      }

      return $.evolve(plan.patch).run(
        runToggleContactTask($.props.workspaceId, activityId, plan.status),
      );
    },
    SubmittedEntry: ($, { kind }) => {
      if (kind === 'task') {
        const plan = planTaskSubmission(
          $.props.canWrite,
          $.model.taskSaving,
          $.model.taskTitle,
          $.model.taskDueDate,
        );

        if (TaskSubmissionPlan.guards.Run(plan)) {
          return $.evolve(plan.patch).run(
            runCreateContactTask(
              $.props.workspaceId,
              $.props.contactId,
              plan.title,
              plan.dueDate,
            ),
          );
        }

        return TaskSubmissionPlan.guards.Invalid(plan)
          ? $.evolve(plan.patch)
          : $.model;
      }

      const plan = planNoteSubmission(
        $.props.canWrite,
        $.model.noteSaving,
        $.model.noteBody,
      );

      if (NoteSubmissionPlan.guards.Run(plan)) {
        return $.evolve(plan.patch).run(
          runCreateContactNote(
            $.props.workspaceId,
            $.props.contactId,
            plan.body,
          ),
        );
      }

      return NoteSubmissionPlan.guards.Invalid(plan)
        ? $.evolve(plan.patch)
        : $.model;
    },
    ReceivedTaskOutcome: ($, { outcome }) =>
      CreateContactActivityOutcome.guards.Created(outcome)
        ? $.evolve(CLEAR_TASK_FORM_PATCH)
        : $.evolve({
            taskSaving: false,
            taskTitleInvalid: outcome.code === 'INVALID_TASK_TITLE',
            taskDueDateInvalid: outcome.code === 'INVALID_DUE_DATE',
            taskErrorCode: outcome.code,
          }),
    ReceivedNoteOutcome: ($, { outcome }) =>
      CreateContactActivityOutcome.guards.Created(outcome)
        ? $.evolve(CLEAR_NOTE_FORM_PATCH)
        : $.evolve({
            noteSaving: false,
            noteInvalid: outcome.code === 'INVALID_NOTE_BODY',
            noteErrorCode: outcome.code,
          }),
  },
  view: (h, model) =>
    renderContactActivities(
      h,
      model,
      h.props.canWrite,
      h.props.connected,
      h.props.locale,
    ),
});
