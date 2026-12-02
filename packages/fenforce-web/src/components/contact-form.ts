// traits-ignore-file represent-missing-lookups-explicitly: Nullable form props, account lookup, and error fields mirror Convex mutation boundary.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { isNonEmptyString } from '@sniptt/guards';
import { Option, Schema, Stream } from 'effect';
import type { SelectedAccount } from '../domain/account.ts';
import { SelectedAccountSchema } from '../domain/account.ts';
import type { ContactFailureCode } from '../domain/contact.ts';
import {
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_LAST_NAME_MAX_LENGTH,
  validateContactEmail,
  validateContactLastName,
} from '../domain/contact.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { KitField } from '../kit/field.ts';
import { KitInput } from '../kit/input.ts';
import { sx } from '../kit/sx.ts';
import { companiesStyles } from '../pages/objects/companies-styles.ts';
import {
  CreateContactCommand,
  CreateContactOutcome,
  UpdateContactCommand,
  UpdateContactOutcome,
} from '../pages/objects/contact-mutation-commands.ts';
import { AccountPicker } from './account-picker.ts';
import { controlStyles } from './control-styles.ts';

const AccountErrorKindSchema = Schema.NullOr(
  Schema.Literals(['REQUIRED', 'COMPANY_NOT_FOUND']),
);

const FormErrorKindSchema = Schema.NullOr(
  Schema.Literals(['CONTACT_CHANGED', 'SAVE_FAILED']),
);

const ContactFormEvents = UiSchema.TaggedEnum({
  CreatedContact: { contactId: Schema.String },
  UpdatedContact: {},
  Cancelled: {},
});

const ContactFormMessage = UiSchema.TaggedEnum({
  ScopeChanged: {
    scopeKey: Schema.String,
    account: Schema.NullOr(SelectedAccountSchema),
    lastName: Schema.String,
    email: Schema.String,
  },
  ChangedAccount: { account: Schema.NullOr(SelectedAccountSchema) },
  ChangedLastName: { value: Schema.String },
  ChangedEmail: { value: Schema.String },
  Submitted: {},
  ClickedCancel: {},
  ReceivedCreateOutcome: { outcome: CreateContactOutcome },
  ReceivedUpdateOutcome: { outcome: UpdateContactOutcome },
});

const ContactFormModelSchema = Schema.Struct({
  scopeKey: Schema.String,
  account: Schema.NullOr(SelectedAccountSchema),
  lastName: Schema.String,
  email: Schema.String,
  submitting: Schema.Boolean,
  accountError: AccountErrorKindSchema,
  lastNameInvalid: Schema.Boolean,
  emailInvalid: Schema.Boolean,
  formError: FormErrorKindSchema,
});

type ContactFormProps = {
  readonly mode?: 'create' | 'edit' | undefined;
  readonly contactId?: string | undefined;
  readonly expectedRevision?: number | undefined;
  readonly initialAccount?: SelectedAccount | null | undefined;
  readonly initialLastName?: string | undefined;
  readonly initialEmail?: string | null | undefined;
};

const buildFormScopeKey = (props: ContactFormProps): string =>
  `${props.mode ?? 'create'}|${props.contactId ?? ''}|${String(props.expectedRevision ?? 0)}`;

const buildInitialDraft = (props: ContactFormProps) => ({
  scopeKey: buildFormScopeKey(props),
  account: props.initialAccount ?? null,
  lastName: props.initialLastName ?? '',
  email: props.initialEmail ?? '',
});

const validateContactFormDraft = (
  account: SelectedAccount | null,
  lastName: string,
  email: string,
) => {
  const hasAccount = account !== null && isNonEmptyString(account.accountId);
  const validLastName = validateContactLastName(lastName);
  const validEmail = validateContactEmail(email);
  const lastNameInvalid = Option.isNone(validLastName);
  const emailInvalid = Option.isNone(validEmail);

  if (!hasAccount || lastNameInvalid || emailInvalid) {
    return {
      ok: false as const,
      accountError: hasAccount ? null : ('REQUIRED' as const),
      lastNameInvalid,
      emailInvalid,
    };
  }

  return {
    ok: true as const,
    accountId: account.accountId,
    lastName: validLastName.value,
    email: validEmail.value,
  };
};

