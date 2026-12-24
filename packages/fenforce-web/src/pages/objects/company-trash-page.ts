// traits-ignore-file represent-missing-lookups-explicitly: Nullable cursor, error, and owner selection fields mirror Convex trash list contracts.
// traits-ignore-file model-exclusive-phases-as-variants: Flat page model preserves orthogonal pagination, owner selections, and per-row errors across live updates.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import { Array, Effect, Option, pipe, Schema, Stream } from 'effect';
import { CompanyHistory } from '../../components/company-history.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type {
  AccountFailureCode,
  AccountRecord,
  EligibleOwner,
} from '../../domain/account.ts';
import {
  AccountFailureCodeSchema,
  AccountRecordSchema,
  EligibleOwnerSchema,
  WatchTrashUpdateSchema,
} from '../../domain/account.ts';
import { mergeById, nextLoadMoreRequest } from '../../domain/convex-page.ts';
import { SupportedLocaleSchema } from '../../domain/locale.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import type { SelectOptionItem } from '../../kit/select.ts';
import { KitSelect } from '../../kit/select.ts';
import { sx } from '../../kit/sx.ts';
import { AccountService } from '../../services/account-service.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import {
  LifecycleAccountOutcome,
  RestoreAccountCommand,
} from './account-lifecycle-commands.ts';
import {
  LoadMoreTrashedAccountsCommand,
  LoadMoreTrashedOutcome,
  ReassignTrashedAccountCommand,
} from './account-trash-commands.ts';
import { companiesStyles } from './companies-styles.ts';
import type { EligibleOwnersEventValue } from './eligible-owners-state.ts';
import {
  EligibleOwnersEvent,
  handleOwnersEvent,
  INITIAL_ELIGIBLE_OWNERS_STATE,
  subscribeOwnersScope,
} from './eligible-owners-state.ts';

const TRASH_HEADING_REF = Html.ref('company-trash-heading', 'h1');

const RowOwnerSelectionSchema = Schema.Struct({
  companyId: Schema.String,
  ownerId: Schema.String,
});

const RowErrorSchema = Schema.Struct({
  companyId: Schema.String,
  code: AccountFailureCodeSchema,
});

const TrashPageMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  TrashUpdated: { update: WatchTrashUpdateSchema },
  OwnersEvent: { event: EligibleOwnersEvent },
  ClickedLoadMoreTrash: {},
  ReceivedLoadMoreTrashOutcome: { outcome: LoadMoreTrashedOutcome },
  ToggledOwnerMenu: { companyId: Schema.String, open: Schema.Boolean },
  SelectedNewOwner: { companyId: Schema.String, ownerId: Schema.String },
  ClickedRestore: { company: AccountRecordSchema },
  ClickedAssignOwner: { company: AccountRecordSchema },
  ReceivedLifecycleOutcome: {
    action: Schema.Literals(['restore', 'reassign']),
    companyId: Schema.String,
    companyName: Schema.String,
    outcome: LifecycleAccountOutcome,
  },
  CompletedFocus: {},
});

type TrashPageMessageValue = typeof TrashPageMessage.Type;

const TrashPageModelSchema = Schema.Struct({
  loading: Schema.Boolean,
  loadFailed: Schema.Boolean,
  loadingMore: Schema.Boolean,
  connected: Schema.Boolean,
  companies: Schema.Array(AccountRecordSchema),
  extraCompanies: Schema.Array(AccountRecordSchema),
  hasLoadedMore: Schema.Boolean,
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  loadMoreRequestId: Schema.Finite,
  restored: Schema.Boolean,
  changedRestoreName: Schema.NullOr(Schema.String),
  pendingCompanyId: Schema.NullOr(Schema.String),
  pendingAction: Schema.NullOr(Schema.Literals(['restore', 'reassign'])),
  selectedOwners: Schema.Array(RowOwnerSelectionSchema),
  rowErrors: Schema.Array(RowErrorSchema),
  ownerMenuCompanyId: Schema.NullOr(Schema.String),
  owners: Schema.Array(EligibleOwnerSchema),
  ownersIsDone: Schema.Boolean,
  ownersCursor: Schema.NullOr(Schema.String),
  ownersLoading: Schema.Boolean,
  ownersLoadingMore: Schema.Boolean,
  ownersRequestId: Schema.Finite,
});

