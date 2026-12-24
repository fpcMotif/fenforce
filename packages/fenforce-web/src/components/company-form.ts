// traits-ignore-file represent-missing-lookups-explicitly: Nullable form props and error fields mirror Convex mutation inputs and failure codes.
import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Array, Option, pipe, Schema } from 'effect';
import type { AccountFailureCode, EligibleOwner } from '../domain/account.ts';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  AccountFailureCodeSchema,
  EligibleOwnerSchema,
  isAccountIndustry,
  validateAccountDomain,
  validateAccountName,
} from '../domain/account.ts';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import { KitButton } from '../kit/button.ts';
import { KitField } from '../kit/field.ts';
import { KitInput } from '../kit/input.ts';
import type { SelectOptionItem } from '../kit/select.ts';
import { KitSelect } from '../kit/select.ts';
import { sx } from '../kit/sx.ts';
import {
  CreateAccountCommand,
  CreateAccountOutcome,
} from '../pages/objects/account-create-command.ts';
import {
  UpdateAccountCommand,
  UpdateAccountOutcome,
} from '../pages/objects/account-update-command.ts';
import { controlStyles } from './control-styles.ts';

const IndustryValueSchema = Schema.Literals(['', 'services', 'manufacturing']);

const CompanyFormPropsSchema = Schema.Struct({
  locale: SupportedLocaleSchema,
  workspaceId: Schema.String,
  canReassignOwner: Schema.Boolean,
  connected: Schema.Boolean,
  owners: Schema.Array(EligibleOwnerSchema),
  ownersLoading: Schema.Boolean,
  ownersCanLoadMore: Schema.Boolean,
  ownersLoadingMore: Schema.Boolean,
  mode: Schema.optional(Schema.Literals(['create', 'edit'])),
  companyId: Schema.optional(Schema.String),
  expectedRevision: Schema.optional(Schema.Finite),
  initialName: Schema.optional(Schema.String),
  initialIndustry: Schema.optional(IndustryValueSchema),
  initialDomainName: Schema.optional(Schema.String),
  initialAccountOwnerId: Schema.optional(Schema.String),
  currentOwnerName: Schema.optional(Schema.NullOr(Schema.String)),
});

type CompanyFormProps = typeof CompanyFormPropsSchema.Type;

const CompanyFormEvents = UiSchema.TaggedEnum({
  CreatedCompany: { companyId: Schema.String },
  UpdatedCompany: {},
  Cancelled: {},
  RequestedLoadMoreOwners: {},
});

const CompanyFormMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  UpdatedDomain: { value: Schema.String },
  ChangedIndustry: { industry: IndustryValueSchema },
  ToggledIndustryMenu: { open: Schema.Boolean },
  ChangedOwner: { ownerId: Schema.String },
  ToggledOwnerMenu: { open: Schema.Boolean },
  Submitted: {},
  ClickedCancel: {},
  ClickedLoadMoreOwners: {},
  ReceivedCreateOutcome: { outcome: CreateAccountOutcome },
  ReceivedUpdateOutcome: { outcome: UpdateAccountOutcome },
});

const CompanyFormModelSchema = Schema.Struct({
  name: Schema.String,
  industry: IndustryValueSchema,
  domainName: Schema.String,
  accountOwnerId: Schema.String,
  industryOpen: Schema.Boolean,
  ownerOpen: Schema.Boolean,
  saving: Schema.Boolean,
  nameInvalid: Schema.Boolean,
  domainInvalid: Schema.Boolean,
  errorCode: Schema.NullOr(AccountFailureCodeSchema),
});

type CompanyFormModel = typeof CompanyFormModelSchema.Type;

type CompanyFormMessageValue = typeof CompanyFormMessage.Type;

const buildIndustryItems = (t: Translator): readonly SelectOptionItem[] => [
  { value: '', label: t('No industry') },
  { value: 'services', label: t('Services') },
  { value: 'manufacturing', label: t('Manufacturing') },
];

