import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Clock, Effect, Schema, Stream } from 'effect';
import {
  SESSION_HEARTBEAT_INTERVAL_MS,
  SESSION_VERIFICATION_TIMEOUT_MS,
  SessionGateStatusSchema,
} from '../domain/auth.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { sx } from '../kit/sx.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { tokens } from '../theme/tokens.stylex.ts';
import { ClearCacheCommand } from './cache-command.ts';
import {
  PreviewErrorView,
  renderSignOutStatusView,
} from './preview-error-view.ts';
import {
  SignOutOutcome,
  SignOutSessionCommand,
  signOutResultFields,
  VerifyOutcome,
  VerifySessionCommand,
} from './session-commands.ts';

const SessionGateMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  TickedVerify: {},
  VerificationTimedOut: {},
  SessionExpired: {},
  RequestedReload: {},
  RequestedSignOut: {},
  ReceivedVerifyOutcome: { outcome: VerifyOutcome },
  ReceivedSignOutOutcome: { outcome: SignOutOutcome },
});

const SessionGateModelSchema = Schema.Struct({
  status: SessionGateStatusSchema,
  connected: Schema.Boolean,
  expiresAt: Schema.NullOr(Schema.Finite),
  deadlineEpoch: Schema.Finite,
  signingOut: Schema.Boolean,
  signOutFailed: Schema.Boolean,
});

type SessionGateModel = typeof SessionGateModelSchema.Type;

type SessionGateMessageValue = typeof SessionGateMessage.Type;

const styles = stylex.create({
  shell: {
    minHeight: '100vh',
    backgroundColor: tokens.bg,
    color: tokens.text,
    fontFamily: tokens.fontSans,
  },
  checking: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: tokens.spaceLg,
    fontSize: tokens.fontSizeSm,
    color: tokens.textMuted,
  },
  banner: {
    paddingBlock: tokens.spaceRowY,
    paddingInline: tokens.spaceMd,
    backgroundColor: tokens.warningBg,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.warningBorder,
    color: tokens.warningText,
    fontSize: tokens.fontSizeSm,
    textAlign: 'start',
  },
  signOutBar: {
    display: 'flex',
    justifyContent: 'flex-end',
    paddingBlock: tokens.spaceSm,
    paddingInline: tokens.spaceMd,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.borderSubtle,
    backgroundColor: tokens.surface,
  },
});

const issueVerifyCommand = (workspaceId: string | null) =>
  VerifySessionCommand.make({ workspaceId }).pipe(
    Command.map((outcome) =>
      SessionGateMessage.ReceivedVerifyOutcome({ outcome }),
    ),
  );

const issueSignOutCommand = () =>
  SignOutSessionCommand.make().pipe(
    Command.map((outcome) =>
      SessionGateMessage.ReceivedSignOutOutcome({ outcome }),
    ),
  );

const makeExpirySubscription = (expiresAt: number) =>
  Subscription.make('session-expiry', expiresAt, (targetMs) =>
    Stream.fromEffect(
      Effect.gen(function* waitUntilExpiry() {
        const now = yield* Clock.currentTimeMillis;
        const remaining = Math.max(0, targetMs - now);

        if (remaining > 0) {
          yield* Effect.sleep(remaining);
        }

        return SessionGateMessage.SessionExpired();
      }),
    ),
  );

const renderSessionErrorState = (
  h: Html.H<SessionGateMessageValue>,
  model: SessionGateModel,
  t: Translator,
) => {
  if (model.signingOut || model.signOutFailed) {
    return renderSignOutStatusView(
      h,
      model.signingOut,
      SessionGateMessage.RequestedSignOut(),
      t,
    );
  }

  if (model.status === 'ended') {
    return PreviewErrorView(h, {
      title: t('Your session has ended'),
      description: t('Sign in again to continue.'),
      primaryAction: {
        label: t('Sign in again'),
        onPress: SessionGateMessage.RequestedSignOut(),
      },
    });
  }

  if (model.status === 'unverified') {
    return PreviewErrorView(h, {
      title: t('Unable to load Fenforce'),
      description: t('Check your connection and try again.'),
      primaryAction: {
        label: t('Reload'),
        onPress: SessionGateMessage.RequestedReload(),
      },
      secondaryAction: {
        label: t('Sign in again'),
        onPress: SessionGateMessage.RequestedSignOut(),
      },
    });
  }

  return h.div.class(sx(styles.checking)).children(t('Checking your session…'));
};

