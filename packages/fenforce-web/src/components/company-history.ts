import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Schema } from 'effect';
import type {
  AccountHistoryEntry,
  AccountSnapshot,
} from '../domain/account.ts';
import { AccountHistoryEntrySchema } from '../domain/account.ts';
import { mergeById, nextLoadMoreRequest } from '../domain/convex-page.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../domain/locale.ts';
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
import { controlStyles } from './control-styles.ts';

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

const issueLoadHistory = (
  workspaceId: string,
  companyId: string,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  LoadAccountHistoryCommand.make({
    workspaceId,
    companyId,
    cursor,
    append,
    requestId,
  }).pipe(
    Command.map((outcome) =>
      HistoryMessage.ReceivedHistoryOutcome({ outcome }),
    ),
  );

const toggleSnapshotKey = (keys: readonly string[], key: string): string[] =>
  keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key];

const renderSnapshotValues = (
  h: Html.H<HistoryMessageValue>,
  values: AccountSnapshot | null,
  ownerName: string | null,
  t: Translator,
) => {
  if (values === null) {
    return h.p
      .class(sx(companiesStyles.mutedText))
      .children(t('Not created yet'));
  }

  return h.dl
    .class(sx(companiesStyles.detailList))
    .children(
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
      ...values.domainName.secondaryLinks.map((link, index) =>
        renderDetailRow(
          h,
          t('Additional domain'),
          `${link.label} ${link.url}`,
          false,
          `${String(index)}:${link.url}`,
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
  key: string,
  label: string,
  isOpen: boolean,
  snapshot: AccountSnapshot | null,
  ownerName: string | null,
  t: Translator,
) =>
  h.details
    .key(key)
    .open(isOpen)
    .children(
      h.summary
        .on('click', HistoryMessage.ToggledSnapshot({ key }), {
          preventDefault: true,
        })
        .children(label),
      isOpen ? renderSnapshotValues(h, snapshot, ownerName, t) : undefined,
    );

const renderHistoryEntry = (
  h: Html.H<HistoryMessageValue>,
  entry: AccountHistoryEntry,
  openKeys: readonly string[],
  t: Translator,
) => {
  const beforeKey = `${entry._id}:before`;
  const afterKey = `${entry._id}:after`;

  const dateLabel = formatIsoDate(
    new Date(entry.timestamp),
    DEFAULT_FORMAT_PREFERENCES,
  );

  return h.article
    .key(entry._id)
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.h3
        .class(sx(companiesStyles.toolbarHeading))
        .children(`${t('Revision')} ${String(entry.after.revision)}`),
      h.p
        .class(sx(companiesStyles.mutedText))
        .children(`${dateLabel} · ${t('Changed by')}: ${entry.actorName}`),
      renderSnapshotDetails(
        h,
        beforeKey,
        t('Before'),
        openKeys.includes(beforeKey),
        entry.before,
        entry.beforeOwnerName,
        t,
      ),
      renderSnapshotDetails(
        h,
        afterKey,
        t('After'),
        openKeys.includes(afterKey),
        entry.after,
        entry.afterOwnerName,
        t,
      ),
    );
};

const renderHistoryStatus = (
  h: Html.H<HistoryMessageValue>,
  model: HistoryModel,
  t: Translator,
) => {
  if (model.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Loading history…'));
  }

  if (model.loadFailed) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load history. Try again.'));
  }

  return model.entries.length === 0
    ? h.p.class(sx(companiesStyles.mutedText)).children(t('No history yet'))
    : undefined;
};

const renderHistoryLoadMore = (
  h: Html.H<HistoryMessageValue>,
  model: HistoryModel,
  t: Translator,
) =>
  model.isDone || model.continueCursor === null
    ? undefined
    : h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          disabled: model.loadingMore,
          onPress: HistoryMessage.ClickedLoadMore(),
        }).children(model.loadingMore ? t('Loading…') : t('Load more history')),
      );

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
      renderHistoryStatus(h, model, t),
      ...model.entries.map((entry) =>
        renderHistoryEntry(h, entry, model.openSnapshotKeys, t),
      ),
      renderHistoryLoadMore(h, model, t),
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
      }).run(issueLoadHistory(workspaceId, companyId, null, false, requestId));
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
        issueLoadHistory(
          $.props.workspaceId,
          $.props.companyId,
          null,
          false,
          requestId,
        ),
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
            issueLoadHistory(
              $.props.workspaceId,
              $.props.companyId,
              next.cursor,
              true,
              next.requestId,
            ),
          );
    },
    ReceivedHistoryOutcome: ($, { outcome }) =>
      outcome.requestId === $.model.requestId
        ? LoadAccountHistoryOutcome.match(outcome, {
            LoadedHistory: ({ page, append }) =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: false,
                entries: append
                  ? mergeById($.model.entries, page.items, (entry) => entry._id)
                  : [...page.items],
                isDone: page.isDone,
                continueCursor: page.isDone ? null : page.continueCursor,
              }),
            LoadHistoryFailed: () =>
              $.evolve({
                loading: false,
                loadingMore: false,
                loadFailed: $.model.entries.length === 0,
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
