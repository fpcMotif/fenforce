// traits-ignore-file represent-missing-lookups-explicitly: Nullable pendingContactId, cursor, and notice fields mirror Convex trash list wire types.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import { Array, Effect, pipe, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import { ContactHistory } from '../../components/contact-history.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type { ContactRecord } from '../../domain/contact.ts';
import {
  ContactRecordSchema,
  WatchContactTrashUpdateSchema,
} from '../../domain/contact.ts';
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
import { sx } from '../../kit/sx.ts';
import { ContactService } from '../../services/contact-service.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import { companiesStyles } from './companies-styles.ts';
import {
  LoadMoreTrashedContactsCommand,
  LoadMoreTrashedContactsOutcome,
} from './contact-detail-commands.ts';
import {
  LifecycleContactOutcome,
  RestoreContactCommand,
} from './contact-lifecycle-commands.ts';
import {
  pushPeopleRoute,
  renderObjectEmptyCard,
  renderObjectLoadMore,
} from './object-page-shared.ts';

const PEOPLE_TRASH_HEADING_REF = Html.ref('people-trash-heading', 'h1');

const RestoreNoticeSchema = Schema.NullOr(
  Schema.Literals(['restored', 'changed', 'failed']),
);

const PeopleTrashMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  WatchUpdated: { update: WatchContactTrashUpdateSchema },
  ClickedRestore: { contact: ContactRecordSchema },
  ReceivedRestoreOutcome: {
    contactId: Schema.String,
    outcome: LifecycleContactOutcome,
  },
  ClickedLoadMore: {},
  ReceivedLoadMoreOutcome: { outcome: LoadMoreTrashedContactsOutcome },
  NavigateToPeople: {},
  CompletedFocus: {},
});

type PeopleTrashMessageValue = typeof PeopleTrashMessage.Type;

const PeopleTrashModelSchema = Schema.Struct({
  loaded: Schema.Boolean,
  loadFailed: Schema.Boolean,
  connected: Schema.Boolean,
  firstPage: Schema.Array(ContactRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  extraContacts: Schema.Array(ContactRecordSchema),
  hasLoadedMore: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadMoreFailed: Schema.Boolean,
  requestId: Schema.Finite,
  pendingContactId: Schema.NullOr(Schema.String),
  restoreNotice: RestoreNoticeSchema,
});

const renderRestoreNotice = (
  h: Html.H<PeopleTrashMessageValue>,
  notice: 'restored' | 'changed' | 'failed',
  t: Translator,
) => {
  if (notice === 'restored') {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Person restored. It is available in People.'));
  }

  return h.p
    .attr('role', 'alert')
    .class(sx(controlStyles.alert))
    .children(
      notice === 'changed'
        ? t(
            'This person changed before your restore was saved. Your request was not applied.',
          )
        : t('Unable to restore this person. Try again.'),
    );
};

const renderTrashedContactCard = (
  h: Html.H<PeopleTrashMessageValue>,
  contact: ContactRecord,
  options: {
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly workspaceId: string;
    readonly pendingContactId: string | null;
    readonly t: Translator;
  },
) => {
  const { locale, workspaceId, pendingContactId, t } = options;
  const isThisPending = pendingContactId === contact._id;
  const anyPending = pendingContactId !== null;

  const deletedLabel =
    contact.deletedAt === null
      ? '—'
      : formatIsoDate(new Date(contact.deletedAt), DEFAULT_FORMAT_PREFERENCES);

  return h.li
    .key(contact._id)
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.div.class(sx(companiesStyles.recordRow)).children(
        h.div
          .class(sx(companiesStyles.headingGroup))
          .children(
            h.strong.children(contact.lastName),
            h.span
              .class(sx(companiesStyles.mutedText))
              .children(
                `${t('Company')}: ${contact.accountName} · ${t('Email')}: ${contact.email ?? '—'} · ${t('Created by')}: ${contact.createdByName} · ${deletedLabel}`,
              ),
          ),
        contact.permissions.canRestore
          ? KitButton(h, {
              variant: 'secondary',
              size: 'sm',
              disabled: anyPending,
              onPress: PeopleTrashMessage.ClickedRestore({ contact }),
            }).children(isThisPending ? t('Restoring…') : t('Restore'))
          : undefined,
      ),
      ContactHistory(h, {
        key: `people-trash-history-${contact._id}`,
        props: {
          locale,
          workspaceId,
          contactId: contact._id,
        },
      }),
    );
};

