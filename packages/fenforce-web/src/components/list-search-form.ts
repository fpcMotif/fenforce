import { Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Option, Schema, Stream } from 'effect';
import { validateAccountSearch } from '../domain/account-query.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { searchIcon } from '../kit/icons.ts';
import { KitInput } from '../kit/input.ts';
import { sx } from '../kit/sx.ts';
import { controlStyles } from './control-styles.ts';

const ListSearchEvents = UiSchema.TaggedEnum({
  SubmittedSearch: { search: Schema.String },
});

const ListSearchMessage = UiSchema.TaggedEnum({
  SyncedSearch: { search: Schema.String },
  UpdatedDraft: { value: Schema.String },
  Submitted: {},
  Cleared: {},
});

const ListSearchModelSchema = Schema.Struct({
  draft: Schema.String,
  invalid: Schema.Boolean,
});

export const ListSearchForm = Html.component({
  name: 'ListSearchForm',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    search: Schema.String,
    label: Schema.String,
    placeholder: Schema.String,
    maxLength: Schema.Finite,
    errorMessage: Schema.optional(Schema.String),
  }),
  model: ListSearchModelSchema,
  message: ListSearchMessage,
  events: ListSearchEvents,
}).make({
  init: ($) => ({
    draft: $.props.search,
    invalid: false,
  }),
  subscriptions: ({ props }) => [
    Subscription.make('sync-search', props.search, (search) =>
      Stream.succeed(ListSearchMessage.SyncedSearch({ search })),
    ),
  ],
  update: {
    SyncedSearch: ($, { search }) =>
      $.evolve({ draft: search, invalid: false }),
    UpdatedDraft: ($, { value }) => $.evolve({ draft: value, invalid: false }),
    Submitted: ($) => {
      const valid = validateAccountSearch($.model.draft, $.props.maxLength);

      if (Option.isNone(valid)) {
        return $.evolve({ invalid: true });
      }

      return $.evolve({ draft: valid.value, invalid: false }).emit(
        ListSearchEvents.SubmittedSearch({ search: valid.value }),
      );
    },
    Cleared: ($) =>
      $.evolve({ draft: '', invalid: false }).emit(
        ListSearchEvents.SubmittedSearch({ search: '' }),
      ),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return h.div.children(
      h.form
        .attr('role', 'search')
        .class(sx(controlStyles.searchForm))
        .on('submit', ListSearchMessage.Submitted())
        .children(
          h.div.class(sx(controlStyles.searchInputWrap)).children(
            h.span
              .class(sx(controlStyles.searchIconSlot))
              .children(searchIcon(h)),
            KitInput(h, {
              props: { value: model.draft },
              type: 'search',
              ariaLabel: h.props.label,
              placeholder: h.props.placeholder,
              maxLength: h.props.maxLength,
              invalid: model.invalid,
              style: controlStyles.searchInput,
              onUpdate: ({ value }) =>
                ListSearchMessage.UpdatedDraft({ value }),
            }),
          ),
          KitButton(h, {
            variant: 'secondary',
            type: 'submit',
          }).children(t('Search')),
          h.props.search === ''
            ? undefined
            : KitButton(h, {
                variant: 'ghost',
                onPress: ListSearchMessage.Cleared(),
              }).children(t('Clear search')),
        ),
      model.invalid
        ? h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(
              h.props.errorMessage ??
                t('Enter a search of up to 200 characters.'),
            )
        : undefined,
    );
  },
});
