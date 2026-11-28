import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import type { Translator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute, pushAppRoute } from '../../routes.ts';
import { companiesStyles } from './companies-styles.ts';

export const pushCompanyDetailRoute = (
  workspaceId: string,
  companyId: string,
) =>
  pushAppRoute(
    AppRoute.CompanyDetail({
      params: { companyId },
      search: { workspace: workspaceId },
    }),
  );

export const pushPersonDetailRoute = (workspaceId: string, personId: string) =>
  pushAppRoute(
    AppRoute.PersonDetail({
      params: { personId },
      search: { workspace: workspaceId },
    }),
  );

export const pushPeopleRoute = (workspaceId: string) =>
  pushAppRoute(AppRoute.People({ search: { workspace: workspaceId } }));

export const pushPeopleTrashRoute = (workspaceId: string) =>
  pushAppRoute(AppRoute.PeopleTrash({ search: { workspace: workspaceId } }));

export const renderObjectHeader = <TMsg, R = never>(
  h: Html.H<TMsg>,
  options: {
    readonly breadcrumb: string;
    readonly title: string;
    readonly subtitle?: string | undefined;
    readonly actions?: View.Input<TMsg, R> | undefined;
  },
) =>
  h.div
    .class(sx(companiesStyles.header))
    .children(
      h.div
        .class(sx(companiesStyles.headingGroup))
        .children(
          h.p
            .class(sx(companiesStyles.breadcrumb))
            .children(options.breadcrumb),
          h.h1.class(sx(companiesStyles.title)).children(options.title),
          options.subtitle === undefined
            ? undefined
            : h.p
                .class(sx(companiesStyles.subtitle))
                .children(options.subtitle),
        ),
      options.actions,
    );

export const renderObjectToolbar = <TMsg>(
  h: Html.H<TMsg>,
  heading: string,
  countText: string,
) =>
  h.div
    .class(sx(companiesStyles.toolbar))
    .children(
      h.h2.class(sx(companiesStyles.toolbarHeading)).children(heading),
      h.span.class(sx(companiesStyles.mutedText)).children(countText),
    );

export const renderObjectLoadingCard = <TMsg>(
  h: Html.H<TMsg>,
  message: string,
) =>
  h.div
    .class(sx(companiesStyles.tableWrap))
    .children(
      h.div
        .class(sx(companiesStyles.emptyState))
        .children(h.p.class(sx(companiesStyles.mutedText)).children(message)),
    );

export const renderObjectEmptyCard = <TMsg>(
  h: Html.H<TMsg>,
  title: string,
  description?: string,
) =>
  h.div
    .class(sx(companiesStyles.tableWrap))
    .children(
      h.div
        .class(sx(companiesStyles.emptyState))
        .children(
          h.p.class(sx(companiesStyles.emptyTitle)).children(title),
          description === undefined
            ? undefined
            : h.p.class(sx(companiesStyles.mutedText)).children(description),
        ),
    );

export const renderObjectLoadMore = <TMsg>(
  h: Html.H<TMsg>,
  options: {
    readonly loadingMore: boolean;
    readonly disabled?: boolean | undefined;
    readonly onPress: NoInfer<TMsg>;
    readonly t: Translator;
  },
) =>
  h.div.class(sx(companiesStyles.loadMoreRow)).children(
    KitButton(h, {
      variant: 'secondary',
      disabled: options.disabled ?? options.loadingMore,
      onPress: options.onPress,
    }).children(
      options.loadingMore ? options.t('Loading…') : options.t('Load more'),
    ),
  );

export const renderObjectTable = <TMsg, R = never>(
  h: Html.H<TMsg>,
  options: {
    readonly headers: readonly string[];
    readonly rows: readonly View.Input<TMsg, R>[];
    readonly loadMore?: View.Input<TMsg, R> | undefined;
  },
) =>
  h.div
    .class(sx(companiesStyles.tableWrap))
    .children(
      h.table
        .class(sx(companiesStyles.table))
        .children(
          h.thead.children(
            h.tr.children(
              ...options.headers.map((header) =>
                h.th.class(sx(companiesStyles.headCell)).children(header),
              ),
            ),
          ),
          h.tbody.children(...options.rows),
        ),
      options.loadMore,
    );
