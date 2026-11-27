import type { Html } from '@effect/ui/html';
import { Switch } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import { sx } from './sx.ts';

export type KitSwitchOptions<Msg> = {
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly onToggle: (checked: boolean) => NoInfer<Msg>;
};

const styles = stylex.create({
  wrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spaceSm,
  },
  track: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    width: '40px',
    height: '22px',
    padding: '2px',
    borderRadius: tokens.radiusFull,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderStrong,
    backgroundColor: tokens.surfaceSubtle,
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color',
    transitionDuration: tokens.transitionFast,
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '2px' },
  },
  trackChecked: {
    backgroundColor: tokens.accent,
    borderColor: tokens.accent,
  },
  thumb: {
    display: 'block',
    width: '16px',
    height: '16px',
    borderRadius: tokens.radiusFull,
    backgroundColor: tokens.surface,
    marginInlineStart: '0px',
    transitionProperty: 'margin-inline-start',
    transitionDuration: tokens.transitionFast,
  },
  thumbChecked: {
    marginInlineStart: '18px',
    backgroundColor: tokens.accentContrast,
  },
  labelText: {
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    color: tokens.text,
  },
});

export const KitSwitch = <Msg>(
  h: Html.H<Msg>,
  options: KitSwitchOptions<Msg>,
) =>
  h.div.class(sx(styles.wrapper)).children(
    Switch(h, {
      props: {
        checked: options.checked,
        disabled: options.disabled,
        readOnly: options.readOnly,
      },
      onToggle: ({ checked }) => options.onToggle(checked),
      view: (parts) =>
        parts
          .root(h.button)
          .attr('aria-label', options.label)
          .class(sx(styles.track, parts.checked && styles.trackChecked))
          .children(
            parts
              .thumb(h.span)
              .class(sx(styles.thumb, parts.checked && styles.thumbChecked)),
          ),
    }),
    h.span.class(sx(styles.labelText)).children(options.label),
  );
