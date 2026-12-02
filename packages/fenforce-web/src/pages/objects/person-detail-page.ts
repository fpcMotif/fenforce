// traits-ignore-file represent-missing-lookups-explicitly: Nullable contact, revision, cursor, and error fields mirror Convex detail/mutation wire types.
// traits-ignore-file model-exclusive-phases-as-variants: Flat page model preserves orthogonal connection, edit revision, and trash rejection state across live updates.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Function as Fn, Schema, Stream } from 'effect';
import { PreviewErrorView } from '../../auth/preview-error-view.ts';
import { renderDetailRow } from '../../components/account-display.ts';
import { ContactActivities } from '../../components/contact-activities.ts';
import { ContactForm } from '../../components/contact-form.ts';
import { ContactHistory } from '../../components/contact-history.ts';
import { ContactTrashAction } from '../../components/contact-trash-action.ts';
import { controlStyles } from '../../components/control-styles.ts';
import type {
  ContactFailureCode,
  ContactRecord,
} from '../../domain/contact.ts';
import {
  ContactFailureCodeSchema,
  ContactRecordSchema,
  WatchContactUpdateSchema,
} from '../../domain/contact.ts';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatIsoDate,
  SupportedLocaleSchema,
} from '../../domain/locale.ts';
import { WorkspaceSummarySchema } from '../../domain/workspace.ts';
import type { Translator } from '../../i18n/lingui-service.ts';
import { makeTranslator } from '../../i18n/lingui-service.ts';
import { KitButton } from '../../kit/button.ts';
import { sx } from '../../kit/sx.ts';
import { AppRoute } from '../../routes.ts';
import { ContactService } from '../../services/contact-service.ts';
import { convexConnectionStream } from '../../services/convex-client-service.ts';
import { companiesStyles } from './companies-styles.ts';
import {
  LifecycleContactOutcome,
  TrashContactCommand,
} from './contact-lifecycle-commands.ts';
import {
  pushCompanyDetailRoute,
  pushPeopleRoute,
  pushPeopleTrashRoute,
  renderObjectHeader,
} from './object-page-shared.ts';

const ContactStateKindSchema = Schema.Literals([
  'loading',
  'loaded',
  'not-found',
  'invalid-id',
  'failed',
]);

const PersonDetailMessage = UiSchema.TaggedEnum({
  ConnectionChanged: { connected: Schema.Boolean },
  ContactUpdated: { update: WatchContactUpdateSchema },
  ClickedEdit: {},
  ClosedEdit: {},
  RequestedTrash: { expectedRevision: Schema.Finite },
  CancelledTrash: {},
  ReceivedTrashOutcome: { outcome: LifecycleContactOutcome },
  NavigateToList: { trash: Schema.Boolean },
  NavigateToCompany: { companyId: Schema.String },
});

type PersonDetailMessageValue = typeof PersonDetailMessage.Type;

const PersonDetailModelSchema = Schema.Struct({
  contactState: ContactStateKindSchema,
  contact: Schema.NullOr(ContactRecordSchema),
  connected: Schema.Boolean,
  editingRevision: Schema.NullOr(Schema.Finite),
  trashPending: Schema.Boolean,
  trashAttemptRevision: Schema.NullOr(Schema.Finite),
  trashRejectedRevision: Schema.NullOr(Schema.Finite),
  trashErrorCode: Schema.NullOr(ContactFailureCodeSchema),
});

type PersonDetailModel = typeof PersonDetailModelSchema.Type;

const classifyFailureState = (
  code: ContactFailureCode,
): 'invalid-id' | 'not-found' | 'failed' => {
  if (code === 'INVALID_CONTACT_ID') {
    return 'invalid-id';
  }

  if (code === 'CONTACT_NOT_FOUND' || code === 'FORBIDDEN') {
    return 'not-found';
  }

  return 'failed';
};

