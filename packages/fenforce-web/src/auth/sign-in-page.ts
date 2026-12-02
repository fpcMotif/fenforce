// traits-ignore-file represent-missing-lookups-explicitly: Nullable error state mirrors AuthSessionService wire errors.
// traits-ignore-file model-exclusive-phases-as-variants: Flat model preserves orthogonal credential drafts across pending and failure transitions.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Effect, Redacted, Schema, Stream } from 'effect';
import type { SignInFailure } from '../domain/auth.ts';
import {
  PasswordFlowSchema,
  SignInFailureSchema,
  SignInModeSchema,
} from '../domain/auth.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import type { MessageKey } from '../i18n/messages.ts';
import {
  cardLayoutStyles,
  renderCardAlert,
  renderCardPage,
} from '../kit/auth-card.ts';
import { KitButton } from '../kit/button.ts';
import { KitField } from '../kit/field.ts';
import { KitInput } from '../kit/input.ts';
import { sx } from '../kit/sx.ts';
import { AttemptStorage } from '../services/attempt-storage.ts';
import { tokens } from '../theme/tokens.stylex.ts';
import {
  SignInOidcCommand,
  SignInOutcome,
  SignInPasswordCommand,
} from './auth-commands.ts';

const SignInMessage = UiSchema.TaggedEnum({
  CheckedAttempt: { recent: Schema.Boolean },
  ClickedOidcSignIn: {},
  SwitchedToPassword: {},
  SwitchedToEmployee: {},
  ToggledPasswordFlow: {},
  UpdatedEmail: { email: Schema.String },
  UpdatedPassword: { password: Schema.Redacted(Schema.String) },
  UpdatedInviteCode: { inviteCode: Schema.String },
  SubmittedPassword: {},
  ReceivedOutcome: { outcome: SignInOutcome },
});

const SignInModelSchema = Schema.Struct({
  mode: SignInModeSchema,
  flow: PasswordFlowSchema,
  email: Schema.String,
  password: Schema.Redacted(Schema.String),
  inviteCode: Schema.String,
  pending: Schema.Boolean,
  failure: Schema.NullOr(SignInFailureSchema),
});

type SignInModel = typeof SignInModelSchema.Type;

type SignInMessageValue = typeof SignInMessage.Type;

const FAILURE_MESSAGE_KEYS: Readonly<Record<SignInFailure, MessageKey>> = {
  PASSWORD_TOO_SHORT: 'Use a password with at least 12 characters.',
  INVALID_INVITE_CODE:
    'Unable to sign in. Check your invitation code and try again.',
  SIGN_UP_NOT_ALLOWED:
    'Unable to sign in. This email is not invited for preview access.',
  SIGN_UP_DISABLED: 'Unable to sign in. Preview email access is disabled.',
  CONNECTION_TIMEOUT:
    'Unable to sign in. Check your Convex connection and try again.',
  DEFAULT: 'Unable to sign in. Check your invitation or try again.',
};

const styles = stylex.create({
  card: {
    maxWidth: '420px',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spaceSm,
  },
});

const resolveRedirectUrl = (): string => globalThis.location?.href ?? '/';

const renderEmployeeView = (
  h: Html.H<SignInMessageValue>,
  model: SignInModel,
  t: Translator,
) =>
  h.div.class(sx(styles.actions)).children(
    h.h1.class(sx(cardLayoutStyles.title)).children(t('Fenforce sign in')),
    h.p
      .class(sx(cardLayoutStyles.subtitle))
      .children(
        t(
          'Sign in with your invited employee identity to enter your workspace.',
        ),
      ),
    renderCardAlert(
      h,
      model.failure === null ? null : t(FAILURE_MESSAGE_KEYS[model.failure]),
    ),
    KitButton(h, {
      variant: 'primary',
      disabled: model.pending,
      focusableWhenDisabled: true,
      onPress: SignInMessage.ClickedOidcSignIn(),
    }).children(
      model.pending ? t('Signing in…') : t('Continue with employee identity'),
    ),
    KitButton(h, {
      variant: 'ghost',
      disabled: model.pending,
      onPress: SignInMessage.SwitchedToPassword(),
    }).children(t('Use preview email and password')),
  );

