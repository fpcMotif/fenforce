// traits-ignore-file represent-missing-lookups-explicitly: Nullable ownerId and industry filters mirror Convex query and URL parameters.
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, Option, pipe, Schema } from 'effect';
import { ListSearchForm } from '../../components/list-search-form.ts';
import type { EligibleOwner } from '../../domain/account.ts';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  EligibleOwnerSchema,
} from '../../domain/account.ts';
import type { AccountIndustryFilter } from '../../domain/account-query.ts';
import {
  AccountIndustryFilterSchema,
  AccountListQuerySchema,
  NO_INDUSTRY_SEARCH_VALUE,
} from '../../domain/account-query.ts';
import { SupportedLocaleSchema } from '../../domain/locale.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { sortAscendingIcon, sortDescendingIcon } from '../../kit/icons.ts';
import type { SelectOptionItem } from '../../kit/select.ts';
import { KitSelect } from '../../kit/select.ts';
import { sx } from '../../kit/sx.ts';
import { companiesStyles } from './companies-styles.ts';

const ControlsEvents = UiSchema.TaggedEnum({
  ChangedQuery: { query: AccountListQuerySchema },
  RequestedLoadMoreOwners: {},
});

const ControlsMessage = UiSchema.TaggedEnum({
  SubmittedSearch: { search: Schema.String },
  ToggledIndustryMenu: { open: Schema.Boolean },
  ChangedIndustry: { value: Schema.String },
  ToggledOwnerMenu: { open: Schema.Boolean },
  ChangedOwner: { value: Schema.String },
  ToggledSort: {},
  ClickedLoadMoreOwners: {},
});

type ControlsMessageValue = typeof ControlsMessage.Type;

const ControlsModelSchema = Schema.Struct({
  industryOpen: Schema.Boolean,
  ownerOpen: Schema.Boolean,
});

type ControlsModel = typeof ControlsModelSchema.Type;

const toIndustryFilter = (raw: string): AccountIndustryFilter =>
  Option.getOrElse(
    Schema.decodeUnknownOption(AccountIndustryFilterSchema)(raw),
    () => 'all',
  );

const buildIndustryItems = (t: Translator): readonly SelectOptionItem[] => [
  { value: 'all', label: t('All industries') },
  { value: 'services', label: t('Services') },
  { value: 'manufacturing', label: t('Manufacturing') },
  { value: NO_INDUSTRY_SEARCH_VALUE, label: t('No industry') },
];

const buildOwnerItems = (
  owners: readonly EligibleOwner[],
  options: {
    readonly selectedOwnerId: string | null;
    readonly t: Translator;
  },
): readonly SelectOptionItem[] => {
  const { selectedOwnerId, t } = options;

  const hasMissingSelected =
    selectedOwnerId !== null &&
    !pipe(
      owners,
      Array.some((owner) => owner.memberId === selectedOwnerId),
    );

  return [
    { value: '', label: t('All owners') },
    ...(hasMissingSelected
      ? [{ value: selectedOwnerId, label: t('Selected owner') }]
      : []),
    ...pipe(
      owners,
      Array.map((owner) => ({
        value: owner.memberId,
        label: owner.displayName,
      })),
    ),
  ];
};

const renderOwnerFilter = (
  h: Html.H<ControlsMessageValue>,
  options: {
    readonly model: ControlsModel;
    readonly canFilterOwner: boolean;
    readonly ownerId: string | null;
    readonly owners: readonly EligibleOwner[];
    readonly ownersLoading: boolean;
    readonly ownersCanLoadMore: boolean;
    readonly ownersLoadingMore: boolean;
    readonly t: Translator;
  },
) => {
  const {
    model,
    canFilterOwner,
    ownerId,
    owners,
    ownersLoading,
    ownersCanLoadMore,
    ownersLoadingMore,
    t,
  } = options;

  if (!canFilterOwner) {
    return null;
  }

  return h.div.class(sx(companiesStyles.filterFieldWrap)).children(
    KitSelect(h, {
      key: 'companies-filter-owner',
      label: t('Filter by account owner'),
      open: model.ownerOpen,
      value: ownerId ?? '',
      disabled: ownersLoading,
      items: buildOwnerItems(owners, { selectedOwnerId: ownerId, t }),
      onOpenChange: (open) => ControlsMessage.ToggledOwnerMenu({ open }),
      onValueChange: (value) => ControlsMessage.ChangedOwner({ value }),
    }),
    ownersCanLoadMore
      ? KitButton(h, {
          variant: 'ghost',
          size: 'sm',
          disabled: ownersLoadingMore,
          onPress: ControlsMessage.ClickedLoadMoreOwners(),
        }).children(t('Load more owners'))
      : undefined,
  );
};