const renderUnavailableView = (
  h: Html.H<PersonDetailMessageValue>,
  model: PersonDetailModel,
  t: Translator,
) => {
  if (model.trashRejectedRevision !== null) {
    return PreviewErrorView(h, {
      title: t('Person not found'),
      description: t(
        'This person changed before your move to trash was saved. Your request was not applied.',
      ),
      primaryAction: {
        label: t('Back to people'),
        onPress: PersonDetailMessage.NavigateToList({ trash: false }),
      },
    });
  }

  if (model.contactState === 'invalid-id') {
    return PreviewErrorView(h, {
      title: t('Person unavailable'),
      description: t('This person link is invalid or unavailable.'),
      primaryAction: {
        label: t('Back to people'),
        onPress: PersonDetailMessage.NavigateToList({ trash: false }),
      },
    });
  }

  if (model.contactState === 'not-found') {
    return PreviewErrorView(h, {
      title: t('Person not found'),
      description: t('This person link is invalid or unavailable.'),
      primaryAction: {
        label: t('Back to people'),
        onPress: PersonDetailMessage.NavigateToList({ trash: false }),
      },
    });
  }

  return PreviewErrorView(h, {
    title: t('Unable to load this page. Try reloading.'),
    description: t('Check your connection and try again.'),
    primaryAction: {
      label: t('Back to people'),
      onPress: PersonDetailMessage.NavigateToList({ trash: false }),
    },
  });
};

const renderContactDetailsCard = (
  h: Html.H<PersonDetailMessageValue>,
  contact: ContactRecord,
  workspaceId: string,
  t: Translator,
) => {
  const companyRoute = AppRoute.CompanyDetail({
    params: { companyId: contact.accountId },
    search: { workspace: workspaceId },
  });

  const companyLink = h.a
    .attr('href', AppRoute.print(companyRoute))
    .class(sx(companiesStyles.companyLink))
    .on(
      'click',
      PersonDetailMessage.NavigateToCompany({ companyId: contact.accountId }),
      { preventDefault: true },
    )
    .children(contact.accountName);

  return h.section
    .class(sx(companiesStyles.inlineCard))
    .children(
      h.h2
        .class(sx(companiesStyles.toolbarHeading))
        .children(t('Person details')),
      h.dl
        .class(sx(companiesStyles.detailList))
        .children(
          renderDetailRow(h, t('Last name'), contact.lastName, false, 'ln'),
          renderDetailRow(h, t('Company'), companyLink, false, 'company'),
          renderDetailRow(h, t('Email'), contact.email ?? '—', false, 'email'),
          renderDetailRow(
            h,
            t('Revision'),
            String(contact.revision),
            true,
            'rev',
          ),
          renderDetailRow(
            h,
            t('Created by'),
            contact.createdByName,
            false,
            'creator',
          ),
          renderDetailRow(
            h,
            t('Creation date'),
            formatIsoDate(
              new Date(contact.createdAt),
              DEFAULT_FORMAT_PREFERENCES,
            ),
            true,
            'created',
          ),
          renderDetailRow(
            h,
            t('State'),
            contact.deletedAt === null ? t('Active') : t('Trashed'),
            false,
            'state',
          ),
        ),
    );
};

const renderDetailHeader = (
  h: Html.H<PersonDetailMessageValue>,
  options: {
    readonly model: PersonDetailModel;
    readonly contact: ContactRecord;
    readonly isActive: boolean;
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly t: Translator;
  },
) => {
  const { model, contact, isActive, locale, t } = options;

  return renderObjectHeader(h, {
    breadcrumb: `${t('Objects')} / ${t('People')} / ${contact.lastName}`,
    title: contact.lastName,
    actions: h.div.class(sx(companiesStyles.formActions)).children(
      KitButton(h, {
        variant: 'secondary',
        size: 'sm',
        onPress: PersonDetailMessage.NavigateToList({ trash: false }),
      }).children(t('Back to people')),
      isActive &&
        model.editingRevision === null &&
        contact.permissions.canUpdate
        ? KitButton(h, {
            variant: 'secondary',
            size: 'sm',
            onPress: PersonDetailMessage.ClickedEdit(),
          }).children(t('Edit person'))
        : undefined,
      isActive && model.editingRevision === null && contact.permissions.canTrash
        ? ContactTrashAction(h, {
            key: `person-trash-action-${contact._id}`,
            props: {
              locale,
              revision: contact.revision,
              connected: model.connected,
              pending: model.trashPending,
              errorCode: model.trashErrorCode,
            },
            onEmit: {
              RequestedTrash: ({ expectedRevision }) =>
                PersonDetailMessage.RequestedTrash({ expectedRevision }),
              CancelledTrash: () => PersonDetailMessage.CancelledTrash(),
            },
          })
        : undefined,
    ),
  });
};

