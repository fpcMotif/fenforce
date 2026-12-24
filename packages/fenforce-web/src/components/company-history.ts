// traits-ignore-file represent-missing-lookups-explicitly: Nullable history snapshot and cursor fields mirror Convex audit history wire payloads.
import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, pipe, Schema } from 'effect';
import type {
  AccountHistoryEntry,
  AccountSnapshot,
} from '../domain/account.ts';
import { AccountHistoryEntrySchema } from '../domain/account.ts';
import { nextLoadMoreRequest } from '../domain/convex-page.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import {
  LoadAccountHistoryCommand,
  LoadAccountHistoryOutcome,
} from '../pages/objects/account-detail-commands.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import {
  formatAccountIndustry,
  renderAccountDomainLink,
  renderDetailRow,
  subscribeCompanyScope,
} from './account-display.ts';
import {
  buildHistoryLoadedPatch,
  formatHistoryMeta,
  renderHistoryLoadMoreButton,
  renderHistoryStatusBanner,
  renderNotCreatedYet,
  toggleSnapshotKey,
} from './object-history-shared.ts';

const HistoryMessage = UiSchema.TaggedEnum({
  ScopeChanged: { workspaceId: Schema.String, companyId: Schema.String },
  ToggledExpanded: {},
  ToggledSnapshot: { key: Schema.String },
  ClickedLoadMore: {},
  ReceivedHistoryOutcome: { outcome: LoadAccountHistoryOutcome },
});

type HistoryMessageValue = typeof HistoryMessage.Type;

const HistoryModelSchema = Schema.Struct({
  expanded: Schema.Boolean,
  loading: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadFailed: Schema.Boolean,
  entries: Schema.Array(AccountHistoryEntrySchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  requestId: Schema.Finite,
  openSnapshotKeys: Schema.Array(Schema.String),
});

type HistoryModel = typeof HistoryModelSchema.Type;

const issueLoadHistory = (options: {
  readonly workspaceId: string;
  readonly companyId: string;
  readonly cursor: string | null;
  readonly append: boolean;
  readonly requestId: number;
}) =>
  LoadAccountHistoryCommand.make(options).pipe(
    Command.map((outcome) =>
      HistoryMessage.ReceivedHistoryOutcome({ outcome }),
    ),
  );

const renderSnapshotValues = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly values: AccountSnapshot | null;
    readonly ownerName: string | null;
    readonly t: Translator;
  },
) => {
  const { values, ownerName, t } = options;

  if (values === null) {
    return renderNotCreatedYet(h, t);
  }

  return h.dl.class(sx(companiesStyles.detailList)).children(
    renderDetailRow(h, t('Name'), values.name),
    renderDetailRow(
      h,
      t('Industry'),
      formatAccountIndustry(values.industry, t),
    ),
    renderDetailRow(h, t('Account Owner'), ownerName ?? '—'),
    renderDetailRow(
      h,
      t('Domain Name'),
      renderAccountDomainLink(h, values.domainName),
    ),
    ...pipe(
      values.domainName.secondaryLinks,
      Array.map((link, index) =>
        renderDetailRow(
          h,
          t('Additional domain'),
          `${link.label} ${link.url}`,
          false,
          `${String(index)}:${link.url}`,
        ),
      ),
    ),
    renderDetailRow(
      h,
      t('State'),
      values.deletedAt === null ? t('Active') : t('Trashed'),
    ),
  );
};

const renderSnapshotDetails = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly isOpen: boolean;
    readonly snapshot: AccountSnapshot | null;
    readonly ownerName: string | null;
    readonly t: Translator;
  },
) => {
  const { key, label, isOpen, snapshot, ownerName, t } = options;

  return h.details
    .key(key)
    .open(isOpen)
    .children(
      h.summary
        .on('click', HistoryMessage.ToggledSnapshot({ key }), {
          preventDefault: true,
        })
        .children(label),
      isOpen
        ? renderSnapshotValues(h, { values: snapshot, ownerName, t })
        : undefined,
    );
};

