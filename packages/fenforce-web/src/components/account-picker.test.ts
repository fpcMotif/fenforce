// traits-ignore-file represent-missing-lookups-explicitly: Test fixtures mirror nullable Convex picker values and cursors.
import { describe, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer, Schema } from 'effect';
import { SelectedAccountSchema } from '../domain/account.ts';
import { NoopHtmlHost } from '../kit/noop-html-host.ts';
import { AccountCommandsLayer } from '../pages/objects/account-create-command.ts';
import { AccountService } from '../services/account-service.ts';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import {
  ConvexClientService,
  ConvexRpcError,
} from '../services/convex-client-service.ts';
import { AccountPicker } from './account-picker.ts';

const HarnessMessage = UiSchema.TaggedEnum({
  Picked: { account: Schema.NullOr(SelectedAccountSchema) },
});

const PickerHarness = Html.component({
  name: 'PickerHarness',
  props: Schema.Struct({
    initialValue: Schema.NullOr(SelectedAccountSchema),
    required: Schema.Boolean,
    invalid: Schema.Boolean,
    errorMessage: Schema.NullOr(Schema.String),
  }),
  model: Schema.Struct({
    selected: Schema.NullOr(SelectedAccountSchema),
  }),
  message: HarnessMessage,
}).make({
  init: ($) => ({ selected: $.props.initialValue }),
  update: {
    Picked: ($, { account }) => $.evolve({ selected: account }),
  },
  view: (h, model) =>
    h.div.children(
      AccountPicker(h, {
        props: {
          locale: 'en',
          workspaceId: 'ws-1',
          label: 'Company',
          emptyLabel: 'No company',
          value: model.selected,
          required: h.props.required,
          disabled: false,
          invalid: h.props.invalid,
          errorMessage: h.props.errorMessage,
        },
        onEmit: {
          ChangedAccount: ({ account }) => HarnessMessage.Picked({ account }),
        },
      }),
      h.p
        .attr('data-testid', 'selected-account')
        .children(
          model.selected === null
            ? 'selected:none'
            : `selected:${model.selected.accountId}:${model.selected.accountName ?? ''}`,
        ),
    ),
});

const makeAccountRow = (id: string, name: string) => ({
  _id: id,
  workspaceId: 'ws-1',
  revision: 1,
  name,
  industry: 'services',
  domainName: {
    primaryLinkUrl: '',
    primaryLinkLabel: '',
    secondaryLinks: [],
  },
  accountOwnerId: 'owner-1',
  accountOwnerName: 'Olivia',
  createdBy: 'owner-1',
  createdByName: 'Olivia',
  createdAt: 100,
  updatedAt: 100,
  deletedAt: null,
  permissions: { canUpdate: true, canReassign: true, canTrash: true },
});

const makePickerEnv = (options: { readonly fail?: boolean } = {}) => {
  const queries: ConvexArgs[] = [];

  const convex = ConvexClientService.makeMemory({
    query: (_name, args) => {
      queries.push(args);

      if (options.fail === true) {
        return Effect.fail(new ConvexRpcError({ message: 'Network offline' }));
      }

      const serialized = JSON.stringify(args);

      if (serialized.includes('"search":"missing"')) {
        return Effect.succeed({
          page: [],
          isDone: true,
          continueCursor: 'done',
        });
      }

      if (serialized.includes('"cursor":"page-2"')) {
        return Effect.succeed({
          page: [makeAccountRow('acc-2', 'Beacon Labs')],
          isDone: true,
          continueCursor: 'done',
        });
      }

      return Effect.succeed({
        page: [makeAccountRow('acc-1', 'Acme Industrial')],
        isDone: false,
        continueCursor: 'page-2',
      });
    },
  });

  const serviceLayer = AccountService.layerLive.pipe(
    Layer.provideMerge(convex.layer),
  );

  const layer = AccountCommandsLayer.pipe(
    Layer.provideMerge(serviceLayer),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(NoopHtmlHost),
  );

  return { queries, layer };
};

describe('AccountPicker', () => {
  itEffect(
    'loads paginated accounts, supports searching and load more, and emits ChangedAccount',
    () => {
      const env = makePickerEnv();

      return Effect.gen(function* runPickerFlow() {
        const play = yield* HtmlPlay.make(PickerHarness, {
          initialValue: null,
          required: true,
          invalid: false,
          errorMessage: null,
        });

        yield* play.click(HtmlLocator.role('combobox', { name: 'Company' }));
        yield* play
          .expect(HtmlLocator.role('option', { name: 'Acme Industrial' }))
          .toExist();
        yield* play.click(
          HtmlLocator.role('option', { name: 'Acme Industrial' }),
        );

        yield* play
          .expect(Locator.text('selected:acc-1:Acme Industrial'))
          .toExist();

        yield* play.click(
          HtmlLocator.role('button', { name: 'Load more companies' }),
        );
        yield* play.click(HtmlLocator.role('combobox', { name: 'Company' }));
        yield* play
          .expect(HtmlLocator.role('option', { name: 'Beacon Labs' }))
          .toExist();
        yield* play.click(HtmlLocator.role('option', { name: 'No company' }));
        yield* play.expect(Locator.text('selected:none')).toExist();

        yield* play.type(
          HtmlLocator.role('searchbox', { name: 'Search companies' }),
          'missing',
        );
        yield* play.expect(Locator.text('No companies match')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'preserves preselected out-of-page labels and displays validation or load errors',
    () => {
      const env = makePickerEnv({ fail: true });

      return Effect.gen(function* runErrorPicker() {
        const play = yield* HtmlPlay.make(PickerHarness, {
          initialValue: { accountId: 'acc-99', accountName: 'Legacy Co' },
          required: true,
          invalid: true,
          errorMessage: 'Select a company.',
        });

        yield* play.expect(Locator.text('Legacy Co')).toExist();
        yield* play
          .expect(Locator.text('Unable to load companies. Try again.'))
          .toExist();
        yield* play.expect(Locator.text('Select a company.')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