type TrashPageModel = typeof TrashPageModelSchema.Type;

const readSelectedOwnerId = (
  selections: readonly (typeof RowOwnerSelectionSchema.Type)[],
  companyId: string,
): string =>
  Option.match(
    Array.findFirst(selections, (entry) => entry.companyId === companyId),
    {
      onNone: () => '',
      onSome: (entry) => entry.ownerId,
    },
  );

const setSelectedOwnerId = (
  selections: readonly (typeof RowOwnerSelectionSchema.Type)[],
  companyId: string,
  ownerId: string,
) => {
  const withoutCompany = pipe(
    selections,
    Array.filter((entry) => entry.companyId !== companyId),
  );

  return ownerId === ''
    ? withoutCompany
    : [...withoutCompany, { companyId, ownerId }];
};

const readRowError = (
  errors: readonly (typeof RowErrorSchema.Type)[],
  companyId: string,
): AccountFailureCode | null =>
  Option.match(
    Array.findFirst(errors, (entry) => entry.companyId === companyId),
    {
      onNone: () => null,
      onSome: (entry) => entry.code,
    },
  );

const setRowError = (
  errors: readonly (typeof RowErrorSchema.Type)[],
  companyId: string,
  code: AccountFailureCode | null,
) => {
  const withoutCompany = pipe(
    errors,
    Array.filter((entry) => entry.companyId !== companyId),
  );

  return code === null
    ? withoutCompany
    : [...withoutCompany, { companyId, code }];
};

const resolveRowErrorMessage = (
  code: AccountFailureCode | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  if (code === 'INVALID_ACCOUNT_OWNER') {
    return t(
      'The owner is unavailable. A manager must assign an active owner before restoring this company.',
    );
  }

  if (code === 'COMPANY_CHANGED') {
    return t('This company changed. Review the latest details and try again.');
  }

  return t('Unable to update this company. Try again.');
};

const buildNewOwnerItems = (
  owners: readonly EligibleOwner[],
  t: Translator,
): readonly SelectOptionItem[] => [
  { value: '', label: t('Choose an active owner') },
  ...pipe(
    owners,
    Array.map((owner) => ({
      value: owner.memberId,
      label: owner.displayName,
    })),
  ),
];

const renderReassignControls = (
  h: Html.H<TrashPageMessageValue>,
  options: {
    readonly company: AccountRecord;
    readonly model: TrashPageModel;
    readonly isRowPending: boolean;
    readonly t: Translator;
  },
) => {
  const { company, model, isRowPending, t } = options;

  if (!company.permissions.canReassign) {
    return null;
  }

  const selectedOwnerId = readSelectedOwnerId(
    model.selectedOwners,
    company._id,
  );

  const anyPending = model.pendingCompanyId !== null;
  const isAssigning = isRowPending && model.pendingAction === 'reassign';

  return h.div.class(sx(controlStyles.form)).children(
    KitSelect(h, {
      key: `trash-owner-${company._id}`,
      label: t('New owner'),
      open: model.ownerMenuCompanyId === company._id,
      value: selectedOwnerId,
      disabled: anyPending || model.ownersLoading,
      items: buildNewOwnerItems(model.owners, t),
      onOpenChange: (open) =>
        TrashPageMessage.ToggledOwnerMenu({ companyId: company._id, open }),
      onValueChange: (ownerId) =>
        TrashPageMessage.SelectedNewOwner({ companyId: company._id, ownerId }),
    }),
    h.div.class(sx(companiesStyles.formActions)).children(
      !model.ownersIsDone && model.ownersCursor !== null
        ? KitButton(h, {
            variant: 'ghost',
            size: 'sm',
            disabled: model.ownersLoadingMore || anyPending,
            onPress: TrashPageMessage.OwnersEvent({
              event: EligibleOwnersEvent.Requested({
                workspaceId: company.workspaceId,
                reset: false,
                enabled: true,
              }),
            }),
          }).children(t('Load more members'))
        : undefined,
      KitButton(h, {
        variant: 'secondary',
        size: 'sm',
        disabled: anyPending || selectedOwnerId === '',
        onPress: TrashPageMessage.ClickedAssignOwner({ company }),
      }).children(isAssigning ? t('Assigning…') : t('Assign owner')),
    ),
  );
};

