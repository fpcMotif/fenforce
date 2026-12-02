// traits-ignore-file represent-missing-lookups-explicitly: Nullable account, revision, cursor, and error fields mirror Convex query/mutation wire types.
// traits-ignore-file evolve-model-fields: applyAccountWatchUpdate returns partial field patches passed directly to $.evolve.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import {
  formatAccountIndustry,
  renderAccountDomainLink,
  renderDetailRow,
} from '../../components/account-display.ts';
import { CompanyActivities } from '../../components/company-activities.ts';
import { CompanyContacts } from '../../components/company-contacts.ts';
import { CompanyForm } from '../../components/company-form.ts';
import { CompanyHistory } from '../../components/company-history.ts';
import { CompanyTrashAction } from '../../components/company-trash-action.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type { AccountRecord } from '../../domain/account.ts';
import {
  AccountFailureCodeSchema,
  AccountRecordSchema,
  EligibleOwnerSchema,
  WatchAccountUpdateSchema,
} from '../../domain/account.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../../domain/locale.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute, pushAppRoute } from '../../routes.ts';
import { AccountService } from '../../services/account-service.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import {
  LifecycleAccountOutcome,
  TrashAccountCommand,
} from './account-lifecycle-commands.ts';
import { companiesStyles } from './companies-styles.ts';
import type { EligibleOwnersEventValue } from './eligible-owners-state.ts';
import {
  EligibleOwnersEvent,
  handleOwnersEvent,
  INITIAL_ELIGIBLE_OWNERS_STATE,
  subscribeOwnersScope,
} from './eligible-owners-state.ts';

const DetailMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  AccountUpdated: { update: WatchAccountUpdateSchema },
  OwnersEvent: { event: EligibleOwnersEvent },
  ClickedEdit: {},
  SavedEdit: {},
  CancelledEdit: {},
  TrashRequested: { expectedRevision: Schema.Finite },
  TrashCancelled: {},
  ReceivedTrashOutcome: { outcome: LifecycleAccountOutcome },
  NavigateToCompanies: {},
});

type DetailMessageValue = typeof DetailMessage.Type;

const DetailModelSchema = Schema.Struct({
  loading: Schema.Boolean,
  loadFailed: Schema.Boolean,
  account: Schema.NullOr(AccountRecordSchema),
  connected: Schema.Boolean,
  editingRevision: Schema.NullOr(Schema.Finite),
  trashPending: Schema.Boolean,
  trashErrorCode: Schema.NullOr(AccountFailureCodeSchema),
  trashRejectedRevision: Schema.NullOr(Schema.Finite),
  owners: Schema.Array(EligibleOwnerSchema),
  ownersIsDone: Schema.Boolean,
  ownersCursor: Schema.NullOr(Schema.String),
  ownersLoading: Schema.Boolean,
  ownersLoadingMore: Schema.Boolean,
  ownersRequestId: Schema.Finite,
});

type DetailModel = typeof DetailModelSchema.Type;

const applyAccountWatchUpdate = (
  model: DetailModel,
  update: typeof WatchAccountUpdateSchema.Type,
) => {
  if (WatchAccountUpdateSchema.guards.Failed(update)) {
    return {
      loading: false,
      loadFailed: true,
    };
  }

  const nextAccount = update.account;

  const shouldClearRejected =
    nextAccount !== null &&
    model.trashRejectedRevision !== null &&
    nextAccount.revision > model.trashRejectedRevision;

  return {
    loading: false,
    loadFailed: false,
    account: nextAccount,
    editingRevision: nextAccount === null ? null : model.editingRevision,
    trashRejectedRevision: shouldClearRejected
      ? null
      : model.trashRejectedRevision,
  };
};

const renderMissingCompany = (
  h: Html.H<DetailMessageValue>,
  workspaceId: string,
  trashRejectedRevision: number | null,
  t: Translator,
) => {
  const companiesRoute = AppRoute.Companies({
    search: { workspace: workspaceId },
  });

  return h.section.class(sx(companiesStyles.page)).children(
    h.h1.class(sx(companiesStyles.title)).children(t('Company not found')),
    trashRejectedRevision === null
      ? undefined
      : h.p
          .attr('role', 'alert')
          .class(sx(controlStyles.alert))
          .children(
            t(
              'This company changed before your move to trash was saved. Your request was not applied.',
            ),
          ),
    h.div.class(sx(companiesStyles.formActions)).children(
      h.a
        .attr('href', AppRoute.print(companiesRoute))
        .class(sx(companiesStyles.companyLink))
        .on('click', DetailMessage.NavigateToCompanies(), {
          preventDefault: true,
        })
        .children(t('Back to companies')),
    ),
  );
};

