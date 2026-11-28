import type { Html } from '@effect/ui/html';
import { Input } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import type { StyleInput } from './sx.ts';
import { sx } from './sx.ts';

export type KitInputOptions<Msg, R = never> = {
  readonly element?:
    | Html.VoidElement<
        Msg,
        R,
        Html.EventsOf<'input'>,
        HTMLInputElement,
        'input'
      >
    | undefined;
  readonly props: {
    readonly value: string;
    readonly disabled?: boolean | undefined;
  };
  readonly onUpdate?:
    | ((event: { readonly value: string }) => Msg | undefined)
    | undefined;
  readonly placeholder?: string | undefined;
  readonly type?: string | undefined;
  readonly name?: string | undefined;
  readonly autoComplete?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly style?: StyleInput | undefined;
};

const styles = stylex.create({
  input: {
    width: '100%',
    minHeight: tokens.controlHeight,
    paddingBlock: tokens.spaceRowY,
    paddingInlineStart: tokens.spaceRowX,
    paddingInlineEnd: tokens.spaceRowX,
    backgroundColor: tokens.surface,
    color: tokens.text,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    borderRadius: tokens.radiusSm,
    textAlign: 'start',
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '1px' },
    opacity: { default: 1, ':disabled': 0.58 },
  },
  invalid: {
    borderColor: tokens.dangerBorder,
  },
});

const applyStringAttr = <
  Builder extends { attr: (name: string, val: string) => Builder },
>(
  builder: Builder,
  name: string,
  val: string | undefined,
): Builder => (val === undefined ? builder : builder.attr(name, val));

const applyFlagAttr = <
  Builder extends { attr: (name: string, val: string) => Builder },
>(
  builder: Builder,
  name: string,
  enabled: boolean | undefined,
): Builder => (enabled === true ? builder.attr(name, '') : builder);

export const inputControlStyle = styles.input;
export const inputInvalidStyle = styles.invalid;

export const KitInput = <Msg, R = never>(
  h: Html.H<Msg>,
  options: KitInputOptions<Msg, R>,
) => {
  let control = Input(h, {
    element: options.element,
    props: options.props,
    onUpdate: options.onUpdate,
  });

  control = applyStringAttr(control, 'placeholder', options.placeholder);
  control = applyStringAttr(control, 'type', options.type);
  control = applyStringAttr(control, 'name', options.name);
  control = applyStringAttr(control, 'autocomplete', options.autoComplete);
  control = applyStringAttr(control, 'aria-label', options.ariaLabel);
  control = applyStringAttr(
    control,
    'maxlength',
    options.maxLength === undefined ? undefined : String(options.maxLength),
  );
  control = applyStringAttr(
    control,
    'aria-invalid',
    options.invalid === true ? 'true' : undefined,
  );
  control = applyFlagAttr(control, 'readonly', options.readOnly);
  control = applyFlagAttr(control, 'required', options.required);

  return control.class(
    sx(styles.input, options.invalid === true && styles.invalid, options.style),
  );
};