const renderTrashedCard = (
  h: Html.H<TrashPageMessageValue>,
  options: {
    readonly company: AccountRecord;
    readonly model: TrashPageModel;
    readonly workspaceId: string;
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly t: Translator;
  },
) => {
  const { company, model, workspaceId, locale, t } = options;
  const anyPending = model.pendingCompanyId !== null;
  const isRowPending = model.pendingCompanyId === company._id;
  const isRestoring = isRowPending && model.pendingAction === 'restore';

  const rowError = resolveRowErrorMessage(
    readRowError(model.rowErrors, company._id),
    t,
  );

  return h.section
    .key(company._id)
    .attr('aria-label', company.name)
    .class(sx(companiesStyles.savedViewsBox))
    .children(
      h.div.class(sx(companiesStyles.toolbar)).children(
        h.div
          .class(sx(companiesStyles.headingGroup))
          .children(
            h.h2
              .class(sx(companiesStyles.toolbarHeading))
              .children(company.name),
            h.p
              .class(sx(companiesStyles.mutedText))
              .children(
                `${t('Account Owner')}: ${company.accountOwnerName ?? '—'}`,
              ),
          ),
        KitButton(h, {
          variant: 'primary',
          size: 'sm',
          disabled: anyPending,
          onPress: TrashPageMessage.ClickedRestore({ company }),
        }).children(isRestoring ? t('Restoring…') : t('Restore')),
      ),
      renderReassignControls(h, { company, model, isRowPending, t }),
      CompanyHistory(h, {
        key: `trash-history-${company._id}`,
        props: {
          locale,
          workspaceId,
          companyId: company._id,
        },
      }),
      isRowPending && !model.connected
        ? h.p
            .attr('role', 'status')
            .class(sx(controlStyles.status))
            .children(
              t(
                'Reconnecting… Your change will be confirmed when the connection returns.',
              ),
            )
        : undefined,
      rowError === undefined
        ? undefined
        : h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(rowError),
    );
};

const applyLifecycleOutcome = (
  model: TrashPageModel,
  options: {
    readonly action: 'restore' | 'reassign';
    readonly companyId: string;
    readonly companyName: string;
    readonly outcome: typeof LifecycleAccountOutcome.Type;
  },
) => {
  const { action, companyId, companyName, outcome } = options;

  return LifecycleAccountOutcome.match(outcome, {
    Succeeded: () =>
      action === 'restore'
        ? {
            pendingCompanyId: null,
            pendingAction: null,
            companies: pipe(
              model.companies,
              Array.filter((entry) => entry._id !== companyId),
            ),
            extraCompanies: pipe(
              model.extraCompanies,
              Array.filter((entry) => entry._id !== companyId),
            ),
            restored: true,
            changedRestoreName: null,
            rowErrors: setRowError(model.rowErrors, companyId, null),
            focusHeading: true,
          }
        : {
            pendingCompanyId: null,
            pendingAction: null,
            selectedOwners: setSelectedOwnerId(
              model.selectedOwners,
              companyId,
              '',
            ),
            rowErrors: setRowError(model.rowErrors, companyId, null),
            focusHeading: false,
          },
    Failed: ({ code }) =>
      action === 'restore' && code === 'COMPANY_CHANGED'
        ? {
            pendingCompanyId: null,
            pendingAction: null,
            restored: false,
            changedRestoreName: companyName,
            rowErrors: setRowError(model.rowErrors, companyId, null),
            focusHeading: false,
          }
        : {
            pendingCompanyId: null,
            pendingAction: null,
            restored: false,
            changedRestoreName: null,
            rowErrors: setRowError(model.rowErrors, companyId, code),
            focusHeading: false,
          },
  });
};

const renderTrashBanners = (
  h: Html.H<TrashPageMessageValue>,
  model: TrashPageModel,
  t: Translator,
) => [
  model.restored
    ? h.p
        .attr('role', 'status')
        .class(sx(controlStyles.status))
        .children(t('Company restored. It is available in Companies.'))
    : undefined,
  model.changedRestoreName === null
    ? undefined
    : h.p
        .attr('role', 'alert')
        .class(sx(controlStyles.alert))
        .children(
          `${model.changedRestoreName} ${t('changed before your restore was saved. Your request was not applied.')}`,
        ),
];

