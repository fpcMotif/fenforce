// traits-ignore-file represent-missing-lookups-explicitly: Nullable picker selection, cursor, and errors mirror Convex query wire payloads.
// traits-ignore-file model-exclusive-phases-as-variants: Flat picker model preserves loaded accounts, search text, and cursor across refresh and load-more states.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { isNonEmptyString } from '@sniptt/guards';
import { Array, Option, pipe, Schema, Stream } from 'effect';
import type { AccountRecord, SelectedAccount } from '../domain/account.ts';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_PAGE_SIZE,
  AccountRecordSchema,
  SelectedAccountSchema,
  validateSelectedAccount,
} from '../domain/account.ts';
import {
  DEFAULT_ACCOUNT_LIST_QUERY,
  validateAccountSearch,
} from '../domain/account-query.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { KitInput } from '../kit/input.ts';
import type { SelectOptionItem } from '../kit/select.ts';
import { KitSelect } from '../kit/select.ts';
import { sx } from '../kit/sx.ts';
import {
  ListAccountsCommand,
  ListAccountsOutcome,
} from '../pages/objects/account-list-commands.ts';
import { controlStyles } from './control-styles.ts';

const EMPTY_VALUE = '';

const PickerEvents = UiSchema.TaggedEnum({
  ChangedAccount: { account: Schema.NullOr(SelectedAccountSchema) },
});

const PickerMessage = UiSchema.TaggedEnum({
  WorkspaceChanged: { workspaceId: Schema.String },
  UpdatedSearch: { value: Schema.String },
  ToggledSelect: { open: Schema.Boolean },
  PickedOption: { value: Schema.String },
  RequestedLoadMore: {},
  ReceivedAccounts: { outcome: ListAccountsOutcome },
});

const PickerModelSchema = Schema.Struct({
  draft: Schema.String,
  appliedSearch: Schema.String,
  searchInvalid: Schema.Boolean,
  selectOpen: Schema.Boolean,
  accounts: Schema.Array(AccountRecordSchema),
  isDone: Schema.Boolean,
  continueCursor: Schema.NullOr(Schema.String),
  loading: Schema.Boolean,
  loadingMore: Schema.Boolean,
  loadFailed: Schema.Boolean,
  requestId: Schema.Finite,
});

type PickerModel = typeof PickerModelSchema.Type;

const issuePickerQuery = (
  workspaceId: string,
  search: string,
  cursor: string | null,
  append: boolean,
  requestId: number,
) =>
  ListAccountsCommand.make({
    workspaceId,
    query: { ...DEFAULT_ACCOUNT_LIST_QUERY, search },
    cursor,
    append,
    numItems: ACCOUNT_PAGE_SIZE,
    requestId,
  }).pipe(
    Command.map((outcome) => PickerMessage.ReceivedAccounts({ outcome })),
  );

const buildPickerItems = (
  accounts: readonly AccountRecord[],
  selected: SelectedAccount | null,
  emptyLabel: string,
  t: Translator,
): readonly SelectOptionItem[] => {
  const hasMissingSelected =
    selected !== null &&
    !pipe(
      accounts,
      Array.some((account) => account._id === selected.accountId),
    );

  const selectedItems: readonly SelectOptionItem[] = hasMissingSelected
    ? [
        {
          value: selected.accountId,
          label: selected.accountName ?? t('Selected company'),
        },
      ]
    : [];

  return [
    { value: EMPTY_VALUE, label: emptyLabel },
    ...selectedItems,
    ...pipe(
      accounts,
      Array.map((account) => ({
        value: account._id,
        label: account.name,
      })),
    ),
  ];
};

const hasPickerSelectionError = (
  invalid: boolean,
  errorMessage: string | null,
  value: SelectedAccount | null,
  required: boolean,
): boolean =>
  invalid &&
  (errorMessage !== null || !validateSelectedAccount(value, required));

const renderPickerLoadMore = (
  h: Html.H<typeof PickerMessage.Type>,
  model: PickerModel,
  disabled: boolean,
  t: Translator,
) =>
  !model.isDone && model.continueCursor !== null
    ? KitButton(h, {
        variant: 'ghost',
        size: 'sm',
        disabled: model.loadingMore || disabled,
        onPress: PickerMessage.RequestedLoadMore(),
      }).children(t('Load more companies'))
    : undefined;

const renderPickerStatus = (
  h: Html.H<typeof PickerMessage.Type>,
  model: PickerModel,
  t: Translator,
) => {
  if (model.loading) {
    return h.p
      .attr('role', 'status')
      .class(sx(controlStyles.mutedText))
      .children(t('Loading companies…'));
  }

  if (model.loadFailed) {
    return h.p
      .attr('role', 'alert')
      .class(sx(controlStyles.alert))
      .children(t('Unable to load companies. Try again.'));
  }

  return model.isDone && Array.isReadonlyArrayEmpty(model.accounts)
    ? h.p
        .attr('role', 'status')
        .class(sx(controlStyles.mutedText))
        .children(t('No companies match'))
    : undefined;
};