const renderDetailsSection = (
  h: Html.H<DetailMessageValue>,
  record: AccountRecord,
  t: Translator,
) =>
  h.section
    .attr('aria-label', t('Company details'))
    .class(sx(companiesStyles.savedViewsBox))
    .children(
      h.h2.class(sx(companiesStyles.toolbarHeading)).children(t('Details')),
      h.dl
        .class(sx(companiesStyles.detailList))
        .children(
          renderDetailRow(h, t('Name'), record.name),
          renderDetailRow(
            h,
            t('Industry'),
            formatAccountIndustry(record.industry, t),
          ),
          renderDetailRow(
            h,
            t('Domain Name'),
            renderAccountDomainLink(h, record.domainName),
          ),
          renderDetailRow(
            h,
            t('Account Owner'),
            record.accountOwnerName ?? '—',
          ),
          renderDetailRow(h, t('Created by'), record.createdByName),
          renderDetailRow(
            h,
            t('Creation date'),
            formatIsoDate(
              new Date(record.createdAt),
              DEFAULT_FORMAT_PREFERENCES,
            ),
            true,
          ),
        ),
    );

type DetailSectionOptions = {
  readonly record: AccountRecord;
  readonly model: DetailModel;
  readonly locale: typeof SupportedLocaleSchema.Type;
  readonly t: Translator;
};

const renderEditOrDetails = (
  h: Html.H<DetailMessageValue>,
  { record, model, locale, t }: DetailSectionOptions,
) => {
  if (model.editingRevision !== null && record.permissions.canUpdate) {
    return h.section
      .attr('aria-label', t('Edit company'))
      .class(sx(companiesStyles.savedViewsBox))
      .children(
        h.h2
          .class(sx(companiesStyles.toolbarHeading))
          .children(t('Edit company')),
        CompanyForm(h, {
          key: `${record._id}:${String(model.editingRevision)}`,
          props: {
            locale,
            workspaceId: record.workspaceId,
            canReassignOwner: record.permissions.canReassign,
            connected: model.connected,
            owners: [...model.owners],
            ownersLoading: model.ownersLoading,
            ownersCanLoadMore:
              !model.ownersIsDone && model.ownersCursor !== null,
            ownersLoadingMore: model.ownersLoadingMore,
            mode: 'edit',
            companyId: record._id,
            expectedRevision: model.editingRevision,
            initialName: record.name,
            initialIndustry: record.industry ?? '',
            initialDomainName: record.domainName.primaryLinkLabel,
            initialAccountOwnerId: record.accountOwnerId ?? '',
            currentOwnerName: record.accountOwnerName,
          },
          onEmit: {
            CreatedCompany: () => DetailMessage.SavedEdit(),
            UpdatedCompany: () => DetailMessage.SavedEdit(),
            Cancelled: () => DetailMessage.CancelledEdit(),
            RequestedLoadMoreOwners: () =>
              DetailMessage.OwnersEvent({
                event: EligibleOwnersEvent.Requested({
                  workspaceId: record.workspaceId,
                  reset: false,
                  enabled: record.permissions.canReassign,
                }),
              }),
          },
        }),
      );
  }

  return renderDetailsSection(h, record, t);
};

const renderDetailHeaderActions = (
  h: Html.H<DetailMessageValue>,
  { record, model, locale, t }: DetailSectionOptions,
) => {
  if (model.editingRevision !== null) {
    return null;
  }

  return h.div.class(sx(companiesStyles.formActions)).children(
    record.permissions.canUpdate
      ? KitButton(h, {
          variant: 'primary',
          size: 'sm',
          onPress: DetailMessage.ClickedEdit(),
        }).children(t('Edit company'))
      : undefined,
    record.permissions.canTrash
      ? CompanyTrashAction(h, {
          props: {
            locale,
            revision: record.revision,
            connected: model.connected,
            pending: model.trashPending,
            errorCode: model.trashErrorCode,
          },
          onEmit: {
            RequestedTrash: ({ expectedRevision }) =>
              DetailMessage.TrashRequested({ expectedRevision }),
            CancelledTrash: () => DetailMessage.TrashCancelled(),
          },
        })
      : undefined,
  );
};

const renderLoadedCompanyDetail = (
  h: Html.H<DetailMessageValue>,
  options: {
    readonly record: AccountRecord;
    readonly model: DetailModel;
    readonly workspace: typeof WorkspaceSummarySchema.Type;
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly t: Translator;
  },
) => {
  const { record, model, workspace, locale, t } = options;

  const companiesRoute = AppRoute.Companies({
    search: { workspace: workspace.workspaceId },
  });

  return h.section.class(sx(companiesStyles.page)).children(
    h.nav.class(sx(companiesStyles.breadcrumb)).children(
      h.span.children(`${workspace.name} / `),
      h.a
        .attr('href', AppRoute.print(companiesRoute))
        .class(sx(companiesStyles.companyLink))
        .on('click', DetailMessage.NavigateToCompanies(), {
          preventDefault: true,
        })
        .children(t('Companies')),
      h.span.children(` / ${record.name}`),
    ),
    h.header
      .class(sx(companiesStyles.header))
      .children(
        h.h1.class(sx(companiesStyles.title)).children(record.name),
        renderDetailHeaderActions(h, { record, model, locale, t }),
      ),
    CompanyHistory(h, {
      props: {
        locale,
        workspaceId: workspace.workspaceId,
        companyId: record._id,
      },
    }),
    renderEditOrDetails(h, { record, model, locale, t }),
    CompanyContacts(h, {
      props: {
        locale,
        workspaceId: workspace.workspaceId,
        companyId: record._id,
      },
    }),
    CompanyActivities(h, {
      props: {
        locale,
        workspaceId: workspace.workspaceId,
        companyId: record._id,
        canWrite: record.deletedAt === null,
        connected: model.connected,
      },
    }),
  );
};

