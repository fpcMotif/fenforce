// traits-ignore-file represent-missing-lookups-explicitly: Nullable prop errorCode mirrors the component action error wire boundary.
import { UiSchema } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import { Schema } from 'effect';
import type { ContactFailureCode } from '../domain/contact.ts';
import { ContactFailureCodeSchema } from '../domain/contact.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { trashIcon } from '../kit/icons.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { controlStyles } from './control-styles.ts';

const CONTACT_TRASH_TRIGGER_REF = Html.ref('contact-trash-trigger', 'button');
const CONTACT_TRASH_CANCEL_REF = Html.ref('contact-trash-cancel', 'button');

const ContactTrashEvents = UiSchema.TaggedEnum({
  RequestedTrash: { expectedRevision: Schema.Finite },
  CancelledTrash: {},
});

const ContactTrashMessage = UiSchema.TaggedEnum({
  OpenedConfirm: {},
  Cancelled: {},
  Confirmed: {},
  CompletedFocus: {},
});

const ContactTrashPhase = UiSchema.TaggedEnum({
  Idle: {},
  Confirming: { expectedRevision: Schema.Finite },
});

const ContactTrashModelSchema = Schema.Struct({
  phase: ContactTrashPhase,
});

const resolveContactTrashError = (
  errorCode: ContactFailureCode | null,
  t: Translator,
): string | undefined => {
  if (errorCode === null) {
    return undefined;
  }

  return errorCode === 'CONTACT_CHANGED'
    ? t('This person changed. Cancel and try again with the latest version.')
    : t('Unable to move this person to trash. Try again.');
};

const renderConfirmRegion = (
  h: Html.H<typeof ContactTrashMessage.Type>,
  opts: {
    readonly t: Translator;
    readonly pending: boolean;
    readonly connected: boolean;
    readonly errorCode: ContactFailureCode | null;
  },
) => {
  const { t, pending, connected, errorCode } = opts;
  const errorMessage = resolveContactTrashError(errorCode, t);

  return h.div
    .attr('role', 'region')
    .attr(
      'aria-label',
      t('Move this person to trash? You can restore it later.'),
    )
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.div.class(sx(companiesStyles.confirmRegion)).children(
        h.span.children(
          t('Move this person to trash? You can restore it later.'),
        ),
        h.div.class(sx(companiesStyles.formActions)).children(
          KitButton(h, {
            variant: 'secondary',
            size: 'sm',
            disabled: pending,
            element: h.button.ref(CONTACT_TRASH_CANCEL_REF),
            onPress: ContactTrashMessage.Cancelled(),
          }).children(t('Cancel')),
          KitButton(h, {
            variant: 'danger',
            size: 'sm',
            disabled: pending,
            focusableWhenDisabled: true,
            onPress: ContactTrashMessage.Confirmed(),
          }).children(pending ? t('Moving…') : t('Confirm move to trash')),
        ),
      ),
      pending && !connected
        ? h.p
            .attr('role', 'status')
            .class(sx(controlStyles.status))
            .children(
              t(
                'Reconnecting… Your change will be confirmed when the connection returns.',
              ),
            )
        : undefined,
      errorMessage === undefined
        ? undefined
        : h.p
            .attr('role', 'alert')
            .class(sx(controlStyles.alert))
            .children(errorMessage),
    );
};

export const ContactTrashAction = Html.component({
  name: 'ContactTrashAction',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    revision: Schema.Finite,
    connected: Schema.Boolean,
    pending: Schema.Boolean,
    errorCode: Schema.NullOr(ContactFailureCodeSchema),
  }),
  model: ContactTrashModelSchema,
  message: ContactTrashMessage,
  events: ContactTrashEvents,
}).make({
  init: () => ({
    phase: ContactTrashPhase.Idle(),
  }),
  update: {
    CompletedFocus: ($) => $.model,
    OpenedConfirm: ($) =>
      $.evolve({
        phase: ContactTrashPhase.Confirming({
          expectedRevision: $.props.revision,
        }),
      }).run(
        HtmlCommand.focus(CONTACT_TRASH_CANCEL_REF, () =>
          ContactTrashMessage.CompletedFocus(),
        ),
      ),
    Cancelled: ($) =>
      $.evolve({ phase: ContactTrashPhase.Idle() })
        .emit(ContactTrashEvents.CancelledTrash())
        .run(
          HtmlCommand.focus(CONTACT_TRASH_TRIGGER_REF, () =>
            ContactTrashMessage.CompletedFocus(),
          ),
        ),
    Confirmed: ($) => {
      if (
        $.props.pending ||
        !ContactTrashPhase.guards.Confirming($.model.phase)
      ) {
        return $.model;
      }

      return $.emit(
        ContactTrashEvents.RequestedTrash({
          expectedRevision: $.model.phase.expectedRevision,
        }),
      );
    },
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (ContactTrashPhase.guards.Idle(model.phase)) {
      return KitButton(h, {
        variant: 'danger',
        size: 'sm',
        element: h.button.ref(CONTACT_TRASH_TRIGGER_REF),
        onPress: ContactTrashMessage.OpenedConfirm(),
      }).children(trashIcon(h), t('Move to trash'));
    }

    return renderConfirmRegion(h, {
      t,
      pending: h.props.pending,
      connected: h.props.connected,
      errorCode: h.props.errorCode,
    });
  },
});
