// traits-ignore-file represent-missing-lookups-explicitly: Nullable filter, cursor, and active view fields mirror router/Convex wire contracts.
import { Command, Router, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, Function as Fn, pipe, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import {
  formatAccountIndustry,
  renderAccountDomainLink,
} from '../../components/account-display.ts';
import { CompanyForm } from '../../components/company-form.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type { AccountRecord } from '../../domain/account.ts';
import {
  ACCOUNT_PAGE_SIZE,
  AccountRecordSchema,
  EligibleOwnerSchema,
} from '../../domain/account.ts';
import type {
  AccountListQuery,
  CompaniesRouteSearch,
} from '../../domain/account-query.ts';
import {
  AccountListQuerySchema,
  CompaniesRouteSearchSchema,
  DEFAULT_ACCOUNT_LIST_QUERY,
  isFilteredAccountListQuery,
  readAccountListQuery,
  toAccountListSearchParams,
} from '../../domain/account-query.ts';
import { mergeById } from '../../domain/convex-page.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../../domain/locale.ts';
import type { MembershipRole } from '../../domain/workspace.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitDialog } from '../../kit/dialog.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute } from '../../routes.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import {
  ListAccountsCommand,
  ListAccountsOutcome,
  ListEligibleOwnersOutcome,
} from './account-list-commands.ts';
import { companiesStyles } from './companies-styles.ts';
import { CompanyListControls } from './company-list-controls.ts';
import { CompanySavedViews } from './company-saved-views.ts';
import {
  handleOwnersCommandOutcome,
  handleOwnersRequest,
  INITIAL_ELIGIBLE_OWNERS_STATE,
} from './eligible-owners-state.ts';
import {
  pushCompanyDetailRoute,
  renderObjectEmptyCard,
  renderObjectHeader,
  renderObjectLoadingCard,
  renderObjectLoadMore,
  renderObjectTable,
  renderObjectToolbar,
} from './object-page-shared.ts';

const CompaniesMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  QueryChanged: {
    workspaceId: Schema.String,
    search: CompaniesRouteSearchSchema,
  },
  OwnersScopeChanged: {
    workspaceId: Schema.String,
    enabled: Schema.Boolean,
  },
  ReceivedAccountsOutcome: { outcome: ListAccountsOutcome },
  ReceivedOwnersOutcome: { outcome: ListEligibleOwnersOutcome },
  ControlsChangedQuery: {
    query: AccountListQuerySchema,
  },
  RequestedLoadMoreAccounts: {},
  RequestedLoadMoreOwners: {},
  ClickedReload: {},
  AppliedSavedView: {
    viewId: Schema.String,
    query: AccountListQuerySchema,
  },
  ClearedSavedView: {},
  SavedActiveView: { viewId: Schema.String },
  DetachedSavedView: {},
  ToggledCreateDialog: { open: Schema.Boolean },
  CreatedCompany: { companyId: Schema.String },
  NavigateToCompany: { companyId: Schema.String },
});

type CompaniesMessageValue = typeof CompaniesMessage.Type;

const CompaniesModelSchema = Schema.Struct({
  activeWorkspaceId: Schema.NullOr(Schema.String),
  connected: Schema.Boolean,
  accounts: Schema.Array(AccountRecordSchema),
  accountsIsDone: Schema.Boolean,
  accountsCursor: Schema.NullOr(Schema.String),
  accountsLoading: Schema.Boolean,
  accountsLoadingMore: Schema.Boolean,
  accountsError: Schema.Boolean,
  accountsRequestId: Schema.Finite,
  unavailableOwnerId: Schema.NullOr(Schema.String),
  pendingUnavailableOwnerId: Schema.NullOr(Schema.String),
  owners: Schema.Array(EligibleOwnerSchema),
  ownersIsDone: Schema.Boolean,
  ownersCursor: Schema.NullOr(Schema.String),
  ownersLoading: Schema.Boolean,
  ownersLoadingMore: Schema.Boolean,
  ownersRequestId: Schema.Finite,
  createDialogOpen: Schema.Boolean,
  createFormGeneration: Schema.Finite,
});

type CompaniesModel = typeof CompaniesModelSchema.Type;