const buildOwnerItems = (
  owners: readonly EligibleOwner[],
  isEdit: boolean,
  selectedOwnerId: string,
  currentOwnerName: string | null | undefined,
  t: Translator,
): readonly SelectOptionItem[] => {
  const missingSelectedOwner =
    isEdit &&
    selectedOwnerId !== '' &&
    !pipe(
      owners,
      Array.some((owner) => owner.memberId === selectedOwnerId),
    );

  const items: readonly SelectOptionItem[] = [
    ...(isEdit ? [] : [{ value: '', label: t('You (default owner)') }]),
    ...(missingSelectedOwner
      ? [
          {
            value: selectedOwnerId,
            label: currentOwnerName ?? t('Selected owner'),
          },
        ]
      : []),
    ...pipe(
      owners,
      Array.map((owner) => ({
        value: owner.memberId,
        label: owner.displayName,
      })),
    ),
  ];

  if (Array.isReadonlyArrayEmpty(items)) {
    return [{ value: '', label: t('Unassigned') }];
  }

  return items;
};

const resolveFormError = (
  code: AccountFailureCode | null,
  t: Translator,
): string | undefined => {
  if (code === null) {
    return undefined;
  }

  if (code === 'COMPANY_CHANGED') {
    return t(
      'This company changed while you were editing. Cancel and reopen it to load the latest version.',
    );
  }

  if (code === 'INVALID_COMPANY_NAME') {
    return t('Enter a company name between 1 and 200 characters.');
  }

  if (code === 'INVALID_DOMAIN_NAME') {
    return t('Enter a valid domain name such as example.com.');
  }

  if (code === 'INVALID_ACCOUNT_OWNER') {
    return t('Unable to assign that owner. Choose an active workspace member.');
  }

  return t('Unable to save this company. Check the details and try again.');
};

const resolveReadOnlyOwnerValue = (
  props: CompanyFormProps,
  t: Translator,
): string => {
  if (props.mode !== 'edit') {
    return t('You (default owner)');
  }

  return props.currentOwnerName ?? t('Unassigned');
};

const renderOwnerControl = (
  h: Html.H<CompanyFormMessageValue>,
  model: CompanyFormModel,
  props: CompanyFormProps,
  t: Translator,
) => {
  if (!props.canReassignOwner) {
    return KitField(h, {
      key: 'company-owner-readonly',
      label: t('Account Owner'),
      control: (field) =>
        KitInput(h, {
          element: field.control(h.input),
          props: { value: resolveReadOnlyOwnerValue(props, t) },
          readOnly: true,
        }),
    });
  }

  return KitSelect(h, {
    key: 'company-owner-select',
    label: t('Account Owner'),
    open: model.ownerOpen,
    value: model.accountOwnerId,
    disabled: props.ownersLoading || model.saving,
    items: buildOwnerItems(
      props.owners,
      props.mode === 'edit',
      model.accountOwnerId,
      props.currentOwnerName,
      t,
    ),
    onOpenChange: (open) => CompanyFormMessage.ToggledOwnerMenu({ open }),
    onValueChange: (ownerId) => CompanyFormMessage.ChangedOwner({ ownerId }),
  });
};

const renderLoadMoreOwnersButton = (
  h: Html.H<CompanyFormMessageValue>,
  model: CompanyFormModel,
  props: CompanyFormProps,
  t: Translator,
) => {
  if (!props.canReassignOwner || !props.ownersCanLoadMore) {
    return null;
  }

  return KitButton(h, {
    variant: 'ghost',
    size: 'sm',
    disabled: props.ownersLoadingMore || model.saving,
    onPress: CompanyFormMessage.ClickedLoadMoreOwners(),
  }).children(t('Load more members'));
};

