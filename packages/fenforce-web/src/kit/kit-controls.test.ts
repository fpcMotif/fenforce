// traits-ignore-file name-ui-messages-as-facts: Generic UI kit control test fixtures use sample button and dialog labels.
import { describe, itEffect } from '#testing/effect-test';
import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { DirectionProvider } from '@effect/ui-kit';
import { Effect, Layer, Schema } from 'effect';
import { KitButton } from '#kit/button';
import { KitCheckbox } from '#kit/checkbox';
import { KitDialog } from '#kit/dialog';
import { KitField } from '#kit/field';
import { KitInput } from '#kit/input';
import { NoopHtmlHost } from '#kit/noop-html-host';
import { KitSelect } from '#kit/select';
import { KitSwitch } from '#kit/switch';

const KitTestMessage = UiSchema.TaggedEnum({
  SetRole: { role: Schema.String },
  SetSelectOpen: { open: Schema.Boolean },
  SetDialogOpen: { open: Schema.Boolean },
  SetDarkMode: { enabled: Schema.Boolean },
  SetShared: { checked: Schema.Boolean },
  SetQuery: { query: Schema.String },
  Submitted: {},
});

const KitTestModelSchema = Schema.Struct({
  direction: Schema.Literals(['ltr', 'rtl']),
  role: Schema.String,
  selectOpen: Schema.Boolean,
  dialogOpen: Schema.Boolean,
  darkMode: Schema.Boolean,
  shared: Schema.Boolean,
  query: Schema.String,
  submitCount: Schema.Finite,
});

const KitHarness = Html.component({
  name: 'KitHarness',
  props: Schema.Struct({
    direction: Schema.Literals(['ltr', 'rtl']),
  }),
  model: KitTestModelSchema,
  message: KitTestMessage,
}).make({
  init: ($) => ({
    direction: $.props.direction,
    role: 'manager',
    selectOpen: false,
    dialogOpen: false,
    darkMode: false,
    shared: false,
    query: '',
    submitCount: 0,
  }),
  update: ($, message) =>
    KitTestMessage.match(message, {
      SetRole: ({ role }) => $.evolve({ role }),
      SetSelectOpen: ({ open }) => $.evolve({ selectOpen: open }),
      SetDialogOpen: ({ open }) => $.evolve({ dialogOpen: open }),
      SetDarkMode: ({ enabled }) => $.evolve({ darkMode: enabled }),
      SetShared: ({ checked }) => $.evolve({ shared: checked }),
      SetQuery: ({ query }) => $.evolve({ query }),
      Submitted: () => $.evolve({ submitCount: $.model.submitCount + 1 }),
    }),
  view: (h, model) =>
    DirectionProvider(h, {
      key: 'kit-dir',
      props: { direction: model.direction },
      view: (dirProvider) =>
        h.div.attr('dir', dirProvider.direction).children(
          KitField(h, {
            id: 'search-field',
            label: 'Search companies',
            invalid: model.query === 'bad',
            errorMessage: model.query === 'bad' ? 'Invalid filter' : undefined,
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.query },
                placeholder: 'Type query',
                invalid: model.query === 'bad',
                onUpdate: ({ value }) =>
                  KitTestMessage.SetQuery({ query: value }),
              }),
          }),
          KitSelect(h, {
            key: 'role-select',
            label: 'Role',
            open: model.selectOpen,
            value: model.role,
            items: [
              { value: 'manager', label: 'Sales manager' },
              { value: 'seller', label: 'Seller' },
              { value: 'admin', label: 'Administrator' },
            ],
            onOpenChange: (open) => KitTestMessage.SetSelectOpen({ open }),
            onValueChange: (role) => KitTestMessage.SetRole({ role }),
          }),
          KitSwitch(h, {
            label: 'Dark mode',
            checked: model.darkMode,
            onToggle: (enabled) => KitTestMessage.SetDarkMode({ enabled }),
          }),
          KitCheckbox(h, {
            label: 'Share with workspace',
            checked: model.shared,
            onToggle: (checked) => KitTestMessage.SetShared({ checked }),
          }),
          KitDialog(h, {
            key: 'proof-dialog',
            open: model.dialogOpen,
            triggerLabel: 'Inspect tokens',
            title: 'StyleX proof tokens',
            description: 'Representative theme tokens.',
            closeLabel: 'Close',
            onOpenChange: (open) => KitTestMessage.SetDialogOpen({ open }),
            body: () => h.p('Light & dark token values'),
          }),
          KitButton(h, {
            variant: 'primary',
            onPress: KitTestMessage.Submitted(),
          }).children('Save action'),
          h.p
            .attr('data-testid', 'state-summary')
            .children(
              `${dirProvider.direction}:${model.role}:${String(model.darkMode)}:${String(model.submitCount)}`,
            ),
        ),
    }),
});

