import type { Html } from '@effect/ui/html';
import { Button } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import type { StyleInput } from './sx.ts';
import { sx } from './sx.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonSize = 'sm' | 'md';

export type KitButtonOptions<Msg, R = never> = {
  readonly element?: Html.Element<
    Msg,
    R,
    Html.EventsOf<'button'>,
    HTMLButtonElement,
    'button'
  >;
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  readonly type?: 'button' | 'submit' | 'reset' | undefined;
  readonly disabled?: boolean | undefined;
  readonly focusableWhenDisabled?: boolean | undefined;
  readonly onPress?: NoInfer<Msg> | undefined;
  readonly style?: StyleInput | undefined;
};

const styles = stylex.create({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spaceSm,
    fontFamily: tokens.fontSans,
    fontWeight: 500,
    lineHeight: 1.2,
    borderRadius: tokens.radiusSm,
    borderWidth: '1px',
    borderStyle: 'solid',
    cursor: {
      default: 'pointer',
      ':is([disabled], [aria-disabled="true"])': 'not-allowed',
    },
    opacity: {
      default: 1,
      ':is([disabled], [aria-disabled="true"])': 0.58,
    },
    transitionProperty: 'background-color, border-color, color, box-shadow',
    transitionDuration: tokens.transitionFast,
    outlineWidth: { default: 0, ':focus-visible': '2px' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: {
      default: 'transparent',
      ':focus-visible': tokens.focusRing,
    },
    outlineOffset: { default: '0px', ':focus-visible': '2px' },
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
  md: {
    minHeight: tokens.controlHeight,
    paddingBlock: tokens.spaceRowY,
    paddingInline: tokens.spaceMd,
    fontSize: tokens.fontSizeSm,
  },
  sm: {
    minHeight: '28px',
    paddingBlock: tokens.spaceXs,
    paddingInline: tokens.spaceSm,
    fontSize: tokens.fontSizeXs,
  },
  primary: {
    backgroundColor: {
      default: tokens.accent,
      ':hover:not([disabled]):not([aria-disabled="true"])': tokens.accentHover,
    },
    borderColor: tokens.accent,
    color: tokens.accentContrast,
  },
  secondary: {
    backgroundColor: {
      default: tokens.surface,
      ':hover:not([disabled]):not([aria-disabled="true"])': tokens.surfaceHover,
    },
    borderColor: tokens.borderStrong,
    color: tokens.text,
  },
  ghost: {
    backgroundColor: {
      default: 'transparent',
      ':hover:not([disabled]):not([aria-disabled="true"])': tokens.surfaceHover,
    },
    borderColor: 'transparent',
    color: tokens.text,
  },
  danger: {
    backgroundColor: {
      default: tokens.dangerBg,
      ':hover:not([disabled]):not([aria-disabled="true"])': tokens.surfaceHover,
    },
    borderColor: tokens.dangerBorder,
    color: tokens.dangerText,
  },
});

const VARIANT_STYLES = {
  primary: styles.primary,
  secondary: styles.secondary,
  ghost: styles.ghost,
  danger: styles.danger,
} as const;

export const KitButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: KitButtonOptions<Msg, R> = {},
) => {
  const variant = options.variant ?? 'secondary';
  const size = options.size ?? 'md';

  const button = Button(h, {
    element: options.element,
    props: {
      disabled: options.disabled,
      focusableWhenDisabled: options.focusableWhenDisabled,
      type: options.type ?? 'button',
    },
    onPress: options.onPress,
  });

  return button.class(
    sx(
      styles.base,
      size === 'sm' ? styles.sm : styles.md,
      VARIANT_STYLES[variant],
      options.style,
    ),
  );
};
