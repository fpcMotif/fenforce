import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { DirectionProvider } from 'effect/ui/kit';

import {
  createLinguiStore,
  getLocaleDirection,
} from '../services/LinguiService.ts';
import type { CompanyRecord, WorkspaceSummary } from '../services/types.ts';
import { cls, getThemeClassName } from '../styles/className.ts';
import { layoutStyles } from '../styles/layout.styles.ts';
import {
  AppMessage,
  AppModelSchema,
  AppPropsSchema,
  DEFAULT_SEED_COMPANIES,
  DEFAULT_SEED_WORKSPACES,
  type AppMessageType,
  type AppModel,
  type AppProps,
} from './model.ts';
import { renderSessionGate } from './SessionGate.ts';
import { renderSignInGate } from './SignInGate.ts';
import { renderWorkspaceGate } from './WorkspaceGate.ts';

const buildInitialModel = (props: AppProps): AppModel => {
  const workspaces = props.initialWorkspaces ?? [...DEFAULT_SEED_WORKSPACES];
  const companies = props.initialCompanies ?? [...DEFAULT_SEED_COMPANIES];

  return {
    currentPath: props.initialPath ?? '/objects/companies',
    authStatus: props.initialAuthStatus ?? 'active',
    authErrorCode: null,
    signInFlow: 'signIn',
    email: '',
    password: '',
    inviteCode: '',
    isSubmittingAuth: false,
    locale: props.initialLocale ?? 'en',
    themeMode: props.initialTheme ?? 'light',
    workspaces,
    selectedWorkspaceId: workspaces[0]?.workspaceId ?? null,
    newWorkspaceName: '',
    newWorkspaceRole: 'manager',
    companies,
    searchQuery: '',
    ownerFilter: '',
    isCreateDialogOpen: false,
    draftCompanyName: '',
    draftCompanyDomain: '',
    draftCompanyOwner: '',
  };
};

const handlePasswordSignIn = (model: AppModel): AppModel => {
  if (model.email.trim() === '' || model.password.length < 4) {
    return { ...model, authErrorCode: 'invalid_credentials' };
  }
  if (model.signInFlow === 'signUp' && model.inviteCode.trim() === '') {
    return { ...model, authErrorCode: 'invalid_invite' };
  }
  return {
    ...model,
    authStatus: 'active',
    authErrorCode: null,
    isSubmittingAuth: false,
  };
};

const handleCreateWorkspace = (model: AppModel): AppModel => {
  const trimmed = model.newWorkspaceName.trim();
  if (trimmed === '') {
    return model;
  }
  const created: WorkspaceSummary = {
    workspaceId: `ws-${model.workspaces.length + 1}`,
    name: trimmed,
    role: model.newWorkspaceRole,
  };
  return {
    ...model,
    workspaces: [...model.workspaces, created],
    selectedWorkspaceId: created.workspaceId,
    newWorkspaceName: '',
  };
};

const normalizeDomainLink = (rawDomain: string) => {
  const label = rawDomain.trim();
  if (label === '') {
    return { primaryLinkUrl: '', primaryLinkLabel: '' };
  }
  const url = /^https?:\/\//i.test(label) ? label : `https://${label}`;
  return { primaryLinkUrl: url, primaryLinkLabel: label };
};

const handleCreateCompany = (model: AppModel): AppModel => {
  const trimmedName = model.draftCompanyName.trim();
  if (trimmedName === '') {
    return model;
  }
  const ownerName = model.draftCompanyOwner.trim();
  const created: CompanyRecord = {
    id: `co-${model.companies.length + 1}`,
    name: trimmedName,
    domainName: normalizeDomainLink(model.draftCompanyDomain),
    accountOwnerId: ownerName ? `mem-${ownerName.toLowerCase()}` : null,
    accountOwnerName: ownerName || null,
    createdByName: 'Current user',
    createdAt: Date.now(),
    revision: 1,
  };
  return {
    ...model,
    companies: [created, ...model.companies],
    isCreateDialogOpen: false,
    draftCompanyName: '',
    draftCompanyDomain: '',
    draftCompanyOwner: '',
  };
};