const renderTrashLoadMore = (
  h: Html.H<TrashPageMessageValue>,
  model: TrashPageModel,
  t: Translator,
) =>
  model.isDone || model.continueCursor === null
    ? undefined
    : h.div.class(sx(companiesStyles.loadMoreRow)).children(
        KitButton(h, {
          variant: 'secondary',
          disabled: model.loadingMore,
          onPress: TrashPageMessage.ClickedLoadMoreTrash(),
        }).children(model.loadingMore ? t('Loading…') : t('Load more')),
      );

const renderTrashStatusOrEmpty = (
  h: Html.H<TrashPageMessageValue>,
  model: TrashPageModel,
  t: Translator,
) => {
  if (model.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Loading trash…'));
  }

  if (model.loadFailed) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load trash. Try again.'));
  }

  return Array.isReadonlyArrayEmpty(model.companies)
    ? h.p.class(sx(companiesStyles.mutedText)).children(t('Trash is empty'))
    : undefined;
};

const toTrashOwnersEvent = (event: EligibleOwnersEventValue) =>
  TrashPageMessage.OwnersEvent({ event });

const applyTrashWatchUpdate = (
  model: TrashPageModel,
  update: typeof WatchTrashUpdateSchema.Type,
): Partial<TrashPageModel> => {
  if (!WatchTrashUpdateSchema.guards.Loaded(update)) {
    return { loading: false, loadFailed: true };
  }

  if (update.page.isDone || !model.hasLoadedMore) {
    return {
      loading: false,
      loadFailed: false,
      extraCompanies: [],
      hasLoadedMore: false,
      companies: [...update.page.items],
      isDone: update.page.isDone,
      continueCursor: update.page.isDone ? null : update.page.continueCursor,
    };
  }

  return {
    loading: false,
    loadFailed: false,
    companies: mergeById(
      update.page.items,
      model.extraCompanies,
      (company) => company._id,
    ),
  };
};