const buildQuerySubscriptionKey = (options: {
  readonly workspaceId: string;
  readonly role: MembershipRole;
  readonly search: CompaniesRouteSearch;
}): string => {
  const { workspaceId, role, search } = options;
  const query = readAccountListQuery(search, role === 'manager');

  return [
    workspaceId,
    String(role === 'manager'),
    query.search,
    query.industry,
    query.ownerId ?? '',
    query.sortDirection,
  ].join('|');
};

const issueListAccounts = (options: {
  readonly workspaceId: string;
  readonly query: AccountListQuery;
  readonly cursor: string | null;
  readonly append: boolean;
  readonly requestId: number;
}) =>
  ListAccountsCommand.make({
    workspaceId: options.workspaceId,
    query: options.query,
    cursor: options.cursor,
    append: options.append,
    numItems: ACCOUNT_PAGE_SIZE,
    requestId: options.requestId,
  }).pipe(
    Command.map((outcome) =>
      CompaniesMessage.ReceivedAccountsOutcome({ outcome }),
    ),
  );

const renderAccountRow = (
  h: Html.H<CompaniesMessageValue>,
  options: {
    readonly account: AccountRecord;
    readonly workspaceId: string;
    readonly t: Translator;
  },
) => {
  const { account, workspaceId, t } = options;

  const detailRoute = AppRoute.CompanyDetail({
    params: { companyId: account._id },
    search: { workspace: workspaceId },
  });

  return h.tr
    .key(account._id)
    .class(sx(companiesStyles.bodyRow))
    .children(
      h.td.class(sx(companiesStyles.bodyCell)).children(
        h.a
          .attr('href', AppRoute.print(detailRoute))
          .class(sx(companiesStyles.companyLink))
          .on(
            'click',
            CompaniesMessage.NavigateToCompany({ companyId: account._id }),
            { preventDefault: true },
          )
          .children(account.name),
      ),
      h.td
        .class(sx(companiesStyles.bodyCell))
        .children(formatAccountIndustry(account.industry, t)),
      h.td
        .class(sx(companiesStyles.bodyCell))
        .children(renderAccountDomainLink(h, account.domainName)),
      h.td
        .class(sx(companiesStyles.bodyCell))
        .children(account.accountOwnerName ?? '—'),
      h.td.class(sx(companiesStyles.bodyCell)).children(account.createdByName),
      h.td
        .class(sx(companiesStyles.bodyCell, companiesStyles.numericCell))
        .children(
          formatIsoDate(
            new Date(account.createdAt),
            DEFAULT_FORMAT_PREFERENCES,
          ),
        ),
    );
};

const renderAccountsContent = (
  h: Html.H<CompaniesMessageValue>,
  options: {
    readonly model: CompaniesModel;
    readonly workspaceId: string;
    readonly query: AccountListQuery;
    readonly t: Translator;
  },
) => {
  const { model, workspaceId, query, t } = options;

  if (model.accountsLoading && Array.isReadonlyArrayEmpty(model.accounts)) {
    return renderObjectLoadingCard(h, t('Loading companies…'));
  }

  if (Array.isReadonlyArrayEmpty(model.accounts)) {
    const filtered = isFilteredAccountListQuery(query);

    return renderObjectEmptyCard(
      h,
      filtered ? t('No companies match') : t('No companies yet'),
      filtered
        ? t('Change the search or filters to see more companies.')
        : t('Create a company to start building your records.'),
    );
  }

  return renderObjectTable(h, {
    headers: [
      t('Name'),
      t('Industry'),
      t('Domain Name'),
      t('Account Owner'),
      t('Created by'),
      t('Creation date'),
    ],
    rows: pipe(
      model.accounts,
      Array.map((account) => renderAccountRow(h, { account, workspaceId, t })),
    ),
    loadMore:
      model.accountsIsDone || model.accountsCursor === null
        ? undefined
        : renderObjectLoadMore(h, {
            loadingMore: model.accountsLoadingMore,
            onPress: CompaniesMessage.RequestedLoadMoreAccounts(),
            t,
          }),
  });
};