const renderConnectionStatus = (
  h: Html.H<CompanyFormMessageValue>,
  saving: boolean,
  connected: boolean,
  t: Translator,
) => {
  if (!saving || connected) {
    return null;
  }

  return h.p
    .attr('role', 'status')
    .class(sx(controlStyles.status))
    .children(
      t(
        'Reconnecting… Your change will be confirmed when the connection returns.',
      ),
    );
};

const resolveSaveOwnerId = (
  props: CompanyFormProps,
  model: CompanyFormModel,
): string | null => {
  if (!props.canReassignOwner || model.accountOwnerId === '') {
    return null;
  }

  if (
    props.mode === 'edit' &&
    model.accountOwnerId === (props.initialAccountOwnerId ?? '')
  ) {
    return null;
  }

  return model.accountOwnerId;
};

const buildSaveCompanyCommand = (
  props: CompanyFormProps,
  model: CompanyFormModel,
  validName: string,
  validDomain: string,
) => {
  const industry = model.industry === '' ? null : model.industry;
  const ownerId = resolveSaveOwnerId(props, model);

  if (
    props.mode === 'edit' &&
    props.companyId !== undefined &&
    props.expectedRevision !== undefined
  ) {
    return UpdateAccountCommand.make({
      workspaceId: props.workspaceId,
      companyId: props.companyId,
      expectedRevision: props.expectedRevision,
      name: validName,
      industry,
      domainName: validDomain,
      accountOwnerId: ownerId,
    }).pipe(
      Command.map((outcome) =>
        CompanyFormMessage.ReceivedUpdateOutcome({ outcome }),
      ),
    );
  }

  return CreateAccountCommand.make({
    workspaceId: props.workspaceId,
    name: validName,
    industry,
    domainName: validDomain,
    accountOwnerId: ownerId,
  }).pipe(
    Command.map((outcome) =>
      CompanyFormMessage.ReceivedCreateOutcome({ outcome }),
    ),
  );
};

