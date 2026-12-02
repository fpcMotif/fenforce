// traits-ignore-file represent-missing-lookups-explicitly: Nullable snapshot and cursor fields mirror Convex contact history wire payloads.
import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, pipe, Schema } from 'effect';
import type { ContactHistoryEntry } from '../domain/contact.ts';
import { ContactHistoryEntrySchema } from '../domain/contact.ts';
import { nextLoadMoreRequest } from '../domain/convex-page.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import {
  LoadContactHistoryCommand,
  LoadContactHistoryOutcome,
} from '../pages/objects/contact-detail-commands.ts';
import { renderDetailRow, subscribeRecordScope } from './account-display.ts';
import { controlStyles } from './control-styles.ts';
import {
  buildHistoryLoadedPatch,
  formatHistoryMeta,
  renderHistoryLoadMoreButton,
  renderHistoryStatusBanner,
  renderNotCreatedYet,
  toggleSnapshotKey,
} from './object-history-shared.ts';

const HistoryMessage = UiSchema.TaggedEnum({
  ScopeChanged: { workspaceId: Schema.String, contactId: Schema.String },
  ToggledExpanded: {},
  ToggledSnapshot: { key: Schema.String },
  ClickedLoadMore: {},
  ReceivedHistoryOutcome: { outcome: LoadContactHistoryOutcome },
});

type HistoryMessageValue = typeof HistoryMessage.Type;

const HistoryModelSchema = Schema.Struct({
  expanded: Schema.Boolean,
  loading: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadFailed: Schema.Boolean,
  entries: Schema.Array(ContactHistoryEntrySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  requestId: Schema.Finite,
  openSnapshotKeys: Schema.Array(Schema.String),
});

type HistoryModel = typeof HistoryModelSchema.Type;

const issueContactHistory = (options: {
  readonly workspaceId: string;
  readonly contactId: string;
  readonly cursor: string | null;
  readonly append: boolean;
  readonly requestId: number;
}) =>
  LoadContactHistoryCommand.make(options).pipe(
    Command.map((outcome) =>
      HistoryMessage.ReceivedHistoryOutcome({ outcome }),
    ),
  );

const renderContactSnapshot = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly values: ContactHistoryEntry['before'];
    readonly snapshotKey: string;
    readonly t: Translator;
  },
) => {
  const { values, snapshotKey, t } = options;

  if (values === null) {
    return renderNotCreatedYet(h, t);
  }

  return h.dl
    .class(sx(companiesStyles.detailList))
    .children(
      renderDetailRow(
        h,
        t('Last name'),
        values.lastName,
        false,
        `${snapshotKey}-last-name`,
      ),
      renderDetailRow(
        h,
        t('Company'),
        values.account.restricted
          ? t('Restricted company')
          : values.account.accountName,
        false,
        `${snapshotKey}-account`,
      ),
      renderDetailRow(
        h,
        t('Email'),
        values.email ?? '—',
        false,
        `${snapshotKey}-email`,
      ),
      renderDetailRow(
        h,
        t('State'),
        values.deletedAt === null ? t('Active') : t('Trashed'),
        false,
        `${snapshotKey}-state`,
      ),
    );
};

const renderSnapshotToggle = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly entry: ContactHistoryEntry;
    readonly kind: 'before' | 'after';
    readonly openKeys: readonly string[];
    readonly t: Translator;
  },
) => {
  const { entry, kind, openKeys, t } = options;
  const key = `${entry._id}:${kind}`;
  const expanded = openKeys.includes(key);
  const label = kind === 'before' ? t('Before') : t('After');
  const values = kind === 'before' ? entry.before : entry.after;

  return h.div
    .key(key)
    .class(sx(controlStyles.form))
    .children(
      KitButton(h, {
        variant: 'ghost',
        size: 'sm',
        element: h.button.attr('aria-expanded', String(expanded)),
        onPress: HistoryMessage.ToggledSnapshot({ key }),
      }).children(label),
      expanded
        ? renderContactSnapshot(h, { values, snapshotKey: key, t })
        : undefined,
    );
};

const renderHistoryItem = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly entry: ContactHistoryEntry;
    readonly openKeys: readonly string[];
    readonly t: Translator;
  },
) => {
  const { entry, openKeys, t } = options;

  return h.li
    .key(entry._id)
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.div
        .class(sx(companiesStyles.recordRow))
        .children(
          h.strong.children(`${t('Revision')} ${String(entry.after.revision)}`),
          h.span
            .class(sx(companiesStyles.mutedText))
            .children(formatHistoryMeta(entry.timestamp, entry.actorName, t)),
        ),
      h.div
        .class(sx(companiesStyles.formActions))
        .children(
          renderSnapshotToggle(h, { entry, kind: 'before', openKeys, t }),
          renderSnapshotToggle(h, { entry, kind: 'after', openKeys, t }),
        ),
    );
};