const resolveFormErrorKind = (
  code: ContactFailureCode,
): typeof FormErrorKindSchema.Type => {
  if (
    code === 'COMPANY_NOT_FOUND' ||
    code === 'INVALID_CONTACT_LAST_NAME' ||
    code === 'INVALID_CONTACT_EMAIL'
  ) {
    return null;
  }

  return code === 'CONTACT_CHANGED' ? 'CONTACT_CHANGED' : 'SAVE_FAILED';
};

const toFailureState = (code: ContactFailureCode) => ({
  submitting: false,
  accountError:
    code === 'COMPANY_NOT_FOUND' ? ('COMPANY_NOT_FOUND' as const) : null,
  lastNameInvalid: code === 'INVALID_CONTACT_LAST_NAME',
  emailInvalid: code === 'INVALID_CONTACT_EMAIL',
  formError: resolveFormErrorKind(code),
});

const resolveAccountErrorText = (
  error: typeof AccountErrorKindSchema.Type,
  t: Translator,
): string | null => {
  if (error === 'REQUIRED') {
    return t('Select a company.');
  }

  if (error === 'COMPANY_NOT_FOUND') {
    return t('That company is unavailable. Choose an accessible company.');
  }

  return null;
};

const resolveFormErrorText = (
  error: typeof FormErrorKindSchema.Type,
  t: Translator,
): string | undefined => {
  if (error === 'CONTACT_CHANGED') {
    return t(
      'This person changed while you were editing. Cancel and reopen it to load the latest version.',
    );
  }

  if (error === 'SAVE_FAILED') {
    return t('Unable to save this person. Check the details and try again.');
  }

  return undefined;
};

