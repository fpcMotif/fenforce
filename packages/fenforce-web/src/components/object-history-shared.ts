import type { Html } from '@effect/ui/html';
import { mergeById } from '../domain/convex-page.ts';
import { DEFAULT_FORMAT_PREFERENCES, formatIsoDate } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { controlStyles } from './control-styles.ts';

export const buildHistoryLoadedPatch = <
  TEntry extends { readonly _id: string },
>(
  currentEntries: readonly TEntry[],
  page: {
    readonly items: readonly TEntry[];
    readonly isDone: boolean;
    readonly continueCursor: string;
  },
  append: boolean,
) => ({
  loading: false,
  loadingMore: false,
  loadFailed: false,
  entries: append
    ? mergeById(currentEntries, page.items, (entry) => entry._id)
    : [...page.items],
  isDone: page.isDone,
  continueCursor: page.isDone ? null : page.continueCursor,
});

export const toggleSnapshotKey = (
  keys: readonly string[],
  key: string,
): string[] =>
  keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key];

export const formatHistoryMeta = (
  timestamp: number,
  actorName: string,
  t: Translator,
): string => {
  const dateLabel = formatIsoDate(
    new Date(timestamp),
    DEFAULT_FORMAT_PREFERENCES,
  );

  return `${dateLabel} · ${t('Changed by')}: ${actorName}`;
};

export const renderNotCreatedYet = <TMsg>(h: Html.H<TMsg>, t: Translator) =>
  h.p.class(sx(companiesStyles.mutedText)).children(t('Not created yet'));

export const renderHistoryStatusBanner = <TMsg>(
  h: Html.H<TMsg>,
  options: {
    readonly loading: boolean;
    readonly loadFailed: boolean;
    readonly isEmpty: boolean;
    readonly t: Translator;
  },
) => {
  if (options.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(options.t('Loading history…'));
  }

  if (options.loadFailed) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(options.t('Unable to load history. Try again.'));
  }

  return options.isEmpty
    ? h.p
        .class(sx(companiesStyles.mutedText))
        .children(options.t('No history yet'))
    : undefined;
};

export const renderHistoryLoadMoreButton = <TMsg>(
  h: Html.H<TMsg>,
  options: {
    readonly isDone: boolean;
    readonly continueCursor: string | null;
    readonly loadingMore: boolean;
    readonly onLoadMore: NoInfer<TMsg>;
    readonly t: Translator;
  },
) =>
  options.isDone || options.continueCursor === null
    ? undefined
    : h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          variant: 'secondary',
          size: 'sm',
          disabled: options.loadingMore,
          onPress: options.onLoadMore,
        }).children(
          options.loadingMore
            ? options.t('Loading…')
            : options.t('Load more history'),
        ),
      );
