// traits-ignore-file represent-missing-lookups-explicitly: Nullable cursor, filter selection, and error fields mirror Convex list query contracts.
import { Command, Router, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, Function as Fn, Option, pipe, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import { AccountPicker } from '../../components/account-picker.ts';
import { ContactForm } from '../../components/contact-form.ts';
import { controlStyles } from '../../components/control-styles.ts';
import { ListSearchForm } from '../../components/list-search-form.ts';
import type { SelectedAccount } from '../../domain/account.ts';
import { SelectedAccountSchema } from '../../domain/account.ts';
import type { ContactRecord } from '../../domain/contact.ts';
import {
  CONTACT_LAST_NAME_MAX_LENGTH,
  CONTACT_PAGE_SIZE,
  ContactRecordSchema,
} from '../../domain/contact.ts';
import type {
  ContactListQuery,
  PeopleRouteSearch,
} from '../../domain/contact-query.ts';
import {
  PeopleRouteSearchSchema,
  readContactListQuery,
  toPeopleRouteSearch,
} from '../../domain/contact-query.ts';
import { mergeById } from '../../domain/convex-page.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../../domain/locale.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { KitDialog } from '../../kit/dialog.ts';
import { trashIcon } from '../../kit/icons.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute } from '../../routes.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import { companiesStyles } from './companies-styles.ts';
import {
  ListContactsCommand,
  ListContactsOutcome,
} from './contact-list-commands.ts';
import {
  pushCompanyDetailRoute,
  pushPeopleTrashRoute,
  pushPersonDetailRoute,
  renderObjectEmptyCard,
  renderObjectHeader,
  renderObjectLoadingCard,
  renderObjectLoadMore,
  renderObjectTable,
  renderObjectToolbar,
} from './object-page-shared.ts';

const PeopleMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  QueryChanged: {
    workspaceId: Schema.String,
    search: PeopleRouteSearchSchema,
  },
  ReceivedContactsOutcome: { outcome: ListContactsOutcome },
  SubmittedSearch: { search: Schema.String },
  PickedAccountFilter: { account: Schema.NullOr(SelectedAccountSchema) },
  ClearedAccountFilter: {},
  RequestedLoadMore: {},
  ClickedReload: {},
  ToggledCreateDialog: { open: Schema.Boolean },
  CreatedContact: { contactId: Schema.String },
  NavigateToPerson: { personId: Schema.String },
  NavigateToCompany: { companyId: Schema.String },
  NavigateToTrash: {},
});

type PeopleMessageValue = typeof PeopleMessage.Type;

const PeopleModelSchema = Schema.Struct({
  activeWorkspaceId: Schema.NullOr(Schema.String),
  connected: Schema.Boolean,
  contacts: Schema.Array(ContactRecordSchema),
  contactsIsDone: Schema.Boolean,
  contactsCursor: Schema.NullOr(Schema.String),
  contactsLoading: Schema.Boolean,
  contactsLoadingMore: Schema.Boolean,
  contactsError: Schema.Boolean,
  unavailableAccountFilter: Schema.Boolean,
  contactsRequestId: Schema.Finite,
  selectedAccount: Schema.NullOr(SelectedAccountSchema),
  createDialogOpen: Schema.Boolean,
  createFormGeneration: Schema.Finite,
});

type PeopleModel = typeof PeopleModelSchema.Type;

const buildPeopleSubscriptionKey = (
  workspaceId: string,
  search: PeopleRouteSearch,
): string => {
  const query = readContactListQuery(search);

  return `${workspaceId}|${query.search}|${query.accountId ?? ''}`;
};

const isFilteredQuery = (query: ContactListQuery): boolean =>
  query.search !== '' || query.accountId !== null;

const resolveFilterValue = (
  query: ContactListQuery,
  model: PeopleModel,
): SelectedAccount | null => {
  if (query.accountId === null) {
    return null;
  }

  if (model.selectedAccount?.accountId === query.accountId) {
    return model.selectedAccount;
  }

  const matched = Array.findFirst(
    model.contacts,
    (contact) => contact.accountId === query.accountId,
  );

  return {
    accountId: query.accountId,
    accountName: Option.match(matched, {
      onNone: () => null,
      onSome: (contact) => contact.accountName,
    }),
  };
};