const toDetailOwnersEvent = (event: EligibleOwnersEventValue) =>
  DetailMessage.OwnersEvent({ event });

export const CompanyDetailPage = Html.component({
  name: 'CompanyDetailPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
    companyId: Schema.String,
  }),
  model: DetailModelSchema,
  message: DetailMessage,
}).make({
  init: () => ({
    loading: true,
    loadFailed: false,
    account: null,
    connected: true,
    editingRevision: null,
    trashPending: false,
    trashErrorCode: null,
    trashRejectedRevision: null,
    ...INITIAL_ELIGIBLE_OWNERS_STATE,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'company-detail-connection',
      convexConnectionStream((connected) =>
        DetailMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make(
      'company-detail-watch',
      `${props.workspace.workspaceId}|${props.companyId}`,
      () =>
        AccountService.use((service) =>
          Effect.succeed(
            service.watchGet({
              workspaceId: props.workspace.workspaceId,
              companyId: props.companyId,
            }),
          ),
        ).pipe(
          Stream.unwrap,
          Stream.map((update) => DetailMessage.AccountUpdated({ update })),
        ),
    ),
    subscribeOwnersScope(
      'company-detail-owners',
      props.workspace.workspaceId,
      props.workspace.role,
      (request) =>
        DetailMessage.OwnersEvent({
          event: EligibleOwnersEvent.Requested(request),
        }),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    AccountUpdated: ($, { update }) =>
      $.evolve(applyAccountWatchUpdate($.model, update)),
    OwnersEvent: ($, { event }) => {
      const next = handleOwnersEvent($.model, event, toDetailOwnersEvent);

      return $.evolve(next.fields).run(...next.commands);
    },
    ClickedEdit: ($) =>
      $.model.account !== null && $.model.account.permissions.canUpdate
        ? $.evolve({
            editingRevision: $.model.account.revision,
            trashErrorCode: null,
            trashRejectedRevision: null,
          })
        : $.model,
    SavedEdit: ($) => $.evolve({ editingRevision: null }),
    CancelledEdit: ($) => $.evolve({ editingRevision: null }),
    TrashCancelled: ($) =>
      $.evolve({ trashErrorCode: null, trashRejectedRevision: null }),
    TrashRequested: ($, { expectedRevision }) =>
      $.evolve({ trashPending: true, trashErrorCode: null }).run(
        TrashAccountCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          companyId: $.props.companyId,
          expectedRevision,
        }).pipe(
          Command.map((outcome) =>
            DetailMessage.ReceivedTrashOutcome({ outcome }),
          ),
        ),
      ),
    ReceivedTrashOutcome: ($, { outcome }) =>
      LifecycleAccountOutcome.match(outcome, {
        Succeeded: () =>
          $.evolve({ trashPending: false, trashErrorCode: null }).run(
            pushAppRoute(
              AppRoute.CompaniesTrash({
                search: { workspace: $.props.workspace.workspaceId },
              }),
            ),
          ),
        Failed: ({ code }) =>
          $.evolve({
            trashPending: false,
            trashErrorCode: code,
            trashRejectedRevision:
              code === 'COMPANY_CHANGED'
                ? ($.model.account?.revision ?? 0)
                : $.model.trashRejectedRevision,
          }),
      }),
    NavigateToCompanies: ($) =>
      $.run(
        pushAppRoute(
          AppRoute.Companies({
            search: { workspace: $.props.workspace.workspaceId },
          }),
        ),
      ),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (model.loading || (model.trashPending && model.account === null)) {
      return h.div
        .attr('role', 'status')
        .class(sx(controlStyles.status))
        .children(t('Loading company…'));
    }

    if (model.loadFailed) {
      return PreviewErrorView(h, {
        title: t('Unable to load company'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Back to companies'),
          onPress: DetailMessage.NavigateToCompanies(),
        },
      });
    }

    if (model.account === null) {
      return renderMissingCompany(
        h,
        h.props.workspace.workspaceId,
        model.trashRejectedRevision,
        t,
      );
    }

    return renderLoadedCompanyDetail(h, {
      record: model.account,
      model,
      workspace: h.props.workspace,
      locale: h.props.locale,
      t,
    });
  },
});