const replaceCurrentViewSearch = (options: {
  readonly workspaceId: string;
  readonly role: MembershipRole;
  readonly search: CompaniesRouteSearch;
  readonly viewId: string | null;
}) => {
  const query = readAccountListQuery(
    options.search,
    options.role === 'manager',
  );

  return Router.replace(
    AppRoute,
    AppRoute.Companies({
      search: toAccountListSearchParams(
        options.workspaceId,
        query,
        options.viewId,
      ),
    }),
  ).pipe(Command.asNoop);
};

export const CompaniesPage = Html.component({
  name: 'CompaniesPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
    search: CompaniesRouteSearchSchema,
  }),
  model: CompaniesModelSchema,
  message: CompaniesMessage,
}).make({
  init: () => ({
    activeWorkspaceId: null,
    connected: true,
    accounts: [],
    accountsIsDone: true,
    accountsCursor: null,
    accountsLoading: true,
    accountsLoadingMore: false,
    accountsError: false,
    accountsRequestId: 1,
    unavailableOwnerId: null,
    pendingUnavailableOwnerId: null,
    ...INITIAL_ELIGIBLE_OWNERS_STATE,
    createDialogOpen: false,
    createFormGeneration: 1,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'companies-connection',
      convexConnectionStream((connected) =>
        CompaniesMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make(
      'companies-owners',
      `${props.workspace.workspaceId}|${String(props.workspace.role === 'manager')}`,
      () =>
        Stream.succeed(
          CompaniesMessage.OwnersScopeChanged({
            workspaceId: props.workspace.workspaceId,
            enabled: props.workspace.role === 'manager',
          }),
        ),
    ),
    Subscription.make(
      'companies-query',
      buildQuerySubscriptionKey({
        workspaceId: props.workspace.workspaceId,
        role: props.workspace.role,
        search: props.search,
      }),
      () =>
        Stream.succeed(
          CompaniesMessage.QueryChanged({
            workspaceId: props.workspace.workspaceId,
            search: props.search,
          }),
        ),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    OwnersScopeChanged: ($, { workspaceId, enabled }) => {
      const next = handleOwnersRequest(
        $.model,
        { workspaceId, reset: true, enabled },
        (outcome) => CompaniesMessage.ReceivedOwnersOutcome({ outcome }),
      );

      return $.evolve(next.fields).run(...next.commands);
    },
    QueryChanged: ($, { workspaceId, search }) => {
      const canFilterOwner = $.props.workspace.role === 'manager';
      const query = readAccountListQuery(search, canFilterOwner);
      const workspaceChanged = $.model.activeWorkspaceId !== workspaceId;
      const requestId = $.model.accountsRequestId + 1;

      const unavailableOwnerId =
        !workspaceChanged &&
        query.ownerId === null &&
        $.model.pendingUnavailableOwnerId !== null
          ? $.model.pendingUnavailableOwnerId
          : null;

      return $.evolve({
        activeWorkspaceId: workspaceId,
        accounts: [],
        accountsIsDone: true,
        accountsCursor: null,
        accountsLoading: true,
        accountsLoadingMore: false,
        accountsError: false,
        accountsRequestId: requestId,
        unavailableOwnerId,
        pendingUnavailableOwnerId: null,
      }).run(
        issueListAccounts({
          workspaceId,
          query,
          cursor: null,
          append: false,
          requestId,
        }),
      );
    },
    ReceivedAccountsOutcome: ($, { outcome }) => {
      if (outcome.requestId !== $.model.accountsRequestId) {
        return $.model;
      }

      return ListAccountsOutcome.match(outcome, {
        ListedAccounts: ({ page, append }) =>
          $.evolve({
            accounts: append
              ? mergeById($.model.accounts, page.items, (record) => record._id)
              : [...page.items],
            accountsIsDone: page.isDone,
            accountsCursor: page.isDone ? null : page.continueCursor,
            accountsLoading: false,
            accountsLoadingMore: false,
            accountsError: false,
          }),
        OwnerFilterUnavailable: ({ ownerId }) => {
          const canFilterOwner = $.props.workspace.role === 'manager';
          const current = readAccountListQuery($.props.search, canFilterOwner);

          const nextSearch = toAccountListSearchParams(
            $.props.workspace.workspaceId,
            { ...current, ownerId: null },
            $.props.search.view ?? null,
          );

          return $.evolve({
            unavailableOwnerId: null,
            pendingUnavailableOwnerId: ownerId,
            accountsError: false,
          }).run(
            Router.replace(
              AppRoute,
              AppRoute.Companies({ search: nextSearch }),
            ).pipe(Command.asNoop),
          );
        },
        ListAccountsFailed: () =>
          $.evolve({
            accountsLoading: false,
            accountsLoadingMore: false,
            accountsError: true,
          }),
      });
    },
    ReceivedOwnersOutcome: ($, { outcome }) =>
      $.evolve(handleOwnersCommandOutcome($.model, outcome)),
    ControlsChangedQuery: ($, { query }) =>
      $.evolve({
        unavailableOwnerId: null,
        pendingUnavailableOwnerId: null,
      }).run(
        Router.replace(
          AppRoute,
          AppRoute.Companies({
            search: toAccountListSearchParams(
              $.props.workspace.workspaceId,
              query,
              null,
            ),
          }),
        ).pipe(Command.asNoop),
      ),
    RequestedLoadMoreAccounts: ($) => {
      if (
        $.model.accountsLoading ||
        $.model.accountsIsDone ||
        $.model.accountsCursor === null ||
        $.model.accountsLoadingMore
      ) {
        return $.model;
      }

      const canFilterOwner = $.props.workspace.role === 'manager';
      const query = readAccountListQuery($.props.search, canFilterOwner);
      const requestId = $.model.accountsRequestId + 1;

      return $.evolve({
        accountsLoadingMore: true,
        accountsRequestId: requestId,
      }).run(
        issueListAccounts({
          workspaceId: $.props.workspace.workspaceId,
          query,
          cursor: $.model.accountsCursor,
          append: true,
          requestId,
        }),
      );
    },
    RequestedLoadMoreOwners: ($) => {
      const next = handleOwnersRequest(
        $.model,
        {
          workspaceId: $.props.workspace.workspaceId,
          reset: false,
          enabled: $.props.workspace.role === 'manager',
        },
        (outcome) => CompaniesMessage.ReceivedOwnersOutcome({ outcome }),
      );

      return $.evolve(next.fields).run(...next.commands);
    },
    ClickedReload: ($) => {
      const canFilterOwner = $.props.workspace.role === 'manager';
      const query = readAccountListQuery($.props.search, canFilterOwner);
      const requestId = $.model.accountsRequestId + 1;

      return $.evolve({
        accounts: [],
        accountsIsDone: true,
        accountsCursor: null,
        accountsLoading: true,
        accountsLoadingMore: false,
        accountsError: false,
        accountsRequestId: requestId,
      }).run(
        issueListAccounts({
          workspaceId: $.props.workspace.workspaceId,
          query,
          cursor: null,
          append: false,
          requestId,
        }),
      );
    },
    AppliedSavedView: ($, { viewId, query }) =>
      $.evolve({
        unavailableOwnerId: null,
        pendingUnavailableOwnerId: null,
      }).run(
        Router.push(
          AppRoute,
          AppRoute.Companies({
            search: toAccountListSearchParams(
              $.props.workspace.workspaceId,
              query,
              viewId,
            ),
          }),
        ).pipe(Command.asNoop),
      ),
    ClearedSavedView: ($) =>
      $.evolve({
        unavailableOwnerId: null,
        pendingUnavailableOwnerId: null,
      }).run(
        Router.push(
          AppRoute,
          AppRoute.Companies({
            search: toAccountListSearchParams(
              $.props.workspace.workspaceId,
              DEFAULT_ACCOUNT_LIST_QUERY,
              null,
            ),
          }),
        ).pipe(Command.asNoop),
      ),
    SavedActiveView: ($, { viewId }) =>
      $.run(
        replaceCurrentViewSearch({
          workspaceId: $.props.workspace.workspaceId,
          role: $.props.workspace.role,
          search: $.props.search,
          viewId,
        }),
      ),
    DetachedSavedView: ($) =>
      $.run(
        replaceCurrentViewSearch({
          workspaceId: $.props.workspace.workspaceId,
          role: $.props.workspace.role,
          search: $.props.search,
          viewId: null,
        }),
      ),
    ToggledCreateDialog: ($, { open }) =>
      $.evolve({
        createDialogOpen: open,
        createFormGeneration: open
          ? $.model.createFormGeneration + 1
          : $.model.createFormGeneration,
      }),
    CreatedCompany: ($, { companyId }) =>
      $.evolve({ createDialogOpen: false }).run(
        pushCompanyDetailRoute($.props.workspace.workspaceId, companyId),
      ),
    NavigateToCompany: ($, { companyId }) =>
      $.run(pushCompanyDetailRoute($.props.workspace.workspaceId, companyId)),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const canManage = h.props.workspace.role === 'manager';
    const query = readAccountListQuery(h.props.search, canManage);
    const activeViewId = h.props.search.view ?? null;
    const { workspaceId } = h.props.workspace;

    if (model.accountsError) {
      return PreviewErrorView(h, {
        title: t('Unable to load companies. Try again.'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Reload'),
          onPress: CompaniesMessage.ClickedReload(),
        },
      });
    }

    return h.section.class(sx(companiesStyles.page)).children(
      renderObjectHeader(h, {
        breadcrumb: `${t('Objects')} / ${t('Companies')}`,
        title: t('Companies'),
        subtitle: t('Manage the companies in your workspace.'),
        actions: KitDialog(h, {
          key: 'new-company-dialog',
          open: model.createDialogOpen,
          triggerVariant: 'primary',
          triggerLabel: t('New company'),
          title: t('New company'),
          closeLabel: t('Close'),
          onOpenChange: (open) =>
            CompaniesMessage.ToggledCreateDialog({ open }),
          body: () =>
            CompanyForm(h, {
              key: `new-company-form-${String(model.createFormGeneration)}`,
              props: {
                locale: h.props.locale,
                workspaceId,
                canReassignOwner: canManage,
                connected: model.connected,
                owners: [...model.owners],
                ownersLoading: model.ownersLoading,
                ownersCanLoadMore:
                  !model.ownersIsDone && model.ownersCursor !== null,
                ownersLoadingMore: model.ownersLoadingMore,
              },
              onEmit: {
                CreatedCompany: ({ companyId }) =>
                  CompaniesMessage.CreatedCompany({ companyId }),
                UpdatedCompany: Fn.constUndefined,
                Cancelled: () =>
                  CompaniesMessage.ToggledCreateDialog({ open: false }),
                RequestedLoadMoreOwners: () =>
                  CompaniesMessage.RequestedLoadMoreOwners(),
              },
            }),
        }),
      }),
      model.unavailableOwnerId === null
        ? undefined
        : h.p
            .attr('role', 'status')
            .class(sx(controlStyles.status))
            .children(
              t(
                'That owner filter is unavailable, so all companies are shown.',
              ),
            ),
      CompanySavedViews(h, {
        props: {
          locale: h.props.locale,
          workspaceId,
          query,
          activeViewId,
          canFilterOwner: canManage,
          canShareViews: canManage,
        },
        onEmit: {
          AppliedView: ({ viewId, query: nextQuery }) =>
            CompaniesMessage.AppliedSavedView({ viewId, query: nextQuery }),
          ClearedView: () => CompaniesMessage.ClearedSavedView(),
          SavedActiveView: ({ viewId }) =>
            CompaniesMessage.SavedActiveView({ viewId }),
          DetachedView: () => CompaniesMessage.DetachedSavedView(),
        },
      }),
      CompanyListControls(h, {
        props: {
          locale: h.props.locale,
          query,
          canFilterOwner: canManage,
          owners: [...model.owners],
          ownersLoading: model.ownersLoading,
          ownersCanLoadMore: !model.ownersIsDone && model.ownersCursor !== null,
          ownersLoadingMore: model.ownersLoadingMore,
        },
        onEmit: {
          ChangedQuery: ({ query: nextQuery }) =>
            CompaniesMessage.ControlsChangedQuery({ query: nextQuery }),
          RequestedLoadMoreOwners: () =>
            CompaniesMessage.RequestedLoadMoreOwners(),
        },
      }),
      renderObjectToolbar(
        h,
        isFilteredAccountListQuery(query)
          ? t('Filtered companies')
          : t('All companies'),
        model.accountsLoading || model.accountsLoadingMore
          ? t('Loading…')
          : `${String(model.accounts.length)} ${t('loaded')}`,
      ),
      renderAccountsContent(h, { model, workspaceId, query, t }),
    );
  },
});