const issueListContacts = (
  workspaceId: string,
  query: ContactListQuery,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  ListContactsCommand.make({
    workspaceId,
    query,
    cursor,
    append,
    numItems: CONTACT_PAGE_SIZE,
    requestId,
  }).pipe(
    Command.map((outcome) =>
      PeopleMessage.ReceivedContactsOutcome({ outcome }),
    ),
  );

const pushPeopleQuery = (workspaceId: string, query: ContactListQuery) =>
  Router.push(
    AppRoute,
    AppRoute.People({
      search: toPeopleRouteSearch(workspaceId, query),
    }),
  ).pipe(Command.asNoop);

const renderContactRow = (
  h: Html.H<PeopleMessageValue>,
  contact: ContactRecord,
  workspaceId: string,
) => {
  const personRoute = AppRoute.PersonDetail({
    params: { personId: contact._id },
    search: { workspace: workspaceId },
  });

  const companyRoute = AppRoute.CompanyDetail({
    params: { companyId: contact.accountId },
    search: { workspace: workspaceId },
  });

  return h.tr
    .key(contact._id)
    .class(sx(companiesStyles.bodyRow))
    .children(
      h.td.class(sx(companiesStyles.bodyCell)).children(
        h.a
          .attr('href', AppRoute.print(personRoute))
          .class(sx(companiesStyles.companyLink))
          .on(
            'click',
            PeopleMessage.NavigateToPerson({ personId: contact._id }),
            { preventDefault: true },
          )
          .children(contact.lastName),
      ),
      h.td.class(sx(companiesStyles.bodyCell)).children(
        h.a
          .attr('href', AppRoute.print(companyRoute))
          .class(sx(companiesStyles.companyLink))
          .on(
            'click',
            PeopleMessage.NavigateToCompany({ companyId: contact.accountId }),
            { preventDefault: true },
          )
          .children(contact.accountName),
      ),
      h.td.class(sx(companiesStyles.bodyCell)).children(contact.email ?? '—'),
      h.td.class(sx(companiesStyles.bodyCell)).children(contact.createdByName),
      h.td
        .class(sx(companiesStyles.bodyCell, companiesStyles.numericCell))
        .children(
          formatIsoDate(
            new Date(contact.createdAt),
            DEFAULT_FORMAT_PREFERENCES,
          ),
        ),
    );
};

const renderUnavailableFilterBanner = (
  h: Html.H<PeopleMessageValue>,
  t: Translator,
) =>
  h.div.class(sx(companiesStyles.inlineCard)).children(
    h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(
        t(
          'That company filter is unavailable or invalid, so no people are shown.',
        ),
      ),
    h.div.class(sx(companiesStyles.formActions)).children(
      KitButton(h, {
        variant: 'secondary',
        size: 'sm',
        onPress: PeopleMessage.ClearedAccountFilter(),
      }).children(t('Clear company filter')),
    ),
  );

const renderPeopleContent = (
  h: Html.H<PeopleMessageValue>,
  model: PeopleModel,
  workspaceId: string,
  query: ContactListQuery,
  t: Translator,
) => {
  if (model.unavailableAccountFilter) {
    return renderUnavailableFilterBanner(h, t);
  }

  if (model.contactsLoading && Array.isReadonlyArrayEmpty(model.contacts)) {
    return renderObjectLoadingCard(h, t('Loading people…'));
  }

  if (Array.isReadonlyArrayEmpty(model.contacts)) {
    const filtered = isFilteredQuery(query);

    return renderObjectEmptyCard(
      h,
      filtered ? t('No people match') : t('No people yet'),
      filtered
        ? t('Change the search or company filter to see more people.')
        : t('Add a person and link them to a company.'),
    );
  }

  return renderObjectTable(h, {
    headers: [
      t('Last name'),
      t('Company'),
      t('Email'),
      t('Created by'),
      t('Creation date'),
    ],
    rows: pipe(
      model.contacts,
      Array.map((contact) => renderContactRow(h, contact, workspaceId)),
    ),
    loadMore:
      model.contactsIsDone || model.contactsCursor === null
        ? undefined
        : renderObjectLoadMore(h, {
            loadingMore: model.contactsLoadingMore,
            onPress: PeopleMessage.RequestedLoadMore(),
            t,
          }),
  });
};

export const PeoplePage = Html.component({
  name: 'PeoplePage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
    search: PeopleRouteSearchSchema,
  }),
  model: PeopleModelSchema,
  message: PeopleMessage,
}).make({
  init: () => ({
    activeWorkspaceId: null,
    connected: true,
    contacts: [],
    contactsIsDone: true,
    contactsCursor: null,
    contactsLoading: true,
    contactsLoadingMore: false,
    contactsError: false,
    unavailableAccountFilter: false,
    contactsRequestId: 0,
    selectedAccount: null,
    createDialogOpen: false,
    createFormGeneration: 0,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'people-connection',
      convexConnectionStream((connected) =>
        PeopleMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make(
      'people-query',
      buildPeopleSubscriptionKey(props.workspace.workspaceId, props.search),
      () =>
        Stream.succeed(
          PeopleMessage.QueryChanged({
            workspaceId: props.workspace.workspaceId,
            search: props.search,
          }),
        ),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    QueryChanged: ($, { workspaceId, search }) => {
      const workspaceSwitched = $.model.activeWorkspaceId !== workspaceId;
      const query = readContactListQuery(search);
      const nextRequestId = $.model.contactsRequestId + 1;

      const keepSelected =
        !workspaceSwitched &&
        query.accountId !== null &&
        $.model.selectedAccount?.accountId === query.accountId;

      return $.evolve({
        activeWorkspaceId: workspaceId,
        contacts: [],
        contactsIsDone: true,
        contactsCursor: null,
        contactsLoading: true,
        contactsLoadingMore: false,
        contactsError: false,
        unavailableAccountFilter: false,
        contactsRequestId: nextRequestId,
        selectedAccount: keepSelected ? $.model.selectedAccount : null,
      }).run(issueListContacts(workspaceId, query, null, false, nextRequestId));
    },
    ReceivedContactsOutcome: ($, { outcome }) =>
      ListContactsOutcome.match(outcome, {
        ListedContacts: ({ page, append, requestId }) => {
          if (requestId !== $.model.contactsRequestId) {
            return $.model;
          }

          return $.evolve({
            contacts: append
              ? mergeById($.model.contacts, page.items, (item) => item._id)
              : [...page.items],
            contactsIsDone: page.isDone,
            contactsCursor: page.isDone ? null : page.continueCursor,
            contactsLoading: false,
            contactsLoadingMore: false,
            contactsError: false,
            unavailableAccountFilter: false,
          });
        },
        AccountFilterUnavailable: ({ requestId }) => {
          if (requestId !== $.model.contactsRequestId) {
            return $.model;
          }

          return $.evolve({
            contacts: [],
            contactsIsDone: true,
            contactsCursor: null,
            contactsLoading: false,
            contactsLoadingMore: false,
            contactsError: false,
            unavailableAccountFilter: true,
          });
        },
        ListContactsFailed: ({ requestId }) => {
          if (requestId !== $.model.contactsRequestId) {
            return $.model;
          }

          return $.evolve({
            contacts: [],
            contactsLoading: false,
            contactsLoadingMore: false,
            contactsError: true,
            unavailableAccountFilter: false,
          });
        },
      }),
    SubmittedSearch: ($, { search }) => {
      const current = readContactListQuery($.props.search);

      return $.run(
        pushPeopleQuery($.props.workspace.workspaceId, {
          search,
          accountId: current.accountId,
        }),
      );
    },
    PickedAccountFilter: ($, { account }) => {
      const current = readContactListQuery($.props.search);

      return $.evolve({ selectedAccount: account }).run(
        pushPeopleQuery($.props.workspace.workspaceId, {
          search: current.search,
          accountId: account?.accountId ?? null,
        }),
      );
    },
    ClearedAccountFilter: ($) => {
      const current = readContactListQuery($.props.search);

      return $.evolve({ selectedAccount: null }).run(
        pushPeopleQuery($.props.workspace.workspaceId, {
          search: current.search,
          accountId: null,
        }),
      );
    },
    RequestedLoadMore: ($) => {
      if (
        $.model.contactsLoading ||
        $.model.contactsLoadingMore ||
        $.model.contactsIsDone ||
        $.model.contactsCursor === null
      ) {
        return $.model;
      }

      const query = readContactListQuery($.props.search);
      const nextRequestId = $.model.contactsRequestId + 1;

      return $.evolve({
        contactsLoadingMore: true,
        contactsRequestId: nextRequestId,
      }).run(
        issueListContacts(
          $.props.workspace.workspaceId,
          query,
          $.model.contactsCursor,
          true,
          nextRequestId,
        ),
      );
    },
    ClickedReload: ($) => {
      const query = readContactListQuery($.props.search);
      const nextRequestId = $.model.contactsRequestId + 1;

      return $.evolve({
        contactsLoading: true,
        contactsLoadingMore: false,
        contactsError: false,
        unavailableAccountFilter: false,
        contactsRequestId: nextRequestId,
      }).run(
        issueListContacts(
          $.props.workspace.workspaceId,
          query,
          null,
          false,
          nextRequestId,
        ),
      );
    },
    ToggledCreateDialog: ($, { open }) =>
      $.evolve({
        createDialogOpen: open,
        createFormGeneration: open
          ? $.model.createFormGeneration + 1
          : $.model.createFormGeneration,
      }),
    CreatedContact: ($, { contactId }) =>
      $.evolve({ createDialogOpen: false }).run(
        pushPersonDetailRoute($.props.workspace.workspaceId, contactId),
      ),
    NavigateToPerson: ($, { personId }) =>
      $.run(pushPersonDetailRoute($.props.workspace.workspaceId, personId)),
    NavigateToCompany: ($, { companyId }) =>
      $.run(pushCompanyDetailRoute($.props.workspace.workspaceId, companyId)),
    NavigateToTrash: ($) =>
      $.run(pushPeopleTrashRoute($.props.workspace.workspaceId)),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const query = readContactListQuery(h.props.search);
    const { workspaceId } = h.props.workspace;

    if (model.contactsError) {
      return PreviewErrorView(h, {
        title: t('Unable to load this page. Try reloading.'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Reload'),
          onPress: PeopleMessage.ClickedReload(),
        },
      });
    }

    return h.section.class(sx(companiesStyles.page)).children(
      renderObjectHeader(h, {
        breadcrumb: `${t('Objects')} / ${t('People')}`,
        title: t('People'),
        subtitle: t('Manage the people in your workspace.'),
        actions: h.div.class(sx(companiesStyles.formActions)).children(
          KitButton(h, {
            variant: 'secondary',
            onPress: PeopleMessage.NavigateToTrash(),
          }).children(trashIcon(h), t('Trash')),
          KitDialog(h, {
            key: 'new-person-dialog',
            open: model.createDialogOpen,
            triggerVariant: 'primary',
            triggerLabel: t('New person'),
            title: t('New person'),
            closeLabel: t('Close'),
            onOpenChange: (open) => PeopleMessage.ToggledCreateDialog({ open }),
            body: () =>
              ContactForm(h, {
                key: `new-person-form-${String(model.createFormGeneration)}`,
                props: {
                  locale: h.props.locale,
                  workspaceId,
                  connected: model.connected,
                },
                onEmit: {
                  CreatedContact: ({ contactId }) =>
                    PeopleMessage.CreatedContact({ contactId }),
                  UpdatedContact: Fn.constUndefined,
                  Cancelled: () =>
                    PeopleMessage.ToggledCreateDialog({ open: false }),
                },
              }),
          }),
        ),
      }),
      h.div.class(sx(companiesStyles.controlsRow)).children(
        h.div.class(sx(companiesStyles.searchBoxWrap)).children(
          ListSearchForm(h, {
            key: 'people-search-form',
            props: {
              locale: h.props.locale,
              search: query.search,
              label: t('Search people'),
              placeholder: t('Search by last name'),
              maxLength: CONTACT_LAST_NAME_MAX_LENGTH,
              errorMessage: t('Enter a search of up to 100 characters.'),
            },
            onEmit: {
              SubmittedSearch: ({ search }) =>
                PeopleMessage.SubmittedSearch({ search }),
            },
          }),
        ),
        h.div.class(sx(companiesStyles.filterFieldWrap)).children(
          AccountPicker(h, {
            key: 'people-account-filter',
            props: {
              locale: h.props.locale,
              workspaceId,
              label: t('Filter by company'),
              emptyLabel: t('All companies'),
              value: resolveFilterValue(query, model),
              required: false,
              disabled: false,
              invalid: false,
              errorMessage: null,
            },
            onEmit: {
              ChangedAccount: ({ account }) =>
                PeopleMessage.PickedAccountFilter({ account }),
            },
          }),
        ),
      ),
      model.unavailableAccountFilter
        ? undefined
        : renderObjectToolbar(
            h,
            t('People'),
            model.contactsLoading || model.contactsLoadingMore
              ? t('Loading…')
              : `${String(model.contacts.length)} ${t('loaded')}`,
          ),
      renderPeopleContent(h, model, workspaceId, query, t),
    );
  },
});
