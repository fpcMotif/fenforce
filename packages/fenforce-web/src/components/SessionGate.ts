import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';

import type { LinguiShape } from '../services/LinguiService.ts';
import { cls } from '../styles/className.ts';
import { controlStyles } from '../styles/controls.styles.ts';
import { layoutStyles } from '../styles/layout.styles.ts';
import { AppMessage, type AppMessageType, type AppModel } from './model.ts';

type HtmlHelper = Html.H<AppMessageType>;

const renderStatusCard = (h: HtmlHelper, message: string) =>
  h.div
    .class(cls(stylex.props(layoutStyles.gateContainer)))
    .attr('role', 'status')
    .children(
      h.div.class(cls(stylex.props(layoutStyles.gateCard))).children(message),
    );

const renderSessionRecoveryCard = (
  h: HtmlHelper,
  title: string,
  body: string,
  i18n: LinguiShape,
  allowRetry: boolean,
) =>
  h.div.class(cls(stylex.props(layoutStyles.gateContainer))).children(
    h.section
      .class(cls(stylex.props(layoutStyles.gateCard)))
      .attr('role', 'alert')
      .children(
        h.h1.class(cls(stylex.props(layoutStyles.pageTitle))).children(title),
        h.p.class(cls(stylex.props(layoutStyles.pageSubtitle))).children(body),
        h.div.class(cls(stylex.props(layoutStyles.rowActions))).children(
          allowRetry
            ? Button(h, { onPress: AppMessage.RetrySessionCheck() })
                .class(cls(stylex.props(controlStyles.secondaryButton)))
                .children(i18n.translate('app.retry'))
            : null,
          Button(h, { onPress: AppMessage.SignOut() })
            .class(cls(stylex.props(controlStyles.primaryButton)))
            .children(i18n.translate('app.signInAgain')),
        ),
      ),
  );

export const renderSessionGate = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) => {
  if (model.authStatus === 'loading') {
    return renderStatusCard(h, i18n.translate('app.connecting'));
  }

  if (model.authStatus === 'checking') {
    return renderStatusCard(h, i18n.translate('app.checkingSession'));
  }

  if (model.authStatus === 'ended') {
    return renderSessionRecoveryCard(
      h,
      i18n.translate('app.sessionEndedTitle'),
      i18n.translate('app.sessionEndedBody'),
      i18n,
      false,
    );
  }

  return renderSessionRecoveryCard(
    h,
    i18n.translate('app.sessionUnverifiedTitle'),
    i18n.translate('app.sessionUnverifiedBody'),
    i18n,
    true,
  );
};
