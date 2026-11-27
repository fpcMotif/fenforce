import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Option, Schema } from 'effect';
import type { AccountFailureCode } from '../domain/account.ts';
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
import { controlStyles } from './control-styles.ts';

const IndustryValueSchema = Schema.Literals(['', 'services', 'manufacturing']);

const CompanyFormEvents = UiSchema.TaggedEnum({
  CreatedCompany: { companyId: Schema.String },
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
  owners: readonly (typeof EligibleOwnerSchema.Type)[],
  t: Translator,
): readonly SelectOptionItem[] => [
  { value: '', label: t('You (default owner)') },
  ...owners.map((owner) => ({
    value: owner.memberId,
    label: owner.displayName,
  })),
];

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

  return t('Unable to save this company. Check the details and try again.');
};

const renderOwnerControl = (
  h: Html.H<CompanyFormMessageValue>,
  model: CompanyFormModel,
  canReassignOwner: boolean,
  owners: readonly (typeof EligibleOwnerSchema.Type)[],
  ownersLoading: boolean,
  t: Translator,
) => {
  if (!canReassignOwner) {
    return KitField(h, {
      key: 'company-owner-readonly',
      label: t('Account Owner'),
      control: (field) =>
        KitInput(h, {
          element: field.control(h.input),
          props: { value: t('You (default owner)') },
          readOnly: true,
        }),
    });
  }

  return KitSelect(h, {
    key: 'company-owner-select',
    label: t('Account Owner'),
    open: model.ownerOpen,
    value: model.accountOwnerId,
    disabled: ownersLoading || model.saving,
    items: buildOwnerItems(owners, t),
    onOpenChange: (open) => CompanyFormMessage.ToggledOwnerMenu({ open }),
    onValueChange: (ownerId) => CompanyFormMessage.ChangedOwner({ ownerId }),
  });
};

const renderLoadMoreOwnersButton = (
  h: Html.H<CompanyFormMessageValue>,
  model: CompanyFormModel,
  canReassignOwner: boolean,
  ownersCanLoadMore: boolean,
  ownersLoadingMore: boolean,
  t: Translator,
) => {
  if (!canReassignOwner || !ownersCanLoadMore) {
    return null;
  }

  return KitButton(h, {
    variant: 'ghost',
    size: 'sm',
    disabled: ownersLoadingMore || model.saving,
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

export const CompanyForm = Html.component({
  name: 'CompanyForm',
  props: Schema.Struct({
    locale: SupportedLocaleSchema,
    workspaceId: Schema.String,
    canReassignOwner: Schema.Boolean,
    connected: Schema.Boolean,
    owners: Schema.Array(EligibleOwnerSchema),
    ownersLoading: Schema.Boolean,
    ownersCanLoadMore: Schema.Boolean,
    ownersLoadingMore: Schema.Boolean,
  }),
  model: CompanyFormModelSchema,
  message: CompanyFormMessage,
  events: CompanyFormEvents,
}).make({
  init: () => ({
    name: '',
    industry: '' as const,
    domainName: '',
    accountOwnerId: '',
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

      const industry = $.model.industry === '' ? null : $.model.industry;

      const ownerId =
        $.props.canReassignOwner && $.model.accountOwnerId !== ''
          ? $.model.accountOwnerId
          : null;

      return $.evolve({
        saving: true,
        nameInvalid: false,
        domainInvalid: false,
        errorCode: null,
      }).run(
        CreateAccountCommand.make({
          workspaceId: $.props.workspaceId,
          name: validName.value,
          industry,
          domainName: validDomain.value,
          accountOwnerId: ownerId,
        }).pipe(
          Command.map((outcome) =>
            CompanyFormMessage.ReceivedCreateOutcome({ outcome }),
          ),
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
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);
    const formError = resolveFormError(model.errorCode, t);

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
        renderOwnerControl(
          h,
          model,
          h.props.canReassignOwner,
          h.props.owners,
          h.props.ownersLoading,
          t,
        ),
        renderLoadMoreOwnersButton(
          h,
          model,
          h.props.canReassignOwner,
          h.props.ownersCanLoadMore,
          h.props.ownersLoadingMore,
          t,
        ),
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
          }).children(model.saving ? t('Saving…') : t('Create company')),
        ),
      );
  },
});
