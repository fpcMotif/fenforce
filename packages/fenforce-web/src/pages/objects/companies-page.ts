import { Command, Router, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import { CompanyForm } from '../../components/company-form.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type { AccountRecord } from '../../domain/account.ts';
import {
  ACCOUNT_PAGE_SIZE,
  AccountRecordSchema,
  EligibleOwnerSchema,
  toSafeDomainHref,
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
import { KitButton } from '../../kit/button.ts';
import { KitDialog } from '../../kit/dialog.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute } from '../../routes.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import {
  ListAccountsCommand,
  ListAccountsOutcome,
  ListEligibleOwnersCommand,
  ListEligibleOwnersOutcome,
} from './account-list-commands.ts';
import { companiesStyles } from './companies-styles.ts';
import { CompanyListControls } from './company-list-controls.ts';
import { CompanySavedViews } from './company-saved-views.ts';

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

const buildQuerySubscriptionKey = (
  workspaceId: string,
  role: MembershipRole,
  search: CompaniesRouteSearch,
): string => {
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

const issueListAccounts = (
  workspaceId: string,
  query: AccountListQuery,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  ListAccountsCommand.make({
    workspaceId,
    query,
    cursor,
    append,
    numItems: ACCOUNT_PAGE_SIZE,
    requestId,
  }).pipe(
    Command.map((outcome) =>
      CompaniesMessage.ReceivedAccountsOutcome({ outcome }),
    ),
  );

const issueListOwners = (
  workspaceId: string,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  ListEligibleOwnersCommand.make({
    workspaceId,
    cursor,
    append,
    requestId,
  }).pipe(
    Command.map((outcome) =>
      CompaniesMessage.ReceivedOwnersOutcome({ outcome }),
    ),
  );

const formatIndustry = (
  industry: AccountRecord['industry'],
  t: Translator,
): string => {
  if (industry === 'services') {
    return t('Services');
  }

  if (industry === 'manufacturing') {
    return t('Manufacturing');
  }

  return t('No industry');
};

const renderDomainCell = (
  h: Html.H<CompaniesMessageValue>,
  domainName: AccountRecord['domainName'],
) => {
  const safeHref = toSafeDomainHref(domainName.primaryLinkUrl);
  const label = domainName.primaryLinkLabel.trim();

  if (safeHref === null) {
    return '—';
  }

  return h.a
    .attrs({
      href: safeHref,
      target: '_blank',
      rel: 'noopener noreferrer',
    })
    .class(sx(companiesStyles.domainLink))
    .children(label === '' ? safeHref : label);
};

const renderAccountRow = (
  h: Html.H<CompaniesMessageValue>,
  account: AccountRecord,
  workspaceId: string,
  t: Translator,
) => {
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
        .children(formatIndustry(account.industry, t)),
      h.td
        .class(sx(companiesStyles.bodyCell))
        .children(renderDomainCell(h, account.domainName)),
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

const renderLoadMoreRow = (
  h: Html.H<CompaniesMessageValue>,
  model: CompaniesModel,
  t: Translator,
) => {
  if (model.accountsIsDone || model.accountsCursor === null) {
    return null;
  }

  return h.div.class(sx(companiesStyles.loadMoreRow)).children(
    KitButton(h, {
      variant: 'secondary',
      disabled: model.accountsLoadingMore,
      onPress: CompaniesMessage.RequestedLoadMoreAccounts(),
    }).children(model.accountsLoadingMore ? t('Loading…') : t('Load more')),
  );
};

const renderAccountsContent = (
  h: Html.H<CompaniesMessageValue>,
  model: CompaniesModel,
  workspaceId: string,
  query: AccountListQuery,
  t: Translator,
) => {
  if (model.accountsLoading && model.accounts.length === 0) {
    return h.div
      .class(sx(companiesStyles.tableWrap))
      .children(
        h.div
          .class(sx(companiesStyles.emptyState))
          .children(
            h.p
              .class(sx(companiesStyles.mutedText))
              .children(t('Loading companies…')),
          ),
      );
  }

  if (model.accounts.length === 0) {
    const filtered = isFilteredAccountListQuery(query);

    return h.div
      .class(sx(companiesStyles.tableWrap))
      .children(
        h.div
          .class(sx(companiesStyles.emptyState))
          .children(
            h.p
              .class(sx(companiesStyles.emptyTitle))
              .children(
                filtered ? t('No companies match') : t('No companies yet'),
              ),
            h.p
              .class(sx(companiesStyles.mutedText))
              .children(
                filtered
                  ? t('Change the search or filters to see more companies.')
                  : t('Create a company to start building your records.'),
              ),
          ),
      );
  }

  return h.div
    .class(sx(companiesStyles.tableWrap))
    .children(
      h.table
        .class(sx(companiesStyles.table))
        .children(
          h.thead.children(
            h.tr.children(
              h.th.class(sx(companiesStyles.headCell)).children(t('Name')),
              h.th.class(sx(companiesStyles.headCell)).children(t('Industry')),
              h.th
                .class(sx(companiesStyles.headCell))
                .children(t('Domain Name')),
              h.th
                .class(sx(companiesStyles.headCell))
                .children(t('Account Owner')),
              h.th
                .class(sx(companiesStyles.headCell))
                .children(t('Created by')),
              h.th
                .class(sx(companiesStyles.headCell))
                .children(t('Creation date')),
            ),
          ),
          h.tbody.children(
            ...model.accounts.map((account) =>
              renderAccountRow(h, account, workspaceId, t),
            ),
          ),
        ),
      renderLoadMoreRow(h, model, t),
    );
};

const replaceCurrentViewSearch = (
  workspaceId: string,
  role: MembershipRole,
  search: CompaniesRouteSearch,
  viewId: string | null,
) => {
  const query = readAccountListQuery(search, role === 'manager');

  return Router.replace(
    AppRoute,
    AppRoute.Companies({
      search: toAccountListSearchParams(workspaceId, query, viewId),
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
    owners: [],
    ownersIsDone: true,
    ownersCursor: null,
    ownersLoading: false,
    ownersLoadingMore: false,
    ownersRequestId: 1,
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
      buildQuerySubscriptionKey(
        props.workspace.workspaceId,
        props.workspace.role,
        props.search,
      ),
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
      const requestId = $.model.ownersRequestId + 1;

      if (!enabled) {
        return $.evolve({
          owners: [],
          ownersIsDone: true,
          ownersCursor: null,
          ownersLoading: false,
          ownersLoadingMore: false,
          ownersRequestId: requestId,
        });
      }

      return $.evolve({
        owners: [],
        ownersIsDone: true,
        ownersCursor: null,
        ownersLoading: true,
        ownersLoadingMore: false,
        ownersRequestId: requestId,
      }).run(issueListOwners(workspaceId, null, false, requestId));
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
      }).run(issueListAccounts(workspaceId, query, null, false, requestId));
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
    ReceivedOwnersOutcome: ($, { outcome }) => {
      if (outcome.requestId !== $.model.ownersRequestId) {
        return $.model;
      }

      return ListEligibleOwnersOutcome.match(outcome, {
        ListedOwners: ({ page, append }) =>
          $.evolve({
            owners: append
              ? mergeById($.model.owners, page.items, (owner) => owner.memberId)
              : [...page.items],
            ownersIsDone: page.isDone,
            ownersCursor: page.isDone ? null : page.continueCursor,
            ownersLoading: false,
            ownersLoadingMore: false,
          }),
        ListOwnersFailed: () =>
          $.evolve({
            ownersLoading: false,
            ownersLoadingMore: false,
          }),
      });
    },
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
        issueListAccounts(
          $.props.workspace.workspaceId,
          query,
          $.model.accountsCursor,
          true,
          requestId,
        ),
      );
    },
    RequestedLoadMoreOwners: ($) => {
      if (
        $.props.workspace.role !== 'manager' ||
        $.model.ownersIsDone ||
        $.model.ownersCursor === null ||
        $.model.ownersLoadingMore
      ) {
        return $.model;
      }

      const requestId = $.model.ownersRequestId + 1;

      return $.evolve({
        ownersLoadingMore: true,
        ownersRequestId: requestId,
      }).run(
        issueListOwners(
          $.props.workspace.workspaceId,
          $.model.ownersCursor,
          true,
          requestId,
        ),
      );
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
        issueListAccounts(
          $.props.workspace.workspaceId,
          query,
          null,
          false,
          requestId,
        ),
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
        replaceCurrentViewSearch(
          $.props.workspace.workspaceId,
          $.props.workspace.role,
          $.props.search,
          viewId,
        ),
      ),
    DetachedSavedView: ($) =>
      $.run(
        replaceCurrentViewSearch(
          $.props.workspace.workspaceId,
          $.props.workspace.role,
          $.props.search,
          null,
        ),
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
        Router.push(
          AppRoute,
          AppRoute.CompanyDetail({
            params: { companyId },
            search: { workspace: $.props.workspace.workspaceId },
          }),
        ).pipe(Command.asNoop),
      ),
    NavigateToCompany: ($, { companyId }) =>
      $.run(
        Router.push(
          AppRoute,
          AppRoute.CompanyDetail({
            params: { companyId },
            search: { workspace: $.props.workspace.workspaceId },
          }),
        ).pipe(Command.asNoop),
      ),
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
      h.div.class(sx(companiesStyles.header)).children(
        h.div
          .class(sx(companiesStyles.headingGroup))
          .children(
            h.p
              .class(sx(companiesStyles.breadcrumb))
              .children(`${t('Objects')} / ${t('Companies')}`),
            h.h1.class(sx(companiesStyles.title)).children(t('Companies')),
            h.p
              .class(sx(companiesStyles.subtitle))
              .children(t('Manage the companies in your workspace.')),
          ),
        KitDialog(h, {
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
                Cancelled: () =>
                  CompaniesMessage.ToggledCreateDialog({ open: false }),
                RequestedLoadMoreOwners: () =>
                  CompaniesMessage.RequestedLoadMoreOwners(),
              },
            }),
        }),
      ),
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
      h.div
        .class(sx(companiesStyles.toolbar))
        .children(
          h.h2
            .class(sx(companiesStyles.toolbarHeading))
            .children(
              isFilteredAccountListQuery(query)
                ? t('Filtered companies')
                : t('All companies'),
            ),
          h.span
            .class(sx(companiesStyles.mutedText))
            .children(
              model.accountsLoading || model.accountsLoadingMore
                ? t('Loading…')
                : `${String(model.accounts.length)} ${t('loaded')}`,
            ),
        ),
      renderAccountsContent(h, model, workspaceId, query, t),
    );
  },
});