const renderContentForStatus = (h: Html.H<AppMessageType>, model: AppModel) => {
  const i18n = createLinguiStore(model.locale);
  if (model.authStatus === 'unauthenticated') {
    return renderSignInGate(h, model, i18n);
  }
  if (model.authStatus !== 'active') {
    return renderSessionGate(h, model, i18n);
  }
  return renderWorkspaceGate(h, model, i18n);
};

export const FenforceApp = Html.component({
  name: 'FenforceApp',
  props: AppPropsSchema,
  model: AppModelSchema,
  message: AppMessage,
}).make({
  init: ($) => buildInitialModel($.props),
  update: {
    SetEmail: ($, { value }) => $.evolve({ email: value, authErrorCode: null }),
    SetPassword: ($, { value }) =>
      $.evolve({ password: value, authErrorCode: null }),
    SetInviteCode: ($, { value }) =>
      $.evolve({ inviteCode: value, authErrorCode: null }),
    ToggleSignInFlow: ($) =>
      $.evolve({
        signInFlow: $.model.signInFlow === 'signIn' ? 'signUp' : 'signIn',
        authErrorCode: null,
      }),
    SubmitPasswordSignIn: ($) => handlePasswordSignIn($.model),
    SubmitOidcSignIn: ($) =>
      $.evolve({ authStatus: 'active', authErrorCode: null }),
    RetrySessionCheck: ($) =>
      $.evolve({ authStatus: 'active', authErrorCode: null }),
    SignOut: ($) =>
      $.evolve({ authStatus: 'unauthenticated', authErrorCode: null }),
    SetNewWorkspaceName: ($, { value }) =>
      $.evolve({ newWorkspaceName: value }),
    SetNewWorkspaceRole: ($, { value }) =>
      $.evolve({ newWorkspaceRole: value }),
    CreateWorkspace: ($) => handleCreateWorkspace($.model),
    SelectWorkspace: ($, { workspaceId }) =>
      $.evolve({ selectedWorkspaceId: workspaceId }),
    NavigateTo: ($, { path }) => $.evolve({ currentPath: path }),
    SetLocale: ($, { locale }) => $.evolve({ locale }),
    ToggleTheme: ($, { checked }) =>
      $.evolve({ themeMode: checked ? 'dark' : 'light' }),
    SetSearchQuery: ($, { value }) => $.evolve({ searchQuery: value }),
    SetOwnerFilter: ($, { value }) => $.evolve({ ownerFilter: value }),
    ClearFilters: ($) => $.evolve({ searchQuery: '', ownerFilter: '' }),
    OpenCreateDialog: ($) => $.evolve({ isCreateDialogOpen: true }),
    CloseCreateDialog: ($) => $.evolve({ isCreateDialogOpen: false }),
    SetDraftCompanyName: ($, { value }) =>
      $.evolve({ draftCompanyName: value }),
    SetDraftCompanyDomain: ($, { value }) =>
      $.evolve({ draftCompanyDomain: value }),
    SetDraftCompanyOwner: ($, { value }) =>
      $.evolve({ draftCompanyOwner: value }),
    CreateCompany: ($) => handleCreateCompany($.model),
  },
  view: (h, model) => {
    const direction = getLocaleDirection(model.locale);
    const themeClass = getThemeClassName(model.themeMode);
    const rootClasses = `${themeClass} ${cls(stylex.props(layoutStyles.root))}`;

    return DirectionProvider(h, {
      props: { direction },
      view: (directionProvider) =>
        h.div
          .class(rootClasses)
          .attr('dir', directionProvider.direction)
          .attr('lang', model.locale)
          .attr('data-theme', model.themeMode)
          .children(renderContentForStatus(h, model)),
    });
  },
});
