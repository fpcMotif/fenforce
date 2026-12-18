import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import type { CompanyRecord, WorkspaceSummary } from '../services/types.ts';

const WorkspaceRoleSchema = Schema.Literals(['manager', 'seller', 'admin']);

const SupportedLocaleSchema = Schema.Literals([
  'en',
  'zh-CN',
  'zh-TW',
  'pseudo-en',
  'ar-SA',
  'he-IL',
]);

const ThemeModeSchema = Schema.Literals(['light', 'dark']);

const AuthStatusSchema = Schema.Literals([
  'loading',
  'unauthenticated',
  'checking',
  'active',
  'ended',
  'unverified',
]);

const AuthErrorCodeSchema = Schema.Literals([
  'invalid_credentials',
  'invalid_invite',
  'rate_limited',
  'network_error',
  'timeout',
  'unknown',
]);

const CompanyDomainSchema = Schema.Struct({
  primaryLinkUrl: Schema.String,
  primaryLinkLabel: Schema.String,
});

const CompanyRecordSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  domainName: CompanyDomainSchema,
  accountOwnerId: Schema.NullOr(Schema.String),
  accountOwnerName: Schema.NullOr(Schema.String),
  createdByName: Schema.String,
  createdAt: Schema.Finite,
  revision: Schema.Finite,
});

const WorkspaceSummarySchema = Schema.Struct({
  workspaceId: Schema.String,
  name: Schema.String,
  role: WorkspaceRoleSchema,
});

export const AppPropsSchema = Schema.Struct({
  initialPath: Schema.optional(Schema.String),
  initialAuthStatus: Schema.optional(AuthStatusSchema),
  initialLocale: Schema.optional(SupportedLocaleSchema),
  initialTheme: Schema.optional(ThemeModeSchema),
  initialWorkspaces: Schema.optional(Schema.Array(WorkspaceSummarySchema)),
  initialCompanies: Schema.optional(Schema.Array(CompanyRecordSchema)),
});

export const AppModelSchema = Schema.Struct({
  currentPath: Schema.String,
  authStatus: AuthStatusSchema,
  authErrorCode: Schema.NullOr(AuthErrorCodeSchema),
  signInFlow: Schema.Literals(['signIn', 'signUp']),
  email: Schema.String,
  password: Schema.String,
  inviteCode: Schema.String,
  isSubmittingAuth: Schema.Boolean,
  locale: SupportedLocaleSchema,
  themeMode: ThemeModeSchema,
  workspaces: Schema.Array(WorkspaceSummarySchema),
  selectedWorkspaceId: Schema.NullOr(Schema.String),
  newWorkspaceName: Schema.String,
  newWorkspaceRole: WorkspaceRoleSchema,
  companies: Schema.Array(CompanyRecordSchema),
  searchQuery: Schema.String,
  ownerFilter: Schema.String,
  isCreateDialogOpen: Schema.Boolean,
  draftCompanyName: Schema.String,
  draftCompanyDomain: Schema.String,
  draftCompanyOwner: Schema.String,
});

export type AppModel = typeof AppModelSchema.Type;
export type AppProps = typeof AppPropsSchema.Type;

export const AppMessage = UiSchema.TaggedEnum({
  SetEmail: { value: Schema.String },
  SetPassword: { value: Schema.String },
  SetInviteCode: { value: Schema.String },
  ToggleSignInFlow: {},
  SubmitPasswordSignIn: {},
  SubmitOidcSignIn: {},
  RetrySessionCheck: {},
  SignOut: {},
  SetNewWorkspaceName: { value: Schema.String },
  SetNewWorkspaceRole: { value: WorkspaceRoleSchema },
  CreateWorkspace: {},
  SelectWorkspace: { workspaceId: Schema.String },
  NavigateTo: { path: Schema.String },
  SetLocale: { locale: SupportedLocaleSchema },
  ToggleTheme: { checked: Schema.Boolean },
  SetSearchQuery: { value: Schema.String },
  SetOwnerFilter: { value: Schema.String },
  ClearFilters: {},
  OpenCreateDialog: {},
  CloseCreateDialog: {},
  SetDraftCompanyName: { value: Schema.String },
  SetDraftCompanyDomain: { value: Schema.String },
  SetDraftCompanyOwner: { value: Schema.String },
  CreateCompany: {},
});

export type AppMessageType = typeof AppMessage.Type;

export const DEFAULT_SEED_WORKSPACES: ReadonlyArray<WorkspaceSummary> = [
  {
    workspaceId: 'ws-fenforce-sales',
    name: 'Fenforce Sales',
    role: 'manager',
  },
];

export const DEFAULT_SEED_COMPANIES: ReadonlyArray<CompanyRecord> = [
  {
    id: 'co-northstar',
    name: 'Northstar Logistics',
    domainName: {
      primaryLinkUrl: 'https://northstar.example',
      primaryLinkLabel: 'northstar.example',
    },
    accountOwnerId: 'mem-lin',
    accountOwnerName: 'Mei Lin',
    createdByName: 'Alex Chen',
    createdAt: Date.UTC(2026, 9, 14),
    revision: 1,
  },
  {
    id: 'co-meridian',
    name: 'Meridian Robotics',
    domainName: {
      primaryLinkUrl: 'https://meridian.example',
      primaryLinkLabel: 'meridian.example',
    },
    accountOwnerId: 'mem-omar',
    accountOwnerName: 'Omar Haddad',
    createdByName: 'Mei Lin',
    createdAt: Date.UTC(2026, 10, 2),
    revision: 1,
  },
  {
    id: 'co-solstice',
    name: 'Solstice Energy',
    domainName: {
      primaryLinkUrl: 'https://solstice.example',
      primaryLinkLabel: 'solstice.example',
    },
    accountOwnerId: 'mem-lin',
    accountOwnerName: 'Mei Lin',
    createdByName: 'Sarah Wu',
    createdAt: Date.UTC(2026, 10, 19),
    revision: 1,
  },
];
