import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Option, Schema } from 'effect';
import { SupportedLocaleSchema } from '../domain/locale.ts';
import {
  BootstrapWorkspaceRoleSchema,
  isBootstrapWorkspaceRole,
  validateWorkspaceName,
} from '../domain/workspace.ts';
import type { Translator } from '../i18n/lingui-service.ts';
import { makeTranslator } from '../i18n/lingui-service.ts';
import {
  cardLayoutStyles,
  renderCardAlert,
  renderCardPage,
} from '../kit/auth-card.ts';
import { KitButton } from '../kit/button.ts';
import { KitField } from '../kit/field.ts';
import { KitInput } from '../kit/input.ts';
import type { SelectOptionItem } from '../kit/select.ts';
import { KitSelect } from '../kit/select.ts';
import { sx } from '../kit/sx.ts';
import {
  CreateWorkspaceCommand,
  CreateWorkspaceOutcome,
} from './workspace-commands.ts';

const EmptyWorkspaceEvents = UiSchema.TaggedEnum({
  WorkspaceCreated: {
    workspaceId: Schema.String,
    role: BootstrapWorkspaceRoleSchema,
  },
  RequestedSignOut: {},
});

const EmptyWorkspaceMessage = UiSchema.TaggedEnum({
  UpdatedName: { name: Schema.String },
  ChangedRole: { role: BootstrapWorkspaceRoleSchema },
  ToggledRoleMenu: { open: Schema.Boolean },
  SubmittedCreate: {},
  ClickedSignOut: {},
  ReceivedCreateOutcome: { outcome: CreateWorkspaceOutcome },
});

const EmptyWorkspaceModelSchema = Schema.Struct({
  name: Schema.String,
  role: BootstrapWorkspaceRoleSchema,
  roleOpen: Schema.Boolean,
  pending: Schema.Boolean,
  invalidName: Schema.Boolean,
  createFailed: Schema.Boolean,
});

const makeRoleItems = (t: Translator): readonly SelectOptionItem[] => [
  { value: 'manager', label: t('Sales manager') },
  { value: 'seller', label: t('Seller') },
  { value: 'admin', label: t('Administrator') },
];

export const EmptyWorkspaceGate = Html.component({
  name: 'EmptyWorkspaceGate',
  props: Schema.Struct({ locale: SupportedLocaleSchema }),
  model: EmptyWorkspaceModelSchema,
  message: EmptyWorkspaceMessage,
  events: EmptyWorkspaceEvents,
}).make({
  init: () => ({
    name: '',
    role: 'manager' as const,
    roleOpen: false,
    pending: false,
    invalidName: false,
    createFailed: false,
  }),
  update: {
    UpdatedName: ($, { name }) =>
      $.evolve({ name, invalidName: false, createFailed: false }),
    ChangedRole: ($, { role }) => $.evolve({ role }),
    ToggledRoleMenu: ($, { open }) => $.evolve({ roleOpen: open }),
    SubmittedCreate: ($) => {
      if ($.model.pending) {
        return $.model;
      }

      const valid = validateWorkspaceName($.model.name);

      if (Option.isNone(valid)) {
        return $.evolve({ invalidName: true });
      }

      return $.evolve({
        pending: true,
        invalidName: false,
        createFailed: false,
      }).run(
        CreateWorkspaceCommand.make({
          name: valid.value,
          role: $.model.role,
        }).pipe(
          Command.map((outcome) =>
            EmptyWorkspaceMessage.ReceivedCreateOutcome({ outcome }),
          ),
        ),
      );
    },
    ReceivedCreateOutcome: ($, { outcome }) =>
      CreateWorkspaceOutcome.match(outcome, {
        CreatedWorkspace: ({ workspaceId, role }) =>
          $.evolve({ pending: false, createFailed: false }).emit(
            EmptyWorkspaceEvents.WorkspaceCreated({ workspaceId, role }),
          ),
        CreateFailed: () => $.evolve({ pending: false, createFailed: true }),
      }),
    ClickedSignOut: ($) => $.emit(EmptyWorkspaceEvents.RequestedSignOut()),
  },
  view: (h, model) => {
    const t = makeTranslator(h.props.locale);

    return renderCardPage(h, [
      h.h1.class(sx(cardLayoutStyles.title)).children(t('Create workspace')),
      h.p
        .class(sx(cardLayoutStyles.subtitle))
        .children(t('Create a workspace to start using Fenforce.')),
      renderCardAlert(
        h,
        model.createFailed
          ? t(
              'Unable to create workspace. Contact your administrator or try again.',
            )
          : null,
      ),
      h.form
        .class(sx(cardLayoutStyles.form))
        .on('submit', EmptyWorkspaceMessage.SubmittedCreate())
        .children(
          KitField(h, {
            key: 'workspace-name',
            label: t('Workspace name'),
            invalid: model.invalidName,
            errorMessage: model.invalidName
              ? t('Enter a workspace name between 1 and 120 characters.')
              : undefined,
            control: (field) =>
              KitInput(h, {
                element: field.control(h.input),
                props: { value: model.name, disabled: model.pending },
                name: 'workspaceName',
                invalid: model.invalidName,
                onUpdate: ({ value }) =>
                  EmptyWorkspaceMessage.UpdatedName({ name: value }),
              }),
          }),
          KitSelect(h, {
            key: 'workspace-role',
            label: t('Role'),
            open: model.roleOpen,
            value: model.role,
            items: makeRoleItems(t),
            onOpenChange: (open) =>
              EmptyWorkspaceMessage.ToggledRoleMenu({ open }),
            onValueChange: (selectedRole) =>
              EmptyWorkspaceMessage.ChangedRole({
                role: isBootstrapWorkspaceRole(selectedRole)
                  ? selectedRole
                  : 'manager',
              }),
          }),
          KitButton(h, {
            variant: 'primary',
            type: 'submit',
            disabled: model.pending,
            focusableWhenDisabled: true,
            onPress: EmptyWorkspaceMessage.SubmittedCreate(),
          }).children(t('Create workspace')),
          KitButton(h, {
            variant: 'ghost',
            type: 'button',
            disabled: model.pending,
            onPress: EmptyWorkspaceMessage.ClickedSignOut(),
          }).children(t('Sign out')),
        ),
    ]);
  },
});
