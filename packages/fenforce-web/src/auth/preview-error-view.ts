import type { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import type { Translator } from '../i18n/lingui-service.ts';
import { cardLayoutStyles } from '../kit/auth-card.ts';
import { KitButton } from '../kit/button.ts';
import { alertIcon } from '../kit/icons.ts';
import { sx } from '../kit/sx.ts';
import { tokens } from '../theme/tokens.stylex.ts';

export type PreviewErrorAction<Msg> = {
  readonly label: string;
  readonly onPress: NoInfer<Msg>;
};

export type PreviewErrorViewOptions<Msg> = {
  readonly title: string;
  readonly description: string;
  readonly primaryAction: PreviewErrorAction<Msg>;
  readonly secondaryAction?: PreviewErrorAction<Msg> | undefined;
};

const styles = stylex.create({
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spaceSm,
    color: tokens.dangerText,
  },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeLg,
    fontWeight: 600,
    color: tokens.text,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spaceSm,
  },
});

export const PreviewErrorView = <Msg>(
  h: Html.H<Msg>,
  options: PreviewErrorViewOptions<Msg>,
) =>
  h.main.class(sx(cardLayoutStyles.shell)).children(
    h.section
      .attr('role', 'alert')
      .class(sx(cardLayoutStyles.card, cardLayoutStyles.cardDanger))
      .children(
        h.div
          .class(sx(styles.header))
          .children(
            alertIcon(h),
            h.h1.class(sx(styles.title)).children(options.title),
          ),
        h.p.class(sx(cardLayoutStyles.subtitle)).children(options.description),
        h.div.class(sx(styles.actions)).children(
          KitButton(h, {
            variant: 'primary',
            onPress: options.primaryAction.onPress,
          }).children(options.primaryAction.label),
          options.secondaryAction === undefined
            ? undefined
            : KitButton(h, {
                variant: 'secondary',
                onPress: options.secondaryAction.onPress,
              }).children(options.secondaryAction.label),
        ),
      ),
  );

export const renderSignOutStatusView = <Msg>(
  h: Html.H<Msg>,
  signingOut: boolean,
  onRetry: NoInfer<Msg>,
  t: Translator,
) =>
  signingOut
    ? h.div
        .class(sx(cardLayoutStyles.shell))
        .children(
          h.p.class(sx(cardLayoutStyles.subtitle)).children(t('Signing out…')),
        )
    : PreviewErrorView(h, {
        title: t('Unable to complete sign-out'),
        description: t('Check your connection and try again.'),
        primaryAction: {
          label: t('Try signing out again'),
          onPress: onRetry,
        },
      });