export const CompanyListControls = Html.component({
  name: 'CompanyListControls',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    query: AccountListQuerySchema,
    canFilterOwner: Schema.Boolean,
    owners: Schema.Array(EligibleOwnerSchema),
    ownersLoading: Schema.Boolean,
    ownersCanLoadMore: Schema.Boolean,
    ownersLoadingMore: Schema.Boolean,
  }),
  model: ControlsModelSchema,
  message: ControlsMessage,
  events: ControlsEvents,
}).make({
  init: () => ({
    industryOpen: false,
    ownerOpen: false,
  }),
  update: {
    SubmittedSearch: ($, { search }) =>
      $.emit(
        ControlsEvents.ChangedQuery({
          query: { ...$.props.query, search },
        }),
      ),
    ToggledIndustryMenu: ($, { open }) => $.evolve({ industryOpen: open }),
    ChangedIndustry: ($, { value }) =>
      $.evolve({ industryOpen: false }).emit(
        ControlsEvents.ChangedQuery({
          query: { ...$.props.query, industry: toIndustryFilter(value) },
        }),
      ),
    ToggledOwnerMenu: ($, { open }) => $.evolve({ ownerOpen: open }),
    ChangedOwner: ($, { value }) =>
      $.evolve({ ownerOpen: false }).emit(
        ControlsEvents.ChangedQuery({
          query: {
            ...$.props.query,
            ownerId: $.props.canFilterOwner && value !== '' ? value : null,
          },
        }),
      ),
    ToggledSort: ($) =>
      $.emit(
        ControlsEvents.ChangedQuery({
          query: {
            ...$.props.query,
            sortDirection:
              $.props.query.sortDirection === 'asc' ? 'desc' : 'asc',
          },
        }),
      ),
    ClickedLoadMoreOwners: ($) =>
      $.emit(ControlsEvents.RequestedLoadMoreOwners()),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    const sortIcon =
      h.props.query.sortDirection === 'asc'
        ? sortAscendingIcon(h)
        : sortDescendingIcon(h);

    const sortLabel =
      h.props.query.sortDirection === 'asc'
        ? t('Sort: Name A–Z')
        : t('Sort: Name Z–A');

    return h.div.class(sx(companiesStyles.controlsRow)).children(
      h.div.class(sx(companiesStyles.searchBoxWrap)).children(
        ListSearchForm(h, {
          props: {
            locale: h.props.locale,
            search: h.props.query.search,
            label: t('Search companies'),
            placeholder: t('Search by name'),
            maxLength: ACCOUNT_NAME_MAX_LENGTH,
          },
          onEmit: {
            SubmittedSearch: ({ search }) =>
              ControlsMessage.SubmittedSearch({ search }),
          },
        }),
      ),
      h.div.class(sx(companiesStyles.filterFieldWrap)).children(
        KitSelect(h, {
          key: 'companies-filter-industry',
          label: t('Filter by industry'),
          open: model.industryOpen,
          value: h.props.query.industry,
          items: buildIndustryItems(t),
          onOpenChange: (open) => ControlsMessage.ToggledIndustryMenu({ open }),
          onValueChange: (value) => ControlsMessage.ChangedIndustry({ value }),
        }),
      ),
      renderOwnerFilter(h, {
        model,
        canFilterOwner: h.props.canFilterOwner,
        ownerId: h.props.query.ownerId,
        owners: h.props.owners,
        ownersLoading: h.props.ownersLoading,
        ownersCanLoadMore: h.props.ownersCanLoadMore,
        ownersLoadingMore: h.props.ownersLoadingMore,
        t,
      }),
      KitButton(h, {
        variant: 'secondary',
        onPress: ControlsMessage.ToggledSort(),
      }).children(sortIcon, sortLabel),
    );
  },
});