export const ContactForm = Html.component({
  name: 'ContactForm',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    connected: Schema.Boolean,
    mode: Schema.optional(Schema.Literals(['create', 'edit'])),
    contactId: Schema.optional(Schema.String),
    expectedRevision: Schema.optional(Schema.Finite),
    initialAccount: Schema.optional(Schema.NullOr(SelectedAccountSchema)),
    initialLastName: Schema.optional(Schema.String),
    initialEmail: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: ContactFormModelSchema,
  message: ContactFormMessage,
  events: ContactFormEvents,
}).make({
  init: ($) => ({
    ...buildInitialDraft($.props),
    submitting: false,
    accountError: null,
    lastNameInvalid: false,
    emailInvalid: false,
    formError: null,
  }),
  subscriptions: ({ props }) => [
    Subscription.make('contact-form-scope', buildFormScopeKey(props), () =>
      Stream.succeed(ContactFormMessage.ScopeChanged(buildInitialDraft(props))),
    ),
  ],
  update: {
    ScopeChanged: ($, payload) =>
      payload.scopeKey === $.model.scopeKey
        ? $.model
        : $.evolve({
            ...payload,
            submitting: false,
            accountError: null,
            lastNameInvalid: false,
            emailInvalid: false,
            formError: null,
          }),
    ChangedAccount: ($, { account }) =>
      $.evolve({
        account,
        accountError: null,
        formError: null,
      }),
    ChangedLastName: ($, { value }) =>
      $.evolve({
        lastName: value,
        lastNameInvalid: false,
        formError: null,
      }),
    ChangedEmail: ($, { value }) =>
      $.evolve({
        email: value,
        emailInvalid: false,
        formError: null,
      }),
    ClickedCancel: ($) => $.emit(ContactFormEvents.Cancelled()),
    Submitted: ($) => {
      if ($.model.submitting) {
        return $.model;
      }

      const checked = validateContactFormDraft(
        $.model.account,
        $.model.lastName,
        $.model.email,
      );

      if (!checked.ok) {
        return $.evolve({
          accountError: checked.accountError,
          lastNameInvalid: checked.lastNameInvalid,
          emailInvalid: checked.emailInvalid,
          formError: null,
        });
      }

      const isEdit = $.props.mode === 'edit' && $.props.contactId !== undefined;

      const submittingState = $.evolve({
        submitting: true,
        accountError: null,
        lastNameInvalid: false,
        emailInvalid: false,
        formError: null,
      });

      if (isEdit && $.props.contactId !== undefined) {
        return submittingState.run(
          UpdateContactCommand.make({
            workspaceId: $.props.workspaceId,
            contactId: $.props.contactId,
            expectedRevision: $.props.expectedRevision ?? 0,
            accountId: checked.accountId,
            lastName: checked.lastName,
            email: checked.email,
          }).pipe(
            Command.map((outcome) =>
              ContactFormMessage.ReceivedUpdateOutcome({ outcome }),
            ),
          ),
        );
      }

      return submittingState.run(
        CreateContactCommand.make({
          workspaceId: $.props.workspaceId,
          accountId: checked.accountId,
          lastName: checked.lastName,
          email: checked.email,
        }).pipe(
          Command.map((outcome) =>
            ContactFormMessage.ReceivedCreateOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedCreateOutcome: ($, { outcome }) =>
      CreateContactOutcome.match(outcome, {
        CreatedContact: ({ contactId }) =>
          $.evolve({ submitting: false }).emit(
            ContactFormEvents.CreatedContact({ contactId }),
          ),
        CreateContactFailed: ({ code }) => $.evolve(toFailureState(code)),
      }),
    ReceivedUpdateOutcome: ($, { outcome }) =>
      UpdateContactOutcome.match(outcome, {
        UpdatedContact: () =>
          $.evolve({ submitting: false }).emit(
            ContactFormEvents.UpdatedContact(),
          ),
        UpdateContactFailed: ({ code }) => $.evolve(toFailureState(code)),
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const isEdit = h.props.mode === 'edit';
    const actionLabel = isEdit ? t('Save changes') : t('Create person');
    const formErrorText = resolveFormErrorText(model.formError, t);

    return h.form
      .attr('novalidate', '')
      .class(sx(controlStyles.form))
      .on('submit', ContactFormMessage.Submitted())
      .children(
        AccountPicker(h, {
          key: 'contact-form-account-picker',
          props: {
            locale: h.props.locale,
            workspaceId: h.props.workspaceId,
            label: t('Company'),
            emptyLabel: t('Select a company.'),
            value: model.account,
            required: true,
            disabled: model.submitting,
            invalid: model.accountError !== null,
            errorMessage: resolveAccountErrorText(model.accountError, t),
          },
          onEmit: {
            ChangedAccount: ({ account }) =>
              ContactFormMessage.ChangedAccount({ account }),
          },
        }),
        KitField(h, {
          key: 'contact-last-name-field',
          id: 'contact-last-name',
          label: t('Last name'),
          invalid: model.lastNameInvalid,
          errorMessage: model.lastNameInvalid
            ? t('Enter a last name between 1 and 100 characters.')
            : undefined,
          control: (field) =>
            KitInput(h, {
              element: field.control(h.input),
              props: { value: model.lastName, disabled: model.submitting },
              required: true,
              maxLength: CONTACT_LAST_NAME_MAX_LENGTH,
              invalid: field.invalid,
              onUpdate: ({ value }) =>
                ContactFormMessage.ChangedLastName({ value }),
            }),
        }),
        KitField(h, {
          key: 'contact-email-field',
          id: 'contact-email',
          label: t('Email'),
          invalid: model.emailInvalid,
          errorMessage: model.emailInvalid
            ? t('Enter a valid email address or leave blank.')
            : undefined,
          control: (field) =>
            KitInput(h, {
              element: field.control(h.input),
              props: { value: model.email, disabled: model.submitting },
              type: 'email',
              maxLength: CONTACT_EMAIL_MAX_LENGTH,
              invalid: field.invalid,
              onUpdate: ({ value }) =>
                ContactFormMessage.ChangedEmail({ value }),
            }),
        }),
        model.submitting && !h.props.connected
          ? h.p
              .attr('role', 'status')
              .class(sx(controlStyles.status))
              .children(
                t(
                  'Reconnecting… Your change will be confirmed when the connection returns.',
                ),
              )
          : undefined,
        formErrorText === undefined
          ? undefined
          : h.p
              .attr('role', 'alert')
              .class(sx(controlStyles.alert))
              .children(formErrorText),
        h.div.class(sx(companiesStyles.formActions)).children(
          KitButton(h, {
            variant: 'secondary',
            disabled: model.submitting,
            onPress: ContactFormMessage.ClickedCancel(),
          }).children(t('Cancel')),
          KitButton(h, {
            type: 'submit',
            variant: 'primary',
            disabled: model.submitting,
            focusableWhenDisabled: true,
          }).children(model.submitting ? t('Saving…') : actionLabel),
        ),
      );
  },
});
