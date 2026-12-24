// traits-ignore-file represent-missing-lookups-explicitly: Nullable activeViewId and error fields mirror saved view query and DOM control state.
// traits-ignore-file model-exclusive-phases-as-variants: Flat saved-views model preserves orthogonal list, save-form draft, and delete-confirm state.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import { Option, Schema, Stream } from 'effect';
import { controlStyles } from '../../components/control-styles.ts';
import type {
  AccountViewFailureCode,
  AccountViewRecord,
} from '../../domain/account-query.ts';
import {
  ACCOUNT_VIEW_NAME_MAX_LENGTH,
  AccountListQuerySchema,
  AccountViewFailureCodeSchema,
  AccountViewRecordSchema,
  fromAccountViewConfiguration,
  isDefaultAccountListQuery,
  validateAccountViewName,
} from '../../domain/account-query.ts';
import { mergeById } from '../../domain/convex-page.ts';
import { SupportedLocaleSchema } from '../../domain/locale.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { KitCheckbox } from '../../kit/checkbox.ts';
import { KitField } from '../../kit/field.ts';
import { plusIcon, trashIcon } from '../../kit/icons.ts';
import { KitInput } from '../../kit/input.ts';
import { sx } from '../../kit/sx.ts';
import {
  ListAccountViewsCommand,
  ListAccountViewsOutcome,
} from './account-view-list-command.ts';
import {
  RemoveAccountViewCommand,
  RemoveAccountViewOutcome,
  SaveAccountViewCommand,
  SaveAccountViewOutcome,
} from './account-view-mutation-commands.ts';
import { companiesStyles } from './companies-styles.ts';

const SAVE_TRIGGER_REF = Html.ref('save-view-trigger', 'button');
const SAVE_NAME_INPUT_REF = Html.ref('save-view-name', 'input');
const CANCEL_DELETE_REF = Html.ref('cancel-delete-view', 'button');

const ConfirmDeleteSchema = Schema.Struct({
  viewId: Schema.String,
  name: Schema.String,
  revision: Schema.Finite,
});

const ViewsEvents = UiSchema.TaggedEnum({
  AppliedView: { viewId: Schema.String, query: AccountListQuerySchema },
  ClearedView: {},
  SavedActiveView: { viewId: Schema.String },
  DetachedView: {},
});

const ViewsMessage = UiSchema.TaggedEnum({
  WorkspaceChanged: { workspaceId: Schema.String },
  ReceivedListOutcome: { outcome: ListAccountViewsOutcome },
  ClickedAllCompanies: {},
  ClickedView: { view: AccountViewRecordSchema },
  ClickedLoadMore: {},
  OpenedSaveForm: {},
  CancelledSaveForm: {},
  UpdatedViewName: { value: Schema.String },
  ToggledShareWithWorkspace: { checked: Schema.Boolean },
  SubmittedSaveForm: {},
  ReceivedSaveOutcome: { outcome: SaveAccountViewOutcome },
  ClickedDeleteTrigger: { view: AccountViewRecordSchema },
  CancelledDelete: {},
  ConfirmedDelete: {},
  ClickedReloadViews: {},
  ReceivedRemoveOutcome: { outcome: RemoveAccountViewOutcome },
  CompletedFocus: {},
});

type ViewsMessageValue = typeof ViewsMessage.Type;