const renderHistoryContent = (
  h: Html.H<HistoryMessageValue>,
  model: HistoryModel,
  t: Translator,
) =>
  h.div.class(sx(controlStyles.form)).children(
    renderHistoryStatusBanner(h, {
      loading: model.loading,
      loadFailed: model.loadFailed,
      isEmpty: Array.isReadonlyArrayEmpty(model.entries),
      t,
    }),
    Array.isReadonlyArrayEmpty(model.entries)
      ? undefined
      : h.ul.class(sx(companiesStyles.recordList)).children(
          ...pipe(
            model.entries,
            Array.map((entry) =>
              renderHistoryItem(h, {
                entry,
                openKeys: model.openSnapshotKeys,
                t,
              }),
            ),
          ),
        ),
    renderHistoryLoadMoreButton(h, {
      isDone: model.isDone,
      continueCursor: model.continueCursor,
      loadingMore: model.loadingMore,
      onLoadMore: HistoryMessage.ClickedLoadMore(),
      t,
    }),
  );

export const ContactHistory = Html.component({
  name: 'ContactHistory',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    contactId: Schema.String,
    headingLabel: Schema.optional(Schema.String),
  }),
  model: HistoryModelSchema,
  message: HistoryMessage,
}).make({
  init: () => ({
    expanded: false,
    loading: false,
    loadingMore: false,
    loadFailed: false,
    entries: [],
    isDone: true,
    continueCursor: null,
    requestId: 0,
    openSnapshotKeys: [],
  }),
  subscriptions: ({ props }) => [
    subscribeRecordScope(
      'contact-history-scope',
      props.workspaceId,
      props.contactId,
      ({ workspaceId, recordId }) =>
        HistoryMessage.ScopeChanged({ workspaceId, contactId: recordId }),
    ),
  ],
  update: {
    ScopeChanged: ($) =>
      $.evolve({
        expanded: false,
        loading: false,
        loadingMore: false,
        loadFailed: false,
        entries: [],
        isDone: true,
        continueCursor: null,
        requestId: $.model.requestId + 1,
        openSnapshotKeys: [],
      }),
    ToggledExpanded: ($) => {
      if ($.model.expanded) {
        return $.evolve({ expanded: false });
      }

      const nextRequestId = $.model.requestId + 1;

      return $.evolve({
        expanded: true,
        loading: true,
        loadFailed: false,
        requestId: nextRequestId,
      }).run(
        issueContactHistory({
          workspaceId: $.props.workspaceId,
          contactId: $.props.contactId,
          cursor: null,
          append: false,
          requestId: nextRequestId,
        }),
      );
    },
    ToggledSnapshot: ($, { key }) =>
      $.evolve({
        openSnapshotKeys: toggleSnapshotKey($.model.openSnapshotKeys, key),
      }),
    ClickedLoadMore: ($) => {
      const request = nextLoadMoreRequest($.model);

      if (request === null) {
        return $.model;
      }

      return $.evolve({
        loadingMore: true,
        loadFailed: false,
        requestId: request.requestId,
      }).run(
        issueContactHistory({
          workspaceId: $.props.workspaceId,
          contactId: $.props.contactId,
          cursor: request.cursor,
          append: true,
          requestId: request.requestId,
        }),
      );
    },
    ReceivedHistoryOutcome: ($, { outcome }) =>
      LoadContactHistoryOutcome.match(outcome, {
        LoadedHistory: ({ page, append, requestId }) => {
          if (requestId !== $.model.requestId) {
            return $.model;
          }

          return $.evolve(
            buildHistoryLoadedPatch($.model.entries, page, append),
          );
        },
        LoadHistoryFailed: ({ requestId }) => {
          if (requestId !== $.model.requestId) {
            return $.model;
          }

          return $.evolve({
            loading: false,
            loadingMore: false,
            loadFailed: true,
          });
        },
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const heading = h.props.headingLabel ?? t('Person history');

    return h.section.class(sx(companiesStyles.inlineCard)).children(
      h.div.class(sx(companiesStyles.recordRow)).children(
        h.h3.class(sx(companiesStyles.toolbarHeading)).children(heading),
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          element: h.button.attr('aria-expanded', String(model.expanded)),
          onPress: HistoryMessage.ToggledExpanded(),
        }).children(model.expanded ? t('Hide history') : t('Show history')),
      ),
      model.expanded ? renderHistoryContent(h, model, t) : undefined,
    );
  },
});