export const SessionGate = Html.component({
  name: 'SessionGate',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.NullOr(Schema.String),
    showSignOut: Schema.Boolean,
  }),
  slots: ['content'],
  model: SessionGateModelSchema,
  message: SessionGateMessage,
}).make({
  init: () => ({
    status: 'checking' as const,
    connected: true,
    expiresAt: null,
    deadlineEpoch: 0,
    signingOut: false,
    signOutFailed: false,
  }),
  subscriptions: ({ model }) => [
    Subscription.make(
      'connection',
      ConvexClientService.use((client) =>
        client.isConnected.pipe(
          Effect.map((initial) =>
            Stream.fromIterable([initial]).pipe(
              Stream.concat(client.connectionChanges),
              Stream.map((connected) =>
                SessionGateMessage.ConnectionChanged({ connected }),
              ),
            ),
          ),
        ),
      ).pipe(Stream.unwrap),
    ),
    (model.status === 'checking' || model.status === 'active') &&
      Subscription.make(
        'heartbeat',
        Stream.fromIterable([SessionGateMessage.TickedVerify()]).pipe(
          Stream.concat(
            Stream.tick(SESSION_HEARTBEAT_INTERVAL_MS).pipe(
              Stream.as(SessionGateMessage.TickedVerify()),
            ),
          ),
        ),
      ),
    (model.status === 'checking' || model.status === 'active') &&
      model.connected &&
      !model.signingOut &&
      Subscription.make('verification-deadline', model.deadlineEpoch, () =>
        Stream.fromEffect(
          Effect.sleep(SESSION_VERIFICATION_TIMEOUT_MS).pipe(
            Effect.as(SessionGateMessage.VerificationTimedOut()),
          ),
        ),
      ),
    model.status === 'active' &&
      model.expiresAt !== null &&
      makeExpirySubscription(model.expiresAt),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => {
      const reconnected = !$.model.connected && connected;

      const isLive =
        $.model.status === 'active' || $.model.status === 'checking';

      if (reconnected && isLive) {
        return $.evolve({
          connected,
          deadlineEpoch: $.model.deadlineEpoch + 1,
        }).run(issueVerifyCommand($.props.workspaceId));
      }

      return $.evolve({ connected });
    },
    TickedVerify: ($) =>
      $.model.connected &&
      !$.model.signingOut &&
      ($.model.status === 'checking' || $.model.status === 'active')
        ? $.run(issueVerifyCommand($.props.workspaceId))
        : $.model,
    VerificationTimedOut: ($) =>
      ($.model.status === 'checking' || $.model.status === 'active') &&
      $.model.connected
        ? $.evolve({ status: 'unverified' as const }).run(
            ClearCacheCommand.make(),
          )
        : $.model,
    SessionExpired: ($) =>
      $.evolve({ status: 'ended' as const, expiresAt: null }).run(
        ClearCacheCommand.make(),
      ),
    RequestedReload: ($) =>
      $.evolve({
        status: 'checking' as const,
        deadlineEpoch: $.model.deadlineEpoch + 1,
      }).run(issueVerifyCommand($.props.workspaceId)),
    RequestedSignOut: ($) =>
      $.evolve({ signingOut: true, signOutFailed: false }).run(
        issueSignOutCommand(),
      ),
    ReceivedVerifyOutcome: ($, { outcome }) => {
      if ($.model.status === 'ended' || $.model.status === 'unverified') {
        return $.model;
      }

      return VerifyOutcome.match(outcome, {
        VerifiedActive: ({ expiresAt }) =>
          $.evolve({
            status: 'active' as const,
            expiresAt,
            deadlineEpoch: $.model.deadlineEpoch + 1,
          }),
        VerifiedEnded: () =>
          $.evolve({ status: 'ended' as const, expiresAt: null }),
        VerifiedFailed: () =>
          $.model.connected
            ? $.evolve({ status: 'unverified' as const })
            : $.model,
      });
    },
    ReceivedSignOutOutcome: ($, { outcome }) =>
      $.evolve(signOutResultFields(outcome)),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (model.status !== 'active' || model.signingOut || model.signOutFailed) {
      return renderSessionErrorState(h, model, t);
    }

    return h.div.class(sx(styles.shell)).children(
      model.connected
        ? undefined
        : h.div
            .attr('role', 'status')
            .class(sx(styles.banner))
            .children(t('Connection lost. Reconnecting to Fenforce…')),
      h.props.showSignOut
        ? h.div.class(sx(styles.signOutBar)).children(
            KitButton(h, {
              variant: 'secondary',
              size: 'sm',
              onPress: SessionGateMessage.RequestedSignOut(),
            }).children(t('Sign out')),
          )
        : undefined,
      h.slots.content,
    );
  },
});
