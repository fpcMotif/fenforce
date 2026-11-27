import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Field } from '@effect/ui-kit';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import { sx } from './sx.ts';

type FieldControlPart = {
  readonly control: View.Part<'button' | 'input' | 'select' | 'textarea', []>;
  readonly invalid: boolean;
  readonly disabled: boolean;
};

export type KitFieldOptions<Msg, R = never> = {
  readonly key?: string | undefined;
  readonly id?: string | undefined;
  readonly label: string;
  readonly description?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly control: (field: FieldControlPart) => View.Input<Msg, R>;
};

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceXs,
    width: '100%',
  },
  label: {
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeSm,
    fontWeight: 500,
    color: tokens.text,
    textAlign: 'start',
  },
  description: {
    margin: 0,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeXs,
    color: tokens.textMuted,
    textAlign: 'start',
  },
  error: {
    margin: 0,
    fontFamily: tokens.fontSans,
    fontSize: tokens.fontSizeXs,
    fontWeight: 500,
    color: tokens.dangerText,
    textAlign: 'start',
  },
});

const renderErrorNode = <Msg>(
  errorEl:
    | Html.Element<Msg, never, Html.EventsOf<'p'>, HTMLParagraphElement, 'p'>
    | undefined,
  errorMessage: string | undefined,
) =>
  errorEl !== undefined && errorMessage !== undefined
    ? errorEl.class(sx(styles.error)).children(errorMessage)
    : undefined;

export const KitField = <Msg, R = never>(
  h: Html.H<Msg>,
  options: KitFieldOptions<Msg, R>,
) =>
  Field(h, {
    key: options.key,
    props: {
      id: options.id,
      disabled: options.disabled,
      invalid: options.invalid ?? options.errorMessage !== undefined,
      described: options.description !== undefined,
    },
    view: (field) =>
      field
        .root(h.div)
        .class(sx(styles.root))
        .children(
          field.label(h.label).class(sx(styles.label)).children(options.label),
          options.control(field),
          options.description === undefined
            ? undefined
            : field
                .description(h.p)
                .class(sx(styles.description))
                .children(options.description),
          renderErrorNode(field.error(h.p), options.errorMessage),
        ),
  });