const TestEnvLayer = Layer.mergeAll(TestHost.layer(), NoopHtmlHost);

describe('Kit controls with StyleX and @effect/ui-kit', () => {
  itEffect('supports Select keyboard navigation and Escape dismissal', () =>
    Effect.gen(function* runSelectTest() {
      const play = yield* HtmlPlay.make(KitHarness, { direction: 'ltr' });
      const trigger = HtmlLocator.role('combobox');

      yield* play.expect(trigger).toHaveAttribute('aria-expanded', 'false');
      yield* play.click(trigger);
      yield* play.expect(trigger).toHaveAttribute('aria-expanded', 'true');
      yield* play.keydown(HtmlLocator.role('listbox'), 'ArrowDown');
      yield* play.keydown(HtmlLocator.role('listbox'), 'Enter');
      yield* play.expect(Locator.text('ltr:seller:false:0')).toExist();

      yield* play.click(trigger);
      yield* play.keydown(HtmlLocator.role('listbox'), 'Escape');
      yield* play.expect(trigger).toHaveAttribute('aria-expanded', 'false');
    }).pipe(Effect.scoped, Effect.provide(TestEnvLayer)),
  );

  itEffect(
    'toggles Switch aria-checked and opens/closes Dialog with Escape',
    () =>
      Effect.gen(function* runSwitchDialogTest() {
        const play = yield* HtmlPlay.make(KitHarness, { direction: 'ltr' });
        const toggle = HtmlLocator.role('switch', { name: 'Dark mode' });

        yield* play.expect(toggle).toHaveAttribute('aria-checked', 'false');
        yield* play.click(toggle);
        yield* play.expect(toggle).toHaveAttribute('aria-checked', 'true');

        yield* play.click(
          HtmlLocator.role('button', { name: 'Inspect tokens' }),
        );
        yield* play.expect(HtmlLocator.role('dialog')).toExist();
        yield* play.keydown(HtmlLocator.role('dialog'), 'Escape');
        yield* play.expect(HtmlLocator.role('dialog')).toBeAbsent();
      }).pipe(Effect.scoped, Effect.provide(TestEnvLayer)),
  );

  itEffect(
    'validates Field + Input error state and honors DirectionProvider RTL',
    () =>
      Effect.gen(function* runFieldRtlTest() {
        const play = yield* HtmlPlay.make(KitHarness, { direction: 'rtl' });
        const input = HtmlLocator.label('Search companies');

        yield* play.expect(Locator.attr('dir', 'rtl')).toExist();
        yield* play.type(input, 'bad');
        yield* play.expect(input).toHaveAttribute('aria-invalid', 'true');
        yield* play
          .expect(HtmlLocator.role('alert'))
          .toHaveText('Invalid filter');
      }).pipe(Effect.scoped, Effect.provide(TestEnvLayer)),
  );

  itEffect('toggles Checkbox aria-checked between false and true', () =>
    Effect.gen(function* runCheckboxTest() {
      const play = yield* HtmlPlay.make(KitHarness, { direction: 'ltr' });

      const checkbox = HtmlLocator.role('checkbox', {
        name: 'Share with workspace',
      });

      yield* play.expect(checkbox).toHaveAttribute('aria-checked', 'false');
      yield* play.click(checkbox);
      yield* play.expect(checkbox).toHaveAttribute('aria-checked', 'true');
    }).pipe(Effect.scoped, Effect.provide(TestEnvLayer)),
  );
});
