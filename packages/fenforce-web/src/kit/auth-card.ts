import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { tokens } from '../theme/tokens.stylex.ts';
import type { StyleInput } from './sx.ts';
import { sx } from './sx.ts';

export const cardLayoutStyles = stylex.create({
  shell: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: tokens.spaceLg,
    backgroundColor: tokens.bg,
    color: tokens.text,
    fontFamily: tokens.fontSans,
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: tokens.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderSubtle,
    borderRadius: tokens.radiusLg,
    padding: tokens.spaceLg,
    boxShadow: tokens.shadowDialog,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceMd,
  },
  cardDanger: {
    borderColor: tokens.dangerBorder,
  },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeXl,
    fontWeight: 600,
    color: tokens.text,
    textAlign: 'start',
  },
  subtitle: {
    margin: 0,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
    lineHeight: 1.5,
    textAlign: 'start',
  },
  alert: {
    margin: 0,
    paddingBlock: tokens.spaceRowY,
    paddingInline: tokens.spaceRowX,
    backgroundColor: tokens.dangerBg,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.dangerBorder,
    borderRadius: tokens.radiusSm,
    color: tokens.dangerText,
    fontSize: tokens.fontSizeSm,
    textAlign: 'start',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceMd,
  },
});

export const renderCardAlert = <Msg>(h: Html.H<Msg>, message: string | null) =>
  message === null
    ? undefined
    : h.div
        .attr('role', 'alert')
        .class(sx(cardLayoutStyles.alert))
        .children(message);

export const renderCardPage = <Msg>(
  h: Html.H<Msg>,
  children: readonly (View.Input<Msg> | undefined)[],
  extraCardStyle?: StyleInput,
) =>
  h.main
    .class(sx(cardLayoutStyles.shell))
    .children(
      h.section
        .class(sx(cardLayoutStyles.card, extraCardStyle))
        .children(...children),
    );