const renderTrashedBanner = (
  h: Html.H<PersonDetailMessageValue>,
  t: Translator,
) =>
  h.div.class(sx(companiesStyles.inlineCard)).children(
    h.p
      .attr('role', 'status')
      .class(sx(controlStyles.status))
      .children(t('Trashed')),
    KitButton(h, {
      variant: 'secondary',
      size: 'sm',
      onPress: PersonDetailMessage.NavigateToList({ trash: true }),
    }).children(t('Trash')),
  );

const renderEditSection = (
  h: Html.H<PersonDetailMessageValue>,
  options: {
    readonly contact: ContactRecord;
    readonly workspaceId: string;
    readonly editingRevision: number;
    readonly connected: boolean;
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly t: Translator;
  },
) => {
  const { contact, workspaceId, editingRevision, connected, locale, t } =
    options;

  return h.section.class(sx(companiesStyles.inlineCard)).children(
    h.h2.class(sx(companiesStyles.toolbarHeading)).children(t('Edit person')),
    ContactForm(h, {
      key: `edit-contact-${contact._id}-${String(editingRevision)}`,
      props: {
        locale,
        workspaceId,
        connected,
        mode: 'edit',
        contactId: contact._id,
        expectedRevision: editingRevision,
        initialAccount: {
          accountId: contact.accountId,
          accountName: contact.accountName,
        },
        initialLastName: contact.lastName,
        initialEmail: contact.email,
      },
      onEmit: {
        CreatedContact: Fn.constUndefined,
        UpdatedContact: () => PersonDetailMessage.ClosedEdit(),
        Cancelled: () => PersonDetailMessage.ClosedEdit(),
      },
    }),
  );
};

const renderLoadedPerson = (
  h: Html.H<PersonDetailMessageValue>,
  options: {
    readonly model: PersonDetailModel;
    readonly contact: ContactRecord;
    readonly workspaceId: string;
    readonly locale: typeof SupportedLocaleSchema.Type;
    readonly t: Translator;
  },
) => {
  const { model, contact, workspaceId, locale, t } = options;
  const isActive = contact.deletedAt === null;
  const canEdit = isActive && contact.permissions.canUpdate;

  return h.section.class(sx(companiesStyles.page)).children(
    renderDetailHeader(h, { model, contact, isActive, locale, t }),
    isActive ? undefined : renderTrashedBanner(h, t),
    canEdit && model.editingRevision !== null
      ? renderEditSection(h, {
          contact,
          workspaceId,
          editingRevision: model.editingRevision,
          connected: model.connected,
          locale,
          t,
        })
      : undefined,
    renderContactDetailsCard(h, contact, workspaceId, t),
    ContactHistory(h, {
      key: `person-detail-history-${contact._id}`,
      props: {
        locale,
        workspaceId,
        contactId: contact._id,
      },
    }),
    ContactActivities(h, {
      key: `person-detail-activities-${contact._id}`,
      props: {
        locale,
        workspaceId,
        contactId: contact._id,
        canWrite: canEdit,
        connected: model.connected,
      },
    }),
  );
};

