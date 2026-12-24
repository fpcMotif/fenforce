import { describe, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer, Schema } from 'effect';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import { ListSearchForm } from './list-search-form.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  Submitted: { search: Schema.String },
});

const HarnessModelSchema = Schema.Struct({
  search: Schema.String,
  submissions: Schema.Array(Schema.String),
});

const SearchHarness = Html.component({
  name: 'SearchHarness',
  props: Schema.Struct({
    initialSearch: Schema.String,
    maxLength: Schema.Finite,
  }),
  model: HarnessModelSchema,
  message: HarnessMessage,
}).make({
  init: ($) => ({
    search: $.props.initialSearch,
    submissions: [],
  }),
  update: {
    Submitted: ($, { search }) =>
      $.evolve({
        search,
        submissions: [...$.model.submissions, search],
      }),
  },
  view: (h, model) =>
    h.div.children(
      ListSearchForm(h, {
        props: {
          locale: 'en',
          search: model.search,
          label: 'Search companies',
          placeholder: 'Search by name',
          maxLength: h.props.maxLength,
        },
        onEmit: {
          SubmittedSearch: ({ search }) => HarnessMessage.Submitted({ search }),
        },
      }),
      h.p
        .attr('data-testid', 'submissions')
        .children(JSON.stringify(model.submissions)),
    ),
});

const TestLayer = Layer.mergeAll(TestHost.layer(), NoopHtmlHost);

describe('ListSearchForm', () => {
  itEffect(
    'trims and submits once, validates maxLength locally, and clears active searches',
    () =>
      Effect.gen(function* runSearchTests() {
        const play = yield* HtmlPlay.make(SearchHarness, {
          initialSearch: '',
          maxLength: 20,
        });

        const searchInput = HtmlLocator.role('searchbox', {
          name: 'Search companies',
        });

        yield* play
          .expect(HtmlLocator.role('button', { name: 'Clear search' }))
          .toBeAbsent();

        yield* play.type(searchInput, '   acme   ');
        yield* play.click(HtmlLocator.role('button', { name: 'Search' }));

        yield* play.expect(Locator.text('["acme"]')).toExist();
        yield* play
          .expect(HtmlLocator.role('button', { name: 'Clear search' }))
          .toExist();

        yield* play.type(searchInput, 'a'.repeat(25));
        yield* play.submit(HtmlLocator.role('search'));
        yield* play.expect(HtmlLocator.role('alert')).toExist();
        yield* play.expect(searchInput).toHaveAttribute('aria-invalid', 'true');
        yield* play.expect(Locator.text('["acme"]')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
        yield* play.expect(Locator.text('["acme",""]')).toExist();
        yield* play.expect(searchInput).toHaveValue('');
      }).pipe(Effect.scoped, Effect.provide(TestLayer)),
  );
});
