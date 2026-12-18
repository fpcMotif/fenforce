import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button, Input } from 'effect/ui/kit';

import type { LinguiShape } from '../services/LinguiService.ts';
import { cls } from '../styles/className.ts';
import { controlStyles } from '../styles/controls.styles.ts';
import { layoutStyles } from '../styles/layout.styles.ts';
import { AppMessage, type AppMessageType, type AppModel } from './model.ts';

type HtmlHelper = Html.H<AppMessageType>;

const renderInviteField = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) => {
  if (model.signInFlow !== 'signUp') {
    return null;
  }

  return h.label.class(cls(stylex.props(layoutStyles.fieldLabel))).children(
    h.span(i18n.translate('auth.inviteCodeLabel')),
    Input(h, {
      props: { value: model.inviteCode },
      onUpdate: ({ value }) => AppMessage.SetInviteCode({ value }),
    })
      .class(cls(stylex.props(controlStyles.input)))
      .attr('name', 'inviteCode')
      .attr('autocomplete', 'off')
      .attr('required', ''),
  );
};

const renderAuthError = (h: HtmlHelper, model: AppModel, i18n: LinguiShape) => {
  if (model.authErrorCode === null) {
    return null;
  }

  return h.p
    .class(cls(stylex.props(controlStyles.alertError)))
    .attr('role', 'alert')
    .children(i18n.translate(`auth.error.${model.authErrorCode}`));
};

export const renderSignInGate = (
  h: HtmlHelper,
  model: AppModel,
  i18n: LinguiShape,
) => {
  const isSignIn = model.signInFlow === 'signIn';
  const titleKey = isSignIn ? 'auth.signInTitle' : 'auth.signUpTitle';
  const subtitleKey = isSignIn ? 'auth.signInSubtitle' : 'auth.signUpSubtitle';
  const submitKey = isSignIn ? 'auth.submitSignIn' : 'auth.submitSignUp';
  const toggleKey = isSignIn ? 'auth.switchToSignUp' : 'auth.switchToSignIn';

  return h.div.class(cls(stylex.props(layoutStyles.gateContainer))).children(
    h.section
      .class(cls(stylex.props(layoutStyles.gateCard)))
      .attr('aria-label', i18n.translate(titleKey))
      .children(
        h.div
          .class(cls(stylex.props(layoutStyles.brand)))
          .children(i18n.translate('app.brand')),
        h.h1
          .class(cls(stylex.props(layoutStyles.pageTitle)))
          .children(i18n.translate(titleKey)),
        h.p
          .class(cls(stylex.props(layoutStyles.pageSubtitle)))
          .children(i18n.translate(subtitleKey)),
        Button(h, {
          props: {
            disabled: model.isSubmittingAuth,
            focusableWhenDisabled: true,
          },
          onPress: AppMessage.SubmitOidcSignIn(),
        })
          .class(cls(stylex.props(controlStyles.secondaryButton)))
          .children(i18n.translate('auth.oidcButton')),
        h.form
          .class(cls(stylex.props(layoutStyles.formStack)))
          .on('submit', AppMessage.SubmitPasswordSignIn(), {
            preventDefault: true,
          })
          .children(
            h.label.class(cls(stylex.props(layoutStyles.fieldLabel))).children(
              h.span(i18n.translate('auth.emailLabel')),
              Input(h, {
                props: { value: model.email },
                onUpdate: ({ value }) => AppMessage.SetEmail({ value }),
              })
                .class(cls(stylex.props(controlStyles.input)))
                .attr('type', 'email')
                .attr('name', 'email')
                .attr('autocomplete', 'email')
                .attr('required', ''),
            ),
            h.label.class(cls(stylex.props(layoutStyles.fieldLabel))).children(
              h.span(i18n.translate('auth.passwordLabel')),
              Input(h, {
                props: { value: model.password },
                onUpdate: ({ value }) => AppMessage.SetPassword({ value }),
              })
                .class(cls(stylex.props(controlStyles.input)))
                .attr('type', 'password')
                .attr('name', 'password')
                .attr(
                  'autocomplete',
                  isSignIn ? 'current-password' : 'new-password',
                )
                .attr('required', ''),
            ),
            renderInviteField(h, model, i18n),
            renderAuthError(h, model, i18n),
            Button(h, {
              props: {
                type: 'submit',
                disabled: model.isSubmittingAuth,
                focusableWhenDisabled: true,
              },
            })
              .class(cls(stylex.props(controlStyles.primaryButton)))
              .children(i18n.translate(submitKey)),
          ),
        Button(h, {
          onPress: AppMessage.ToggleSignInFlow(),
        })
          .class(cls(stylex.props(controlStyles.textButton)))
          .children(i18n.translate(toggleKey)),
      ),
  );
};
