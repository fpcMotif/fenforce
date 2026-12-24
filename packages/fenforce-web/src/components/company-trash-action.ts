// traits-ignore-file represent-missing-lookups-explicitly: Nullable errorCode prop mirrors Convex/DOM action failure wire boundary.
import { UiSchema } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import { Schema } from 'effect';
import type { AccountFailureCode } from '../domain/account.ts';
import { AccountFailureCodeSchema } from '../domain/account.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { trashIcon } from '../kit/icons.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import { controlStyles } from './control-styles.ts';

const TRASH_TRIGGER_REF = Html.ref('company-trash-trigger', 'button');
const TRASH_CANCEL_REF = Html.ref('company-trash-cancel', 'button');

const TrashEvents = UiSchema.TaggedEnum({
  RequestedTrash: { expectedRevision: Schema.Finite },
  CancelledTrash: {},
});

const TrashMessage = UiSchema.TaggedEnum({
  ClickedOpenConfirm: {},
  ClickedCancel: {},
  ClickedConfirm: {},
  CompletedFocus: {},
});

const TrashModelSchema = Schema.Struct({
  confirmRevision: Schema.NullOr(Schema.Finite),
});

const resolveTrashError = (
  errorCode: AccountFailureCode | null,
  t: Translator,
): string | undefined => {
  if (errorCode === null) {
    return undefined;
  }

  return errorCode === 'COMPANY_CHANGED'
    ? t('This company changed. Cancel and try again with the latest version.')
    : t('Unable to move this company to trash. Try again.');
};

const renderConfirmSection = (
  h: Html.H<typeof TrashMessage.Type>,
  {
    pending,
    connected,
    errorMessage,
    t,
  }: {
    readonly pending: boolean;
    readonly connected: boolean;
    readonly errorMessage: string | undefined;
    readonly t: Translator;
  },
) =>
  h.section
    .attr('aria-label', t('Confirm move to trash'))
    .class(sx(companiesStyles.confirmRegion))
    .children(
      h.span.children(
        t('Move this company to trash? You can restore it later.'),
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
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          element: h.button.ref(TRASH_CANCEL_REF),
          variant: 'secondary',
          size: 'sm',
          disabled: pending,
          onPress: TrashMessage.ClickedCancel(),
        }).children(t('Cancel')),
        KitButton(h, {
          variant: 'danger',
          size: 'sm',
          disabled: pending,
          focusableWhenDisabled: true,
          onPress: TrashMessage.ClickedConfirm(),
        }).children(pending ? t('Moving…') : t('Confirm move to trash')),
      ),
    );

export const CompanyTrashAction = Html.component({
  name: 'CompanyTrashAction',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    revision: Schema.Finite,
    connected: Schema.Boolean,
    pending: Schema.Boolean,
    errorCode: Schema.NullOr(AccountFailureCodeSchema),
  }),
  model: TrashModelSchema,
  message: TrashMessage,
  events: TrashEvents,
}).make({
  init: () => ({
    confirmRevision: null,
  }),
  update: {
    CompletedFocus: ($) => $.model,
    ClickedOpenConfirm: ($) =>
      $.evolve({
        confirmRevision: $.props.revision,
      }).run(
        HtmlCommand.focus(TRASH_CANCEL_REF, () =>
          TrashMessage.CompletedFocus(),
        ),
      ),
    ClickedCancel: ($) =>
      $.evolve({
        confirmRevision: null,
      })
        .emit(TrashEvents.CancelledTrash())
        .run(
          HtmlCommand.focus(TRASH_TRIGGER_REF, () =>
            TrashMessage.CompletedFocus(),
          ),
        ),
    ClickedConfirm: ($) => {
      if ($.model.confirmRevision === null || $.props.pending) {
        return $.model;
      }

      return $.emit(
        TrashEvents.RequestedTrash({
          expectedRevision: $.model.confirmRevision,
        }),
      );
    },
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const errorMessage = resolveTrashError(h.props.errorCode, t);

    return h.div.class(sx(companiesStyles.headingGroup)).children(
      h.div.class(sx(companiesStyles.formActions)).children(
        KitButton(h, {
          element: h.button.ref(TRASH_TRIGGER_REF),
          variant: 'danger',
          size: 'sm',
          disabled: model.confirmRevision !== null,
          onPress: TrashMessage.ClickedOpenConfirm(),
        }).children(trashIcon(h), t('Move to trash')),
      ),
      model.confirmRevision === null
        ? undefined
        : renderConfirmSection(h, {
            pending: h.props.pending,
            connected: h.props.connected,
            errorMessage,
            t,
          }),
    );
  },
});
