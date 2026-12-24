// traits-ignore-file represent-missing-lookups-explicitly: Nullable cursor and optional contact fields mirror Convex paginated responses.
// traits-ignore-file model-exclusive-phases-as-variants: Flat model preserves loaded contacts across loadMore and failed refresh states.
import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, pipe, Schema } from 'effect';
import type { ContactSummary } from '../domain/contact-summary.ts';
import { ContactSummarySchema } from '../domain/contact-summary.ts';
import { mergeById, nextLoadMoreRequest } from '../domain/convex-page.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import {
  LoadLinkedContactsCommand,
  LoadLinkedContactsOutcome,
} from '../pages/objects/account-detail-commands.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { AppRoute, pushAppRoute } from '../routes.ts';
import { subscribeCompanyScope } from './account-display.ts';
import { controlStyles } from './control-styles.ts';

const ContactsMessage = UiSchema.TaggedEnum({
  ScopeChanged: { workspaceId: Schema.String, companyId: Schema.String },
  ClickedLoadMore: {},
  NavigateToPerson: { personId: Schema.String },
  ReceivedContactsOutcome: { outcome: LoadLinkedContactsOutcome },
});

type ContactsMessageValue = typeof ContactsMessage.Type;

const ContactsModelSchema = Schema.Struct({
  loading: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadFailed: Schema.Boolean,
  contacts: Schema.Array(ContactSummarySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  requestId: Schema.Finite,
});

const issueLoadContacts = (options: {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly cursor: string | null;
  readonly append: boolean;
  readonly requestId: number;
}) =>
  LoadLinkedContactsCommand.make(options).pipe(
    Command.map((outcome) =>
      ContactsMessage.ReceivedContactsOutcome({ outcome }),
    ),
  );

const renderContactItem = (
  h: Html.H<ContactsMessageValue>,
  options: {
    readonly contact: ContactSummary;
    readonly workspaceId: string;
  },
) => {
  const { contact, workspaceId } = options;

  const route = AppRoute.PersonDetail({
    params: { personId: contact._id },
    search: { workspace: workspaceId },
  });

  return h.li
    .key(contact._id)
    .class(sx(companiesStyles.recordRow))
    .children(
      h.a
        .attr('href', AppRoute.print(route))
        .class(sx(companiesStyles.companyLink))
        .on(
          'click',
          ContactsMessage.NavigateToPerson({ personId: contact._id }),
          { preventDefault: true },
        )
        .children(contact.lastName),
      h.span
        .class(sx(companiesStyles.mutedText))
        .children(contact.email ?? '—'),
    );
};

const renderContactsBody = (
  h: Html.H<ContactsMessageValue>,
  options: {
    readonly contacts: readonly ContactSummary[];
    readonly workspaceId: string;
    readonly loading: boolean;
    readonly loadFailed: boolean;
    readonly t: Translator;
  },
) => {
  const { contacts, workspaceId, loading, loadFailed, t } = options;

  if (loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Loading people…'));
  }

  if (loadFailed) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load people. Try again.'));
  }

  if (Array.isReadonlyArrayEmpty(contacts)) {
    return h.p
      .class(sx(companiesStyles.mutedText))
      .children(t('No people linked to this company yet.'));
  }

  return h.ul.class(sx(companiesStyles.recordList)).children(
    ...pipe(
      contacts,
      Array.map((contact) => renderContactItem(h, { contact, workspaceId })),
    ),
  );
};

export const CompanyContacts = Html.component({
  name: 'CompanyContacts',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    companyId: Schema.String,
  }),
  model: ContactsModelSchema,
  message: ContactsMessage,
}).make({
  init: () => ({
    loading: false,
    loadingMore: false,
    loadFailed: false,
    contacts: [],
    isDone: true,
    continueCursor: null,
    requestId: 1,
  }),
  subscriptions: ({ props }) => [
    subscribeCompanyScope(
      'company-contacts-scope',
      props.workspaceId,
      props.companyId,
      (scope) => ContactsMessage.ScopeChanged(scope),
    ),
  ],
  update: {
    ScopeChanged: ($, { workspaceId, companyId }) => {
      const requestId = $.model.requestId + 1;

      return $.evolve({
        loading: true,
        loadingMore: false,
        loadFailed: false,
        contacts: [],
        isDone: true,
        continueCursor: null,
        requestId,
      }).run(
        issueLoadContacts({
          workspaceId,
          companyId,
          cursor: null,
          append: false,
          requestId,
        }),
      );
    },
    ClickedLoadMore: ($) => {
      const next = nextLoadMoreRequest($.model);

      return next === null
        ? $.model
        : $.evolve({ loadingMore: true, requestId: next.requestId }).run(
            issueLoadContacts({
              workspaceId: $.props.workspaceId,
              companyId: $.props.companyId,
              cursor: next.cursor,
              append: true,
              requestId: next.requestId,
            }),
          );
    },
    NavigateToPerson: ($, { personId }) =>
      $.run(
        pushAppRoute(
          AppRoute.PersonDetail({
            params: { personId },
            search: { workspace: $.props.workspaceId },
          }),
        ),
      ),
    ReceivedContactsOutcome: ($, { outcome }) =>
      outcome.requestId === $.model.requestId
        ? LoadLinkedContactsOutcome.match(outcome, {
            LoadedContacts: ({ page, append }) =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: false,
                contacts: append
                  ? mergeById(
                      $.model.contacts,
                      page.items,
                      (contact) => contact._id,
                    )
                  : [...page.items],
                isDone: page.isDone,
                continueCursor: page.isDone ? null : page.continueCursor,
              }),
            LoadContactsFailed: () =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: Array.isReadonlyArrayEmpty($.model.contacts),
              }),
          })
        : $.model,
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return h.section
      .attr('aria-label', t('People'))
      .class(sx(companiesStyles.savedViewsBox))
      .children(
        h.h2.class(sx(companiesStyles.toolbarHeading)).children(t('People')),
        renderContactsBody(h, {
          contacts: model.contacts,
          workspaceId: h.props.workspaceId,
          loading: model.loading,
          loadFailed: model.loadFailed,
          t,
        }),
        !model.isDone && model.continueCursor !== null
          ? h.div.class(sx(companiesStyles.formActions)).children(
              KitButton(h, {
                variant: 'secondary',
                size: 'sm',
                disabled: model.loadingMore,
                onPress: ContactsMessage.ClickedLoadMore(),
              }).children(
                model.loadingMore ? t('Loading…') : t('Load more people'),
              ),
            )
          : undefined,
      );
  },
});