export const PersonDetailPage = Html.component({
  name: 'PersonDetailPage',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspace: WorkspaceSummarySchema,
    personId: Schema.String,
  }),
  model: PersonDetailModelSchema,
  message: PersonDetailMessage,
}).make({
  init: () => ({
    contactState: 'loading',
    contact: null,
    connected: true,
    editingRevision: null,
    trashPending: false,
    trashAttemptRevision: null,
    trashRejectedRevision: null,
    trashErrorCode: null,
  }),
  subscriptions: ({ props }) => [
    Subscription.make(
      'person-detail-connection',
      convexConnectionStream((connected) =>
        PersonDetailMessage.ConnectionChanged({ connected }),
      ),
    ),
    Subscription.make(
      'person-detail-watch',
      `${props.workspace.workspaceId}|${props.personId}`,
      () =>
        ContactService.use((service) =>
          Effect.succeed(
            service.watchGet({
              workspaceId: props.workspace.workspaceId,
              contactId: props.personId,
            }),
          ),
        ).pipe(
          Stream.unwrap,
          Stream.map((update) =>
            PersonDetailMessage.ContactUpdated({ update }),
          ),
        ),
    ),
  ],
  update: {
    ConnectionChanged: ($, { connected }) => $.evolve({ connected }),
    NavigateToCompany: ($, { companyId }) =>
      $.run(pushCompanyDetailRoute($.props.workspace.workspaceId, companyId)),
    ContactUpdated: ($, { update }) => {
      if (WatchContactUpdateSchema.guards.Failed(update)) {
        return $.evolve({
          contactState: classifyFailureState(update.code),
          contact: null,
          editingRevision: null,
        });
      }

      if (update.contact === null) {
        return $.evolve({
          contactState: 'not-found',
          contact: null,
          editingRevision: null,
        });
      }

      const shouldClearRejected =
        $.model.trashRejectedRevision !== null &&
        update.contact.revision > $.model.trashRejectedRevision;

      return $.evolve({
        contactState: 'loaded',
        contact: update.contact,
        trashRejectedRevision: shouldClearRejected
          ? null
          : $.model.trashRejectedRevision,
      });
    },
    ClickedEdit: ($) =>
      $.model.contact !== null && $.model.contact.permissions.canUpdate
        ? $.evolve({
            editingRevision: $.model.contact.revision,
            trashErrorCode: null,
            trashRejectedRevision: null,
          })
        : $.model,
    ClosedEdit: ($) => $.evolve({ editingRevision: null }),
    RequestedTrash: ($, { expectedRevision }) => {
      if ($.model.contact === null || $.model.trashPending) {
        return $.model;
      }

      return $.evolve({
        trashPending: true,
        trashAttemptRevision: expectedRevision,
        trashErrorCode: null,
      }).run(
        TrashContactCommand.make({
          workspaceId: $.props.workspace.workspaceId,
          contactId: $.model.contact._id,
          expectedRevision,
        }).pipe(
          Command.map((outcome) =>
            PersonDetailMessage.ReceivedTrashOutcome({ outcome }),
          ),
        ),
      );
    },
    CancelledTrash: ($) =>
      $.evolve({
        trashAttemptRevision: null,
        trashRejectedRevision: null,
        trashErrorCode: null,
      }),
    ReceivedTrashOutcome: ($, { outcome }) =>
      LifecycleContactOutcome.match(outcome, {
        Succeeded: () =>
          $.evolve({
            trashPending: false,
            trashAttemptRevision: null,
            trashRejectedRevision: null,
            trashErrorCode: null,
          }).run(pushPeopleTrashRoute($.props.workspace.workspaceId)),
        Failed: ({ code }) =>
          $.evolve({
            trashPending: false,
            trashErrorCode: code,
            trashRejectedRevision:
              code === 'CONTACT_CHANGED'
                ? $.model.trashAttemptRevision
                : $.model.trashRejectedRevision,
            trashAttemptRevision: null,
          }),
      }),
    NavigateToList: ($, { trash }) =>
      $.run(
        trash
          ? pushPeopleTrashRoute($.props.workspace.workspaceId)
          : pushPeopleRoute($.props.workspace.workspaceId),
      ),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    if (
      model.contactState === 'loading' ||
      (model.trashPending && model.contact === null)
    ) {
      return h.p.class(sx(companiesStyles.mutedText)).children(t('Loading…'));
    }

    if (model.contact === null) {
      return renderUnavailableView(h, model, t);
    }

    return renderLoadedPerson(h, {
      model,
      contact: model.contact,
      workspaceId: h.props.workspace.workspaceId,
      locale: h.props.locale,
      t,
    });
  },
});
