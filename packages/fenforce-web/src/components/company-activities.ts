// traits-ignore-file represent-missing-lookups-explicitly: Nullable activity error and dueDate fields mirror Convex schema wire payloads.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Schema, Stream } from 'effect';
import {
  AccountActivityFailureCodeSchema,
  AccountActivitySchema,
  WatchAccountActivitiesUpdateSchema,
} from '../domain/account-activity.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import {
  CreateAccountNoteCommand,
  CreateAccountTaskCommand,
  CreateActivityOutcome,
} from '../pages/objects/account-activity-commands.ts';
import {
  ToggleAccountTaskCommand,
  ToggleActivityTaskOutcome,
} from '../pages/objects/account-activity-toggle-command.ts';
import { AccountActivityService } from '../services/account-activity-service.ts';
import {
  ACTIVITY_INITIAL_STATE,
  ACTIVITY_SHARED_MODEL_FIELDS,
  applyFeedWatchUpdate,
  CLEAR_NOTE_FORM_PATCH,
  CLEAR_TASK_FORM_PATCH,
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

const ActivitiesModelSchema = Schema.Struct({
  ...ACTIVITY_SHARED_MODEL_FIELDS,
  activities: Schema.Array(AccountActivitySchema),
  taskErrorCode: Schema.NullOr(AccountActivityFailureCodeSchema),
  noteErrorCode: Schema.NullOr(AccountActivityFailureCodeSchema),
});

const issueAccountTaskCommand = (
  workspaceId: string,
  companyId: string,
  title: string,
  dueDate: string | null,
) =>
  CreateAccountTaskCommand.make({
    workspaceId,
    companyId,
    title,
    dueDate,
  }).pipe(
    Command.map((outcome) =>
      ActivitiesMessage.ReceivedTaskOutcome({ outcome }),
    ),
  );

const issueAccountNoteCommand = (
  workspaceId: string,
  companyId: string,
  body: string,
) =>
  CreateAccountNoteCommand.make({ workspaceId, companyId, body }).pipe(
    Command.map((outcome) =>
      ActivitiesMessage.ReceivedNoteOutcome({ outcome }),
    ),
  );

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
  init: () => ({ ...ACTIVITY_INITIAL_STATE, activities: [] }),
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
      $.evolve(
        applyFeedWatchUpdate(update, (activities) => ({
          loading: false,
          loadFailed: false,
          activities,
        })),
      ),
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
      const plan = planTaskSubmission(
        $.props.canWrite,
        $.model.taskSaving,
        $.model.taskTitle,
        $.model.taskDueDate,
      );

      if (TaskSubmissionPlan.guards.Skip(plan)) {
        return $.model;
      }

      if (TaskSubmissionPlan.guards.Invalid(plan)) {
        return $.evolve(plan.patch);
      }

      return $.evolve(plan.patch).run(
        issueAccountTaskCommand(
          $.props.workspaceId,
          $.props.companyId,
          plan.title,
          plan.dueDate,
        ),
      );
    },
    ReceivedTaskOutcome: ($, { outcome }) =>
      CreateActivityOutcome.guards.Created(outcome)
        ? $.evolve(CLEAR_TASK_FORM_PATCH)
        : $.evolve({ taskSaving: false, taskErrorCode: outcome.code }),
    UpdatedNoteBody: ($, { value }) =>
      $.evolve({ noteBody: value, noteInvalid: false, noteErrorCode: null }),
    SubmittedNote: ($) => {
      const plan = planNoteSubmission(
        $.props.canWrite,
        $.model.noteSaving,
        $.model.noteBody,
      );

      if (NoteSubmissionPlan.guards.Skip(plan)) {
        return $.model;
      }

      if (NoteSubmissionPlan.guards.Invalid(plan)) {
        return $.evolve(plan.patch);
      }

      return $.evolve(plan.patch).run(
        issueAccountNoteCommand(
          $.props.workspaceId,
          $.props.companyId,
          plan.body,
        ),
      );
    },
    ReceivedNoteOutcome: ($, { outcome }) =>
      CreateActivityOutcome.guards.Created(outcome)
        ? $.evolve(CLEAR_NOTE_FORM_PATCH)
        : $.evolve({ noteSaving: false, noteErrorCode: outcome.code }),
    ToggledTask: ($, { activityId, checked }) => {
      const plan = planTaskToggle({
        canWrite: $.props.canWrite,
        togglingIds: $.model.togglingIds,
        activityId,
        checked,
      });

      return TaskTogglePlan.guards.Skip(plan)
        ? $.model
        : $.evolve(plan.patch).run(
            ToggleAccountTaskCommand.make({
              workspaceId: $.props.workspaceId,
              activityId,
              status: plan.status,
            }).pipe(
              Command.map((outcome) =>
                ActivitiesMessage.ReceivedToggleOutcome({ outcome }),
              ),
            ),
          );
    },
    ReceivedToggleOutcome: ($, { outcome }) =>
      $.evolve(
        settleTogglePatch({
          togglingIds: $.model.togglingIds,
          activityId: outcome.activityId,
          toggleFailed: ToggleActivityTaskOutcome.guards.Failed(outcome),
        }),
      ),
  },
  view: (h, model) =>
    renderActivitiesPanel(h, {
      state: model,
      items: model.activities,
      canWrite: h.props.canWrite,
      connected: h.props.connected,
      handlers: {
        onTaskTitle: (value) => ActivitiesMessage.UpdatedTaskTitle({ value }),
        onDueDate: (value) => ActivitiesMessage.UpdatedTaskDueDate({ value }),
        onSubmitTask: ActivitiesMessage.SubmittedTask(),
        onNoteBody: (value) => ActivitiesMessage.UpdatedNoteBody({ value }),
        onSubmitNote: ActivitiesMessage.SubmittedNote(),
        onToggleTask: (activityId, checked) =>
          ActivitiesMessage.ToggledTask({ activityId, checked }),
      },
      t: makeTranslator(h.props.locale),
    }),
});