const renderTrashBody = (
  h: Html.H<PeopleTrashMessageValue>,
  model: typeof PeopleTrashModelSchema.Type,
  options: {
    readonly items: readonly ContactRecord[];
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly workspaceId: string;
    readonly t: Translator;
  },
) => {
  const { items, locale, workspaceId, t } = options;

  if (!model.loaded) {
    return h.p
      .class(sx(companiesStyles.mutedText))
      .children(t('Loading trash…'));
  }

  if (Array.isReadonlyArrayEmpty(items)) {
    return renderObjectEmptyCard(h, t('Trash is empty'));
  }

  return h.div.class(sx(controlStyles.form)).children(
    h.ul.class(sx(companiesStyles.recordList)).children(
      ...pipe(
        items,
        Array.map((contact) =>
          renderTrashedContactCard(h, contact, {
            locale,
            workspaceId,
            pendingContactId: model.pendingContactId,
            t,
          }),
        ),
      ),
    ),
    model.loadMoreFailed
      ? h.p
          .attr('role', 'alert')
          .class(sx(controlStyles.alert))
          .children(t('Unable to load trash. Try again.'))
      : undefined,
    model.isDone || model.continueCursor === null
      ? undefined
      : renderObjectLoadMore(h, {
          loadingMore: model.loadingMore,
          disabled: model.loadingMore || model.pendingContactId !== null,
          onPress: PeopleTrashMessage.ClickedLoadMore(),
          t,
        }),
  );
};

