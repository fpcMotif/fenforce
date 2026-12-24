import { Command, Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import { AppRoute } from '../routes.ts';
import { tokens } from '../theme/tokens.stylex.ts';

const DeferredMessage = UiSchema.TaggedEnum({
  BackToCompanies: {},
});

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
    alignItems: 'flex-start',
    gap: tokens.spaceMd,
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
    textAlign: 'start',
  },
});

export const DeferredRoutePage = Html.component({
  name: 'DeferredRoutePage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    routeTag: Schema.String,
    workspaceId: Schema.NullOr(Schema.String),
  }),
  model: Schema.Struct({}),
  message: DeferredMessage,
}).make({
  init: () => ({}),
  update: {
    BackToCompanies: ($) =>
      $.run(
        Router.push(
          AppRoute,
          AppRoute.Companies({
            search:
              $.props.workspaceId === null
                ? {}
                : { workspace: $.props.workspaceId },
          }),
        ).pipe(Command.asNoop),
      ),
  },
  view: (h) => {
    const t = makeTranslator(h.props.locale);
    const isNotFound = h.props.routeTag === 'NotFound';

    return h.section.class(sx(styles.card)).children(
      h.h1
        .class(sx(styles.title))
        .children(isNotFound ? t('Page not found') : t('Deferred route')),
      h.p
        .class(sx(styles.subtitle))
        .children(
          isNotFound
            ? t('Check your connection and try again.')
            : t('This route is registered for M1 migration.'),
        ),
      KitButton(h, {
        variant: 'secondary',
        onPress: DeferredMessage.BackToCompanies(),
      }).children(t('Back to companies')),
    );
  },
});