const renderHistoryEntry = (
  h: Html.H<HistoryMessageValue>,
  options: {
    readonly entry: AccountHistoryEntry;
    readonly openKeys: readonly string[];
    readonly t: Translator;
  },
) => {
  const { entry, openKeys, t } = options;
  const beforeKey = `${entry._id}:before`;
  const afterKey = `${entry._id}:after`;

  return h.article
    .key(entry._id)
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.h3
        .class(sx(companiesStyles.toolbarHeading))
        .children(`${t('Revision')} ${String(entry.after.revision)}`),
      h.p
        .class(sx(companiesStyles.mutedText))
        .children(formatHistoryMeta(entry.timestamp, entry.actorName, t)),
      renderSnapshotDetails(h, {
        key: beforeKey,
        label: t('Before'),
        isOpen: openKeys.includes(beforeKey),
        snapshot: entry.before,
        ownerName: entry.beforeOwnerName,
        t,
      }),
      renderSnapshotDetails(h, {
        key: afterKey,
        label: t('After'),
        isOpen: openKeys.includes(afterKey),
        snapshot: entry.after,
        ownerName: entry.afterOwnerName,
        t,
      }),
    );
};

const renderHistoryContent = (
  h: Html.H<HistoryMessageValue>,
  model: HistoryModel,
  t: Translator,
) => {
  if (!model.expanded) {
    return null;
  }

  return h.section
    .attr('aria-label', t('Company history'))
    .class(sx(companiesStyles.savedViewsBox))
    .children(
      renderHistoryStatusBanner(h, {
        loading: model.loading,
        loadFailed: model.loadFailed,
        isEmpty: Array.isReadonlyArrayEmpty(model.entries),
        t,
      }),
      ...pipe(
        model.entries,
        Array.map((entry) =>
          renderHistoryEntry(h, {
            entry,
            openKeys: model.openSnapshotKeys,
            t,
          }),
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
};

export const CompanyHistory = Html.component({
  name: 'CompanyHistory',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    companyId: Schema.String,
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
    requestId: 1,
    openSnapshotKeys: [],
  }),
  subscriptions: ({ props }) => [
    subscribeCompanyScope(
      'company-history-scope',
      props.workspaceId,
      props.companyId,
      (scope) => HistoryMessage.ScopeChanged(scope),
    ),
  ],
  update: {
    ScopeChanged: ($, { workspaceId, companyId }) => {
      const requestId = $.model.requestId + 1;

      if (!$.model.expanded) {
        return $.evolve({
          loading: false,
          loadingMore: false,
          loadFailed: false,
          entries: [],
          isDone: true,
          continueCursor: null,
          requestId,
          openSnapshotKeys: [],
        });
      }

      return $.evolve({
        loading: true,
        loadingMore: false,
        loadFailed: false,
        entries: [],
        isDone: true,
        continueCursor: null,
        requestId,
        openSnapshotKeys: [],
      }).run(
        issueLoadHistory({
          workspaceId,
          companyId,
          cursor: null,
          append: false,
          requestId,
        }),
      );
    },
    ToggledExpanded: ($) => {
      const nextExpanded = !$.model.expanded;

      if (!nextExpanded) {
        return $.evolve({ expanded: false });
      }

      const requestId = $.model.requestId + 1;

      return $.evolve({
        expanded: true,
        loading: true,
        loadFailed: false,
        requestId,
      }).run(
        issueLoadHistory({
          workspaceId: $.props.workspaceId,
          companyId: $.props.companyId,
          cursor: null,
          append: false,
          requestId,
        }),
      );
    },
    ToggledSnapshot: ($, { key }) =>
      $.evolve({
        openSnapshotKeys: toggleSnapshotKey($.model.openSnapshotKeys, key),
      }),
    ClickedLoadMore: ($) => {
      const next = nextLoadMoreRequest($.model);

      return next === null
        ? $.model
        : $.evolve({ loadingMore: true, requestId: next.requestId }).run(
            issueLoadHistory({
              workspaceId: $.props.workspaceId,
              companyId: $.props.companyId,
              cursor: next.cursor,
              append: true,
              requestId: next.requestId,
            }),
          );
    },
    ReceivedHistoryOutcome: ($, { outcome }) =>
      outcome.requestId === $.model.requestId
        ? LoadAccountHistoryOutcome.match(outcome, {
            LoadedHistory: ({ page, append }) =>
              $.evolve(buildHistoryLoadedPatch($.model.entries, page, append)),
            LoadHistoryFailed: () =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: Array.isReadonlyArrayEmpty($.model.entries),
              }),
          })
        : $.model,
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return h.section.class(sx(companiesStyles.headingGroup)).children(
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          onPress: HistoryMessage.ToggledExpanded(),
        })
          .attr('aria-expanded', model.expanded ? 'true' : 'false')
          .children(model.expanded ? t('Hide history') : t('Show history')),
      ),
      renderHistoryContent(h, model, t),
    );
  },
});
