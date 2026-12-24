import type { Html } from '@effect/ui/html';
import { Checkbox } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import { checkIcon } from './icons.ts';
import { sx } from './sx.ts';

export type KitCheckboxOptions<Msg> = {
  readonly key?: string | undefined;
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean | undefined;
  readonly name?: string | undefined;
  readonly onToggle: (checked: boolean) => NoInfer<Msg>;
};

const styles = stylex.create({
  wrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spaceSm,
    cursor: 'pointer',
  },
  box: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '18px',
    height: '18px',
    padding: 0,
    borderRadius: '4px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    backgroundColor: tokens.surface,
    color: tokens.accentContrast,
    cursor: {
      default: 'pointer',
      ':is([disabled])': 'not-allowed',
    },
    opacity: {
      default: 1,
      ':is([disabled])': 0.58,
    },
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '2px' },
  },
  boxChecked: {
    backgroundColor: tokens.accent,
    borderColor: tokens.accent,
  },
  indicator: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    color: tokens.text,
  },
});

export const KitCheckbox = <Msg>(
  h: Html.H<Msg>,
  options: KitCheckboxOptions<Msg>,
) =>
  Checkbox(h, {
    key: options.key,
    props: {
      checked: options.checked,
      disabled: options.disabled,
      name: options.name,
    },
    onEmit: {
      Toggled: ({ checked }) => options.onToggle(checked),
    },
    view: (checkbox) =>
      h.label.class(sx(styles.wrapper)).children(
        checkbox
          .root(h.button)
          .attr('aria-label', options.label)
          .class(sx(styles.box, checkbox.checked && styles.boxChecked))
          .children(
            checkbox
              .indicator(h.span)
              .class(sx(styles.indicator))
              .children(checkbox.checked ? checkIcon(h) : undefined),
          ),
        h.span.class(sx(styles.labelText)).children(options.label),
      ),
  });