export const CompanyForm = Html.component({
  name: 'CompanyForm',
  props: CompanyFormPropsSchema,
  model: CompanyFormModelSchema,
  message: CompanyFormMessage,
  events: CompanyFormEvents,
}).make({
  init: ($) => ({
    name: $.props.initialName ?? '',
    industry: $.props.initialIndustry ?? ('' as const),
    domainName: $.props.initialDomainName ?? '',
    accountOwnerId: $.props.initialAccountOwnerId ?? '',
    industryOpen: false,
    ownerOpen: false,
    saving: false,
    nameInvalid: false,
    domainInvalid: false,
    errorCode: null,
  }),
  update: {
    UpdatedName: ($, { value }) =>
      $.evolve({ name: value, nameInvalid: false, errorCode: null }),
    UpdatedDomain: ($, { value }) =>
      $.evolve({ domainName: value, domainInvalid: false, errorCode: null }),
    ChangedIndustry: ($, { industry }) =>
      $.evolve({ industry, industryOpen: false }),
    ToggledIndustryMenu: ($, { open }) => $.evolve({ industryOpen: open }),
    ChangedOwner: ($, { ownerId }) =>
      $.evolve({ accountOwnerId: ownerId, ownerOpen: false }),
    ToggledOwnerMenu: ($, { open }) => $.evolve({ ownerOpen: open }),
    ClickedCancel: ($) => $.emit(CompanyFormEvents.Cancelled()),
    ClickedLoadMoreOwners: ($) =>
      $.emit(CompanyFormEvents.RequestedLoadMoreOwners()),
    Submitted: ($) => {
      if ($.model.saving) {
        return $.model;
      }

      const validName = validateAccountName($.model.name);
      const validDomain = validateAccountDomain($.model.domainName);

      if (Option.isNone(validName) || Option.isNone(validDomain)) {
        return $.evolve({
          nameInvalid: Option.isNone(validName),
          domainInvalid: Option.isNone(validDomain),
          errorCode: null,
        });
      }

      return $.evolve({
        saving: true,
        nameInvalid: false,
        domainInvalid: false,
        errorCode: null,
      }).run(
        buildSaveCompanyCommand(
          $.props,
          $.model,
          validName.value,
          validDomain.value,
        ),
      );
    },
    ReceivedCreateOutcome: ($, { outcome }) =>
      CreateAccountOutcome.match(outcome, {
        CreatedAccount: ({ companyId }) =>
          $.evolve({ saving: false, errorCode: null }).emit(
            CompanyFormEvents.CreatedCompany({ companyId }),
          ),
        CreateAccountFailed: ({ code }) =>
          $.evolve({ saving: false, errorCode: code }),
      }),
    ReceivedUpdateOutcome: ($, { outcome }) =>
      UpdateAccountOutcome.match(outcome, {
        UpdatedAccount: () =>
          $.evolve({ saving: false, errorCode: null }).emit(
            CompanyFormEvents.UpdatedCompany(),
          ),
        UpdateAccountFailed: ({ code }) =>
          $.evolve({ saving: false, errorCode: code }),
      }),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const formError = resolveFormError(model.errorCode, t);
    const isEdit = h.props.mode === 'edit';
    const idleLabel = isEdit ? t('Save changes') : t('Create company');
    const submitLabel = model.saving ? t('Saving…') : idleLabel;

    return h.form
      .class(sx(controlStyles.form))
      .on('submit', CompanyFormMessage.Submitted())
      .children(
        KitField(h, {
          key: 'company-name',
          label: t('Name'),
          invalid: model.nameInvalid,
          errorMessage: model.nameInvalid
            ? t('Enter a company name between 1 and 200 characters.')
            : undefined,
          control: (field) =>
            KitInput(h, {
              element: field.control(h.input),
              props: { value: model.name, disabled: model.saving },
              name: 'name',
              maxLength: ACCOUNT_NAME_MAX_LENGTH,
              required: true,
              invalid: model.nameInvalid,
              onUpdate: ({ value }) =>
                CompanyFormMessage.UpdatedName({ value }),
            }),
        }),
        KitSelect(h, {
          key: 'company-industry',
          label: t('Industry'),
          open: model.industryOpen,
          value: model.industry,
          disabled: model.saving,
          items: buildIndustryItems(t),
          onOpenChange: (open) =>
            CompanyFormMessage.ToggledIndustryMenu({ open }),
          onValueChange: (value) =>
            CompanyFormMessage.ChangedIndustry({
              industry: isAccountIndustry(value) ? value : '',
            }),
        }),
        KitField(h, {
          key: 'company-domain',
          label: t('Domain Name'),
          invalid: model.domainInvalid,
          errorMessage: model.domainInvalid
            ? t('Enter a valid domain name such as example.com.')
            : undefined,
          control: (field) =>
            KitInput(h, {
              element: field.control(h.input),
              props: { value: model.domainName, disabled: model.saving },
              name: 'domainName',
              placeholder: 'example.com',
              invalid: model.domainInvalid,
              onUpdate: ({ value }) =>
                CompanyFormMessage.UpdatedDomain({ value }),
            }),
        }),
        renderOwnerControl(h, model, h.props, t),
        renderLoadMoreOwnersButton(h, model, h.props, t),
        renderConnectionStatus(h, model.saving, h.props.connected, t),
        formError === undefined
          ? undefined
          : h.p
              .attr('role', 'alert')
              .class(sx(controlStyles.alert))
              .children(formError),
        h.div.class(sx(controlStyles.actions)).children(
          KitButton(h, {
            variant: 'secondary',
            disabled: model.saving,
            onPress: CompanyFormMessage.ClickedCancel(),
          }).children(t('Cancel')),
          KitButton(h, {
            variant: 'primary',
            type: 'submit',
            disabled: model.saving,
            focusableWhenDisabled: true,
          }).children(submitLabel),
        ),
      );
  },
});