export const CompanyTrashPage = Html.component({
  name: 'CompanyTrashPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
  }),
  model: TrashPageModelSchema,
  message: TrashPageMessage,
}).make({
  init: () => ({
    loading: true,
    loadFailed: false,
    loadingMore: false,
    connected: true,
    companies: [],
    extraCompanies: [],
    hasLoadedMore: false,
    isDone: true,
    continueCursor: null,
    loadMoreRequestId: 1,
    restored: false,
    changedRestoreName: null,
    pendingCompanyId: null,
    pendingAction: null,
    selectedOwners: [],
    rowErrors: [],
    ownerMenuCompanyId: null,
    ...INITIAL_ELIGIBLE_OWNERS_STATE,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'company-trash-connection',
      convexConnectionStream((connected) =>
        TrashPageMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make('company-trash-watch', props.workspace.workspaceId, () =>
      AccountService.use((service) =>
        Effect.succeed(
          service.watchListTrash({
            workspaceId: props.workspace.workspaceId,
          }),
        ),
      ).pipe(
        Stream.unwrap,
        Stream.map((update) => TrashPageMessage.TrashUpdated({ update })),
      ),
    ),
    subscribeOwnersScope(
      'company-trash-owners',
      props.workspace.workspaceId,
      props.workspace.role,
      (request) =>
        TrashPageMessage.OwnersEvent({
          event: EligibleOwnersEvent.Requested(request),
        }),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    TrashUpdated: ($, { update }) =>
      $.evolve(applyTrashWatchUpdate($.model, update)),
    OwnersEvent: ($, { event }) => {
      const next = handleOwnersEvent($.model, event, toTrashOwnersEvent);

      return $.evolve(next.fields).run(...next.commands);
    },
    ClickedLoadMoreTrash: ($) => {
      const next = nextLoadMoreRequest({
        isDone: $.model.isDone,
        continueCursor: $.model.continueCursor,
        loadingMore: $.model.loadingMore,
        requestId: $.model.loadMoreRequestId,
      });

      return next === null
        ? $.model
        : $.evolve({
            loadingMore: true,
            loadMoreRequestId: next.requestId,
          }).run(
            LoadMoreTrashedAccountsCommand.make({
              workspaceId: $.props.workspace.workspaceId,
              cursor: next.cursor,
              requestId: next.requestId,
            }).pipe(
              Command.map((outcome) =>
                TrashPageMessage.ReceivedLoadMoreTrashOutcome({ outcome }),
              ),
            ),
          );
    },
    ReceivedLoadMoreTrashOutcome: ($, { outcome }) =>
      outcome.requestId === $.model.loadMoreRequestId
        ? LoadMoreTrashedOutcome.match(outcome, {
            LoadedTrashPage: ({ page }) =>
              $.evolve({
                loadingMore: false,
                hasLoadedMore: true,
                extraCompanies: mergeById(
                  $.model.extraCompanies,
                  page.items,
                  (company) => company._id,
                ),
                companies: mergeById(
                  $.model.companies,
                  page.items,
                  (company) => company._id,
                ),
                isDone: page.isDone,
                continueCursor: page.isDone ? null : page.continueCursor,
              }),
            LoadTrashFailed: () => $.evolve({ loadingMore: false }),
          })
        : $.model,
    ToggledOwnerMenu: ($, { companyId, open }) =>
      $.evolve({ ownerMenuCompanyId: open ? companyId : null }),
    SelectedNewOwner: ($, { companyId, ownerId }) =>
      $.evolve({
        ownerMenuCompanyId: null,
        selectedOwners: setSelectedOwnerId(
          $.model.selectedOwners,
          companyId,
          ownerId,
        ),
      }),
    ClickedRestore: ($, { company }) => {
      if ($.model.pendingCompanyId !== null) {
        return $.model;
      }

      return $.evolve({
        pendingCompanyId: company._id,
        pendingAction: 'restore' as const,
        restored: false,
        changedRestoreName: null,
        rowErrors: setRowError($.model.rowErrors, company._id, null),
      }).run(
        RestoreAccountCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          companyId: company._id,
          expectedRevision: company.revision,
        }).pipe(
          Command.map((outcome) =>
            TrashPageMessage.ReceivedLifecycleOutcome({
              action: 'restore',
              companyId: company._id,
              companyName: company.name,
              outcome,
            }),
          ),
        ),
      );
    },
    ClickedAssignOwner: ($, { company }) => {
      const ownerId = readSelectedOwnerId($.model.selectedOwners, company._id);

      if ($.model.pendingCompanyId !== null || ownerId === '') {
        return $.model;
      }

      return $.evolve({
        pendingCompanyId: company._id,
        pendingAction: 'reassign' as const,
        restored: false,
        changedRestoreName: null,
        rowErrors: setRowError($.model.rowErrors, company._id, null),
      }).run(
        ReassignTrashedAccountCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          companyId: company._id,
          expectedRevision: company.revision,
          accountOwnerId: ownerId,
        }).pipe(
          Command.map((outcome) =>
            TrashPageMessage.ReceivedLifecycleOutcome({
              action: 'reassign',
              companyId: company._id,
              companyName: company.name,
              outcome,
            }),
          ),
        ),
      );
    },
    ReceivedLifecycleOutcome: (
      $,
      { action, companyId, companyName, outcome },
    ) => {
      const { focusHeading, ...nextFields } = applyLifecycleOutcome($.model, {
        action,
        companyId,
        companyName,
        outcome,
      });

      const step = $.evolve(nextFields);

      return focusHeading
        ? step.run(
            HtmlCommand.focus(TRASH_HEADING_REF, () =>
              TrashPageMessage.CompletedFocus(),
            ),
          )
        : step;
    },
    CompletedFocus: ($) => $.model,
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return h.section.class(sx(companiesStyles.page)).children(
      h.h1
        .ref(TRASH_HEADING_REF)
        .attr('tabindex', '-1')
        .class(sx(companiesStyles.title))
        .children(t('Trash')),
      ...renderTrashBanners(h, model, t),
      renderTrashStatusOrEmpty(h, model, t),
      ...pipe(
        model.companies,
        Array.map((company) =>
          renderTrashedCard(h, {
            company,
            model,
            workspaceId: h.props.workspace.workspaceId,
            locale: h.props.locale,
            t,
          }),
        ),
      ),
      renderTrashLoadMore(h, model, t),
    );
  },
});