export const AccountPicker = Html.component({
  name: 'AccountPicker',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    label: Schema.String,
    emptyLabel: Schema.String,
    value: Schema.NullOr(SelectedAccountSchema),
    required: Schema.Boolean,
    disabled: Schema.Boolean,
    invalid: Schema.Boolean,
    errorMessage: Schema.NullOr(Schema.String),
  }),
  model: PickerModelSchema,
  message: PickerMessage,
  events: PickerEvents,
}).make({
  init: () => ({
    draft: '',
    appliedSearch: '',
    searchInvalid: false,
    selectOpen: false,
    accounts: [],
    isDone: true,
    continueCursor: null,
    loading: true,
    loadingMore: false,
    loadFailed: false,
    requestId: 0,
  }),
  subscriptions: ({ props }) => [
    Subscription.make('picker-workspace', props.workspaceId, (workspaceId) =>
      Stream.succeed(PickerMessage.WorkspaceChanged({ workspaceId })),
    ),
  ],
  update: {
    WorkspaceChanged: ($, { workspaceId }) => {
      const nextRequestId = $.model.requestId + 1;

      return $.evolve({
        draft: '',
        appliedSearch: '',
        searchInvalid: false,
        accounts: [],
        isDone: true,
        continueCursor: null,
        loading: true,
        loadingMore: false,
        loadFailed: false,
        requestId: nextRequestId,
      }).run(issuePickerQuery(workspaceId, '', null, false, nextRequestId));
    },
    UpdatedSearch: ($, { value }) => {
      const valid = validateAccountSearch(value, ACCOUNT_NAME_MAX_LENGTH);

      if (Option.isNone(valid)) {
        return $.evolve({ draft: value, searchInvalid: true });
      }

      const nextRequestId = $.model.requestId + 1;

      return $.evolve({
        draft: value,
        appliedSearch: valid.value,
        searchInvalid: false,
        accounts: [],
        isDone: true,
        continueCursor: null,
        loading: true,
        loadingMore: false,
        loadFailed: false,
        requestId: nextRequestId,
      }).run(
        issuePickerQuery(
          $.props.workspaceId,
          valid.value,
          null,
          false,
          nextRequestId,
        ),
      );
    },
    ToggledSelect: ($, { open }) => $.evolve({ selectOpen: open }),
    PickedOption: ($, { value }) => {
      if (!isNonEmptyString(value)) {
        return $.evolve({ selectOpen: false }).emit(
          PickerEvents.ChangedAccount({ account: null }),
        );
      }

      const matched = Array.findFirst(
        $.model.accounts,
        (account) => account._id === value,
      );

      const selected: SelectedAccount = Option.match(matched, {
        onNone: () => ({
          accountId: value,
          accountName: $.props.value?.accountName ?? null,
        }),
        onSome: (account) => ({
          accountId: account._id,
          accountName: account.name,
        }),
      });

      return $.evolve({ selectOpen: false }).emit(
        PickerEvents.ChangedAccount({ account: selected }),
      );
    },
    RequestedLoadMore: ($) => {
      if (
        $.model.loading ||
        $.model.isDone ||
        $.model.loadingMore ||
        $.model.continueCursor === null
      ) {
        return $.model;
      }

      const nextRequestId = $.model.requestId + 1;

      return $.evolve({ loadingMore: true, requestId: nextRequestId }).run(
        issuePickerQuery(
          $.props.workspaceId,
          $.model.appliedSearch,
          $.model.continueCursor,
          true,
          nextRequestId,
        ),
      );
    },
    ReceivedAccounts: ($, { outcome }) =>
      ListAccountsOutcome.match(outcome, {
        ListedAccounts: ({ page, append, requestId }) => {
          if (requestId !== $.model.requestId) {
            return $.model;
          }

          return $.evolve({
            accounts: append
              ? [...$.model.accounts, ...page.items]
              : [...page.items],
            isDone: page.isDone,
            continueCursor: page.isDone ? null : page.continueCursor,
            loading: false,
            loadingMore: false,
            loadFailed: false,
          });
        },
        OwnerFilterUnavailable: ({ requestId }) =>
          requestId === $.model.requestId
            ? $.evolve({ loading: false, loadingMore: false, loadFailed: true })
            : $.model,
        ListAccountsFailed: ({ requestId }) =>
          requestId === $.model.requestId
            ? $.evolve({ loading: false, loadingMore: false, loadFailed: true })
            : $.model,
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    const hasSelectionError = hasPickerSelectionError(
      h.props.invalid,
      h.props.errorMessage,
      h.props.value,
      h.props.required,
    );

    return h.fieldset
      .disabled(h.props.disabled)
      .class(sx(controlStyles.fieldset))
      .children(
        h.legend.class(sx(controlStyles.legend)).children(h.props.label),
        KitInput(h, {
          props: { value: model.draft, disabled: h.props.disabled },
          type: 'search',
          ariaLabel: t('Search companies'),
          placeholder: t('Search companies'),
          maxLength: ACCOUNT_NAME_MAX_LENGTH,
          invalid: model.searchInvalid,
          onUpdate: ({ value }) => PickerMessage.UpdatedSearch({ value }),
        }),
        model.searchInvalid
          ? h.p
              .attr('role', 'alert')
              .class(sx(controlStyles.alert))
              .children(t('Enter a search of up to 200 characters.'))
          : undefined,
        KitSelect(h, {
          key: 'account-picker-select',
          label: h.props.label,
          open: model.selectOpen,
          value: h.props.value?.accountId ?? EMPTY_VALUE,
          disabled: h.props.disabled,
          items: buildPickerItems(
            model.accounts,
            h.props.value,
            h.props.emptyLabel,
            t,
          ),
          onOpenChange: (open) => PickerMessage.ToggledSelect({ open }),
          onValueChange: (value) => PickerMessage.PickedOption({ value }),
        }),
        renderPickerStatus(h, model, t),
        hasSelectionError
          ? h.p
              .attr('role', 'alert')
              .class(sx(controlStyles.alert))
              .children(h.props.errorMessage ?? t('Select a company.'))
          : undefined,
        renderPickerLoadMore(h, model, h.props.disabled, t),
      );
  },
});