const ViewsModelSchema = Schema.Struct({
  views: Schema.Array(AccountViewRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  loading: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadFailed: Schema.Boolean,
  saveOpen: Schema.Boolean,
  viewName: Schema.String,
  shareWithWorkspace: Schema.Boolean,
  saving: Schema.Boolean,
  nameInvalid: Schema.Boolean,
  saveErrorCode: Schema.NullOr(AccountViewFailureCodeSchema),
  confirmDelete: Schema.NullOr(ConfirmDeleteSchema),
  deleting: Schema.Boolean,
  deleteErrorCode: Schema.NullOr(AccountViewFailureCodeSchema),
  requestId: Schema.Finite,
});

type ViewsModel = typeof ViewsModelSchema.Type;

const issueListViews = (
  workspaceId: string,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  ListAccountViewsCommand.make({
    workspaceId,
    cursor,
    append,
    requestId,
  }).pipe(
    Command.map((outcome) => ViewsMessage.ReceivedListOutcome({ outcome })),
  );

const resolveSaveErrorMessage = (
  nameInvalid: boolean,
  code: AccountViewFailureCode | null,
  t: Translator,
): string | undefined => {
  if (nameInvalid || code === 'INVALID_VIEW_NAME') {
    return t('Enter a view name of up to 100 characters.');
  }

  if (code !== null) {
    return t('Unable to save this view. Try again.');
  }

  return undefined;
};

const resolveDeleteErrorMessage = (
  code: AccountViewFailureCode | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  if (code === 'REVISION_CONFLICT') {
    return t('This view changed. Cancel and try again.');
  }

  return t('Unable to delete this view. Try again.');
};

const renderViewItem = (
  h: Html.H<ViewsMessageValue>,
  options: {
    readonly view: AccountViewRecord;
    readonly activeViewId: string | null;
    readonly canShareViews: boolean;
    readonly t: Translator;
  },
) => {
  const { view, activeViewId, canShareViews, t } = options;
  const isActive = activeViewId === view._id;
  const canDelete = view.scope === 'private' || canShareViews;

  const selectButton = KitButton(h, {
    variant: isActive ? 'primary' : 'secondary',
    size: 'sm',
    onPress: ViewsMessage.ClickedView({ view }),
  });

  const activeSelectButton = isActive
    ? selectButton.attr('aria-current', 'true')
    : selectButton;

  return h.div
    .key(view._id)
    .class(sx(companiesStyles.viewItem))
    .children(
      activeSelectButton.children(view.name),
      view.scope === 'workspace'
        ? h.span.class(sx(companiesStyles.sharedBadge)).children(t('Shared'))
        : undefined,
      canDelete
        ? KitButton(h, {
            variant: 'ghost',
            size: 'sm',
            onPress: ViewsMessage.ClickedDeleteTrigger({ view }),
          })
            .attr('aria-label', `${t('Delete view')} ${view.name}`)
            .children(trashIcon(h))
        : undefined,
    );
};

const renderSaveForm = (
  h: Html.H<ViewsMessageValue>,
  options: {
    readonly model: ViewsModel;
    readonly canShareViews: boolean;
    readonly t: Translator;
  },
) => {
  const { model, canShareViews, t } = options;

  if (!model.saveOpen) {
    return null;
  }

  const saveError = resolveSaveErrorMessage(
    model.nameInvalid,
    model.saveErrorCode,
    t,
  );

  return h.form
    .attr('aria-label', t('Save view'))
    .class(sx(companiesStyles.inlineCard))
    .on('submit', ViewsMessage.SubmittedSaveForm())
    .children(
      KitField(h, {
        key: 'save-view-name-field',
        label: t('View name'),
        invalid: model.nameInvalid,
        errorMessage: model.nameInvalid
          ? t('Enter a view name of up to 100 characters.')
          : undefined,
        control: (field) =>
          KitInput(h, {
            element: field.control(h.input).ref(SAVE_NAME_INPUT_REF),
            props: { value: model.viewName, disabled: model.saving },
            maxLength: ACCOUNT_VIEW_NAME_MAX_LENGTH,
            required: true,
            invalid: model.nameInvalid,
            onUpdate: ({ value }) => ViewsMessage.UpdatedViewName({ value }),
          }),
      }),
      canShareViews
        ? KitCheckbox(h, {
            label: t('Share with workspace'),
            checked: model.shareWithWorkspace,
            disabled: model.saving,
            onToggle: (checked) =>
              ViewsMessage.ToggledShareWithWorkspace({ checked }),
          })
        : undefined,
      !model.nameInvalid && saveError !== undefined
        ? h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(saveError)
        : undefined,
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          disabled: model.saving,
          onPress: ViewsMessage.CancelledSaveForm(),
        }).children(t('Cancel')),
        KitButton(h, {
          variant: 'primary',
          size: 'sm',
          type: 'submit',
          disabled: model.saving,
          focusableWhenDisabled: true,
        }).children(model.saving ? t('Saving…') : t('Save view')),
      ),
    );
};