export const PeopleTrashPage = Html.component({
  name: 'PeopleTrashPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
  }),
  model: PeopleTrashModelSchema,
  message: PeopleTrashMessage,
}).make({
  init: () => ({
    loaded: false,
    loadFailed: false,
    connected: true,
    firstPage: [],
    isDone: true,
    continueCursor: null,
    extraContacts: [],
    hasLoadedMore: false,
    loadingMore: false,
    loadMoreFailed: false,
    requestId: 0,
    pendingContactId: null,
    restoreNotice: null,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'people-trash-connection',
      convexConnectionStream((connected) =>
        PeopleTrashMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make('people-trash-list', props.workspace.workspaceId, () =>
      ContactService.use((service) =>
        Effect.succeed(
          service.watchListTrash({
            workspaceId: props.workspace.workspaceId,
          }),
        ),
      ).pipe(
        Stream.unwrap,
        Stream.map((update) => PeopleTrashMessage.WatchUpdated({ update })),
      ),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    CompletedFocus: ($) => $.model,
    WatchUpdated: ($, { update }) => {
      if (WatchContactTrashUpdateSchema.guards.Failed(update)) {
        return $.evolve({ loaded: true, loadFailed: true });
      }

      if ($.model.hasLoadedMore) {
        return $.evolve({
          loaded: true,
          loadFailed: false,
          firstPage: [...update.page.items],
        });
      }

      return $.evolve({
        loaded: true,
        loadFailed: false,
        firstPage: [...update.page.items],
        isDone: update.page.isDone,
        continueCursor: update.page.isDone ? null : update.page.continueCursor,
      });
    },
    ClickedRestore: ($, { contact }) => {
      if (
        $.model.pendingContactId !== null ||
        !contact.permissions.canRestore
      ) {
        return $.model;
      }

      return $.evolve({
        pendingContactId: contact._id,
        restoreNotice: null,
      }).run(
        RestoreContactCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          contactId: contact._id,
          expectedRevision: contact.revision,
        }).pipe(
          Command.map((outcome) =>
            PeopleTrashMessage.ReceivedRestoreOutcome({
              contactId: contact._id,
              outcome,
            }),
          ),
        ),
      );
    },
    ReceivedRestoreOutcome: ($, { contactId, outcome }) =>
      LifecycleContactOutcome.match(outcome, {
        Succeeded: () =>
          $.evolve({
            pendingContactId: null,
            restoreNotice: 'restored',
            extraContacts: pipe(
              $.model.extraContacts,
              Array.filter((item) => item._id !== contactId),
            ),
          }).run(
            HtmlCommand.focus(PEOPLE_TRASH_HEADING_REF, () =>
              PeopleTrashMessage.CompletedFocus(),
            ),
          ),
        Failed: ({ code }) =>
          $.evolve({
            pendingContactId: null,
            restoreNotice: code === 'CONTACT_CHANGED' ? 'changed' : 'failed',
          }),
      }),
    ClickedLoadMore: ($) => {
      if (
        $.model.pendingContactId !== null ||
        $.model.loadingMore ||
        $.model.isDone ||
        $.model.continueCursor === null
      ) {
        return $.model;
      }

      const nextRequestId = $.model.requestId + 1;

      return $.evolve({
        loadingMore: true,
        loadMoreFailed: false,
        requestId: nextRequestId,
      }).run(
        LoadMoreTrashedContactsCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          cursor: $.model.continueCursor,
          requestId: nextRequestId,
        }).pipe(
          Command.map((outcome) =>
            PeopleTrashMessage.ReceivedLoadMoreOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedLoadMoreOutcome: ($, { outcome }) =>
      LoadMoreTrashedContactsOutcome.match(outcome, {
        LoadedTrashPage: ({ page, requestId }) => {
          if (requestId !== $.model.requestId) {
            return $.model;
          }

          return $.evolve({
            extraContacts: mergeById(
              $.model.extraContacts,
              page.items,
              (item) => item._id,
            ),
            hasLoadedMore: true,
            isDone: page.isDone,
            continueCursor: page.isDone ? null : page.continueCursor,
            loadingMore: false,
            loadMoreFailed: false,
          });
        },
        LoadTrashFailed: ({ requestId }) =>
          requestId === $.model.requestId
            ? $.evolve({ loadingMore: false, loadMoreFailed: true })
            : $.model,
      }),
    NavigateToPeople: ($) =>
      $.run(pushPeopleRoute($.props.workspace.workspaceId)),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (model.loadFailed) {
      return PreviewErrorView(h, {
        title: t('Unable to load trash. Try again.'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Back to people'),
          onPress: PeopleTrashMessage.NavigateToPeople(),
        },
      });
    }

    const items = mergeById(
      model.firstPage,
      model.extraContacts,
      (contact) => contact._id,
    );

    return h.section.class(sx(companiesStyles.page)).children(
      h.div.class(sx(companiesStyles.header)).children(
        h.div
          .class(sx(companiesStyles.headingGroup))
          .children(
            h.p
              .class(sx(companiesStyles.breadcrumb))
              .children(`${t('Objects')} / ${t('People')} / ${t('Trash')}`),
            h.h1
              .attr('tabindex', '-1')
              .ref(PEOPLE_TRASH_HEADING_REF)
              .class(sx(companiesStyles.title))
              .children(t('Trash')),
          ),
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          onPress: PeopleTrashMessage.NavigateToPeople(),
        }).children(t('Back to people')),
      ),
      model.pendingContactId !== null && !model.connected
        ? h.p
            .attr('role', 'status')
            .class(sx(controlStyles.status))
            .children(
              t(
                'Reconnecting… Your change will be confirmed when the connection returns.',
              ),
            )
        : undefined,
      model.restoreNotice === null
        ? undefined
        : renderRestoreNotice(h, model.restoreNotice, t),
      renderTrashBody(h, model, {
        items,
        locale: h.props.locale,
        workspaceId: h.props.workspace.workspaceId,
        t,
      }),
    );
  },
});