const renderPasswordView = (
  h: Html.H<SignInMessageValue>,
  model: SignInModel,
  t: Translator,
) => {
  const isSignUp = model.flow === 'signUp';
  const heading = isSignUp ? t('Create account') : t('Sign in');

  const subtitle = isSignUp
    ? t('Enter your invited email, password, and invitation code.')
    : t('Sign in with your preview email and password.');

  return h.form
    .class(sx(cardLayoutStyles.form))
    .on('submit', SignInMessage.SubmittedPassword())
    .children(
      h.h1.class(sx(cardLayoutStyles.title)).children(heading),
      h.p.class(sx(cardLayoutStyles.subtitle)).children(subtitle),
      renderCardAlert(
        h,
        model.failure === null ? null : t(FAILURE_MESSAGE_KEYS[model.failure]),
      ),
      KitField(h, {
        key: 'email',
        label: t('Email'),
        control: (field) =>
          KitInput(h, {
            element: field.control(h.input),
            props: { value: model.email, disabled: model.pending },
            type: 'email',
            name: 'email',
            autoComplete: 'email',
            onUpdate: ({ value }) =>
              SignInMessage.UpdatedEmail({ email: value }),
          }),
      }),
      KitField(h, {
        key: 'password',
        label: t('Password'),
        control: (field) =>
          KitInput(h, {
            element: field.control(h.input),
            props: {
              value: Redacted.value(model.password),
              disabled: model.pending,
            },
            type: 'password',
            name: 'password',
            autoComplete: isSignUp ? 'new-password' : 'current-password',
            onUpdate: ({ value }) =>
              SignInMessage.UpdatedPassword({
                password: Redacted.make(value),
              }),
          }),
      }),
      isSignUp
        ? KitField(h, {
            key: 'invite-code',
            label: t('Invitation code'),
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.inviteCode, disabled: model.pending },
                type: 'text',
                name: 'inviteCode',
                onUpdate: ({ value }) =>
                  SignInMessage.UpdatedInviteCode({ inviteCode: value }),
              }),
          })
        : undefined,
      KitButton(h, {
        variant: 'primary',
        type: 'submit',
        disabled: model.pending,
        focusableWhenDisabled: true,
        onPress: SignInMessage.SubmittedPassword(),
      }).children(model.pending ? t('Signing in…') : heading),
      KitButton(h, {
        variant: 'ghost',
        disabled: model.pending,
        onPress: SignInMessage.ToggledPasswordFlow(),
      }).children(
        isSignUp
          ? t('Already have an account? Sign in')
          : t('Have an invitation code? Create an account'),
      ),
      KitButton(h, {
        variant: 'secondary',
        disabled: model.pending,
        onPress: SignInMessage.SwitchedToEmployee(),
      }).children(t('Use employee identity instead')),
    );
};

export const SignInPage = Html.component({
  name: 'SignInPage',
  props: Schema.Struct({ locale: SupportedLocaleSchema }),
  model: SignInModelSchema,
  message: SignInMessage,
  restore: false,
}).make({
  init: () => ({
    mode: 'employee' as const,
    flow: 'signIn' as const,
    email: '',
    password: Redacted.make(''),
    inviteCode: '',
    pending: false,
    failure: null,
  }),
  subscriptions: () => [
    Subscription.make(
      'consume-recent-attempt',
      Stream.fromEffect(
        AttemptStorage.use((storage) => storage.consumeRecentAttempt).pipe(
          Effect.map((recent) => SignInMessage.CheckedAttempt({ recent })),
        ),
      ),
    ),
  ],
  update: {
    CheckedAttempt: ($, { recent }) =>
      recent && $.model.failure === null
        ? $.evolve({ failure: 'DEFAULT' as const })
        : $.model,
    ClickedOidcSignIn: ($) =>
      $.model.pending
        ? $.model
        : $.evolve({ pending: true, failure: null }).run(
            SignInOidcCommand.make({ redirectTo: resolveRedirectUrl() }).pipe(
              Command.map((outcome) =>
                SignInMessage.ReceivedOutcome({ outcome }),
              ),
            ),
          ),
    SwitchedToPassword: ($) =>
      $.evolve({ mode: 'password' as const, failure: null }),
    SwitchedToEmployee: ($) =>
      $.evolve({ mode: 'employee' as const, failure: null }),
    ToggledPasswordFlow: ($) =>
      $.evolve({
        flow:
          $.model.flow === 'signIn' ? ('signUp' as const) : ('signIn' as const),
        failure: null,
      }),
    UpdatedEmail: ($, { email }) => $.evolve({ email }),
    UpdatedPassword: ($, { password }) => $.evolve({ password }),
    UpdatedInviteCode: ($, { inviteCode }) => $.evolve({ inviteCode }),
    SubmittedPassword: ($) =>
      $.model.pending
        ? $.model
        : $.evolve({ pending: true, failure: null }).run(
            SignInPasswordCommand.make({
              flow: $.model.flow,
              email: $.model.email,
              password: $.model.password,
              inviteCode: $.model.inviteCode,
            }).pipe(
              Command.map((outcome) =>
                SignInMessage.ReceivedOutcome({ outcome }),
              ),
            ),
          ),
    ReceivedOutcome: ($, { outcome }) =>
      SignInOutcome.match(outcome, {
        SucceededSignIn: () => $.evolve({ pending: false, failure: null }),
        FailedSignIn: ({ code }) => $.evolve({ pending: false, failure: code }),
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return renderCardPage(
      h,
      [
        model.mode === 'employee'
          ? renderEmployeeView(h, model, t)
          : renderPasswordView(h, model, t),
      ],
      styles.card,
    );
  },
});