const renderConfirmDelete = (
  h: Html.H<ViewsMessageValue>,
  model: ViewsModel,
  t: Translator,
) => {
  if (model.confirmDelete === null) {
    return null;
  }

  const deleteError = resolveDeleteErrorMessage(model.deleteErrorCode, t);

  return h.section
    .attr('aria-label', t('Confirm delete view'))
    .class(sx(companiesStyles.confirmRegion))
    .children(
      h.div
        .class(sx(companiesStyles.headingGroup))
        .children(
          h.span.children(
            `${t('Delete the view')} "${model.confirmDelete.name}"?`,
          ),
          deleteError === undefined
            ? undefined
            : h.p
                .attr('role', 'alert')
                .class(sx(controlStyles.alert))
                .children(deleteError),
        ),
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          disabled: model.deleting,
          onPress: ViewsMessage.CancelledDelete(),
        })
          .ref(CANCEL_DELETE_REF)
          .children(t('Cancel')),
        KitButton(h, {
          variant: 'danger',
          size: 'sm',
          disabled: model.deleting,
          onPress: ViewsMessage.ConfirmedDelete(),
        }).children(model.deleting ? t('Deleting…') : t('Delete view')),
      ),
    );
};

export const CompanySavedViews = Html.component({
  name: 'CompanySavedViews',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    query: AccountListQuerySchema,
    activeViewId: Schema.NullOr(Schema.String),
    canFilterOwner: Schema.Boolean,
    canShareViews: Schema.Boolean,
  }),
  model: ViewsModelSchema,
  message: ViewsMessage,
  events: ViewsEvents,
}).make({
  init: () => ({
    views: [],
    isDone: true,
    continueCursor: null,
    loading: true,
    loadingMore: false,
    loadFailed: false,
    saveOpen: false,
    viewName: '',
    shareWithWorkspace: false,
    saving: false,
    nameInvalid: false,
    saveErrorCode: null,
    confirmDelete: null,
    deleting: false,
    deleteErrorCode: null,
    requestId: 1,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'saved-views-workspace',
      props.workspaceId,
      (workspaceId) =>
        Stream.succeed(ViewsMessage.WorkspaceChanged({ workspaceId })),
    ),
  ],
  update: {
    WorkspaceChanged: ($, { workspaceId }) => {
      const requestId = $.model.requestId + 1;

      return $.evolve({
        views: [],
        isDone: true,
        continueCursor: null,
        loading: true,
        loadingMore: false,
        loadFailed: false,
        saveOpen: false,
        viewName: '',
        shareWithWorkspace: false,
        saving: false,
        nameInvalid: false,
        saveErrorCode: null,
        confirmDelete: null,
        deleting: false,
        deleteErrorCode: null,
        requestId,
      }).run(issueListViews(workspaceId, null, false, requestId));
    },
    ReceivedListOutcome: ($, { outcome }) =>
      outcome.requestId === $.model.requestId
        ? ListAccountViewsOutcome.match(outcome, {
            ListedViews: ({ page, append }) =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: false,
                views: append
                  ? mergeById($.model.views, page.items, (view) => view._id)
                  : [...page.items],
                isDone: page.isDone,
                continueCursor: page.isDone ? null : page.continueCursor,
              }),
            ListViewsFailed: () =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: $.model.views.length === 0,
              }),
          })
        : $.model,
    ClickedAllCompanies: ($) => $.emit(ViewsEvents.ClearedView()),
    ClickedView: ($, { view }) =>
      $.emit(
        ViewsEvents.AppliedView({
          viewId: view._id,
          query: fromAccountViewConfiguration(
            view.configuration,
            $.props.canFilterOwner,
          ),
        }),
      ),
    ClickedLoadMore: ($) => {
      if (
        $.model.isDone ||
        $.model.continueCursor === null ||
        $.model.loadingMore
      ) {
        return $.model;
      }

      const requestId = $.model.requestId + 1;

      return $.evolve({ loadingMore: true, requestId }).run(
        issueListViews(
          $.props.workspaceId,
          $.model.continueCursor,
          true,
          requestId,
        ),
      );
    },
    OpenedSaveForm: ($) =>
      $.evolve({
        saveOpen: true,
        viewName: '',
        shareWithWorkspace: false,
        nameInvalid: false,
        saveErrorCode: null,
      }).run(
        HtmlCommand.focus(SAVE_NAME_INPUT_REF, () =>
          ViewsMessage.CompletedFocus(),
        ),
      ),
    CancelledSaveForm: ($) =>
      $.evolve({
        saveOpen: false,
        viewName: '',
        shareWithWorkspace: false,
        nameInvalid: false,
        saveErrorCode: null,
      }).run(
        HtmlCommand.focus(SAVE_TRIGGER_REF, () =>
          ViewsMessage.CompletedFocus(),
        ),
      ),
    UpdatedViewName: ($, { value }) =>
      $.evolve({ viewName: value, nameInvalid: false, saveErrorCode: null }),
    ToggledShareWithWorkspace: ($, { checked }) =>
      $.evolve({ shareWithWorkspace: checked }),
    SubmittedSaveForm: ($) => {
      if ($.model.saving) {
        return $.model;
      }

      const validName = validateAccountViewName($.model.viewName);

      if (Option.isNone(validName)) {
        return $.evolve({ nameInvalid: true, saveErrorCode: null });
      }

      const scope =
        $.props.canShareViews && $.model.shareWithWorkspace
          ? 'workspace'
          : 'private';

      return $.evolve({
        saving: true,
        nameInvalid: false,
        saveErrorCode: null,
      }).run(
        SaveAccountViewCommand.make({
          workspaceId: $.props.workspaceId,
          name: validName.value,
          scope,
          query: $.props.query,
        }).pipe(
          Command.map((outcome) =>
            ViewsMessage.ReceivedSaveOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedSaveOutcome: ($, { outcome }) =>
      SaveAccountViewOutcome.match(outcome, {
        SavedView: ({ viewId }) => {
          const requestId = $.model.requestId + 1;

          return $.evolve({
            saveOpen: false,
            viewName: '',
            shareWithWorkspace: false,
            saving: false,
            nameInvalid: false,
            saveErrorCode: null,
            requestId,
          })
            .emit(ViewsEvents.SavedActiveView({ viewId }))
            .run(issueListViews($.props.workspaceId, null, false, requestId));
        },
        SaveViewFailed: ({ code }) =>
          $.evolve({
            saving: false,
            nameInvalid: code === 'INVALID_VIEW_NAME',
            saveErrorCode: code,
          }),
      }),
    ClickedDeleteTrigger: ($, { view }) =>
      $.evolve({
        confirmDelete: {
          viewId: view._id,
          name: view.name,
          revision: view.revision,
        },
        deleting: false,
        deleteErrorCode: null,
      }).run(
        HtmlCommand.focus(CANCEL_DELETE_REF, () =>
          ViewsMessage.CompletedFocus(),
        ),
      ),
    CancelledDelete: ($) => {
      if ($.model.deleteErrorCode !== 'REVISION_CONFLICT') {
        return $.evolve({
          confirmDelete: null,
          deleting: false,
          deleteErrorCode: null,
        });
      }

      const requestId = $.model.requestId + 1;

      return $.evolve({
        confirmDelete: null,
        deleting: false,
        deleteErrorCode: null,
        requestId,
      }).run(issueListViews($.props.workspaceId, null, false, requestId));
    },
    ConfirmedDelete: ($) => {
      if ($.model.confirmDelete === null || $.model.deleting) {
        return $.model;
      }

      return $.evolve({ deleting: true, deleteErrorCode: null }).run(
        RemoveAccountViewCommand.make({
          workspaceId: $.props.workspaceId,
          viewId: $.model.confirmDelete.viewId,
          expectedRevision: $.model.confirmDelete.revision,
        }).pipe(
          Command.map((outcome) =>
            ViewsMessage.ReceivedRemoveOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedRemoveOutcome: ($, { outcome }) =>
      RemoveAccountViewOutcome.match(outcome, {
        RemovedView: ({ viewId }) => {
          const requestId = $.model.requestId + 1;

          const next = $.evolve({
            confirmDelete: null,
            deleting: false,
            deleteErrorCode: null,
            views: $.model.views.filter((item) => item._id !== viewId),
            requestId,
          }).run(issueListViews($.props.workspaceId, null, false, requestId));

          return viewId === $.props.activeViewId
            ? next.emit(ViewsEvents.DetachedView())
            : next;
        },
        RemoveViewFailed: ({ code }) =>
          $.evolve({ deleting: false, deleteErrorCode: code }),
      }),
    CompletedFocus: ($) => $.model,
    ClickedReloadViews: ($) => {
      const requestId = $.model.requestId + 1;

      return $.evolve({
        loading: true,
        loadFailed: false,
        requestId,
      }).run(issueListViews($.props.workspaceId, null, false, requestId));
    },
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    const allCompaniesSelected =
      h.props.activeViewId === null && isDefaultAccountListQuery(h.props.query);

    const allCompaniesButton = KitButton(h, {
      variant: allCompaniesSelected ? 'primary' : 'secondary',
      size: 'sm',
      onPress: ViewsMessage.ClickedAllCompanies(),
    });

    const activeAllCompaniesButton = allCompaniesSelected
      ? allCompaniesButton.attr('aria-current', 'true')
      : allCompaniesButton;

    return h.section.class(sx(companiesStyles.savedViewsBox)).children(
      h.nav
        .attr('aria-label', t('Saved views'))
        .class(sx(companiesStyles.viewList))
        .children(
          activeAllCompaniesButton.children(t('All companies')),
          ...model.views.map((view) =>
            renderViewItem(h, {
              view,
              activeViewId: h.props.activeViewId,
              canShareViews: h.props.canShareViews,
              t,
            }),
          ),
          !model.isDone && model.continueCursor !== null
            ? KitButton(h, {
                variant: 'ghost',
                size: 'sm',
                disabled: model.loadingMore,
                onPress: ViewsMessage.ClickedLoadMore(),
              }).children(t('Load more views'))
            : undefined,
          model.saveOpen
            ? undefined
            : KitButton(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: ViewsMessage.OpenedSaveForm(),
              })
                .ref(SAVE_TRIGGER_REF)
                .children(plusIcon(h), t('Save current view')),
        ),
      model.loadFailed
        ? h.div
            .attr('role', 'alert')
            .class(sx(companiesStyles.formActions))
            .children(
              h.span
                .class(sx(controlStyles.alert))
                .children(t('Check your connection and try again.')),
              KitButton(h, {
                variant: 'secondary',
                size: 'sm',
                onPress: ViewsMessage.ClickedReloadViews(),
              }).children(t('Reload')),
            )
        : undefined,
      renderSaveForm(h, {
        model,
        canShareViews: h.props.canShareViews,
        t,
      }),
      renderConfirmDelete(h, model, t),
    );
  },
});
