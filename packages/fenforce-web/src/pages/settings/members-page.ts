import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { SupportedLocaleSchema } from '../../domain/locale.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { sx } from '../../kit/sx.ts';
import { tokens } from '../../theme/tokens.stylex.ts';

const styles = stylex.create({
  card: {
    backgroundColor: tokens.surface,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: tokens.borderSubtle,
    borderRadius: tokens.radiusLg,
    padding: tokens.spaceLg,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceSm,
  },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeXl,
    fontWeight: 600,
    color: tokens.text,
    textAlign: 'start',
  },
  body: {
    margin: 0,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
    textAlign: 'start',
  },
});

export const MembersPage = Html.component({
  name: 'MembersPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const t = makeTranslator(h.props.locale);

    return h.section
      .class(sx(styles.card))
      .children(
        h.h1.class(sx(styles.title)).children(t('Members')),
        h.p
          .class(sx(styles.body))
          .children(`${t('Administration')} · ${h.props.workspaceId}`),
      );
  },
});
