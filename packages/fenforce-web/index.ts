export { App, AppCommandsLayer } from './src/app.ts';

export { AccountPicker } from './src/components/account-picker.ts';

export { CompanyForm } from './src/components/company-form.ts';

export { ListSearchForm } from './src/components/list-search-form.ts';

export {
  ACCOUNT_INDUSTRY_OPTIONS,
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_OWNERS_PAGE_SIZE,
  ACCOUNT_PAGE_SIZE,
  AccountActionError,
  AccountDomainNameSchema,
  AccountFailureCodeSchema,
  AccountIndustrySchema,
  AccountListPageSchema,
  AccountPermissionsSchema,
  AccountRecordSchema,
  decodeAccountListPage,
  decodeEligibleOwnerListPage,
  EligibleOwnerListPageSchema,
  EligibleOwnerSchema,
  isAccountIndustry,
  isUnavailableOwnerFilterError,
  SelectedAccountSchema,
  toSafeDomainHref,
  validateAccountDomain,
  validateAccountName,
  validateSelectedAccount,
} from './src/domain/account.ts';

export type {
  AccountDomainName,
  AccountFailureCode,
  AccountIndustry,
  AccountListPage,
  AccountRecord,
  EligibleOwner,
  EligibleOwnerListPage,
  SelectedAccount,
} from './src/domain/account.ts';

export {
  ACCOUNT_VIEW_COLUMNS,
  ACCOUNT_VIEW_NAME_MAX_LENGTH,
  ACCOUNT_VIEW_PAGE_SIZE,
  AccountIndustryFilterSchema,
  AccountIndustrySearchSchema,
  AccountListQuerySchema,
  AccountSortDirectionSchema,
  AccountViewActionError,
  AccountViewColumnSchema,
  AccountViewConfigurationSchema,
  AccountViewFailureCodeSchema,
  AccountViewListPageSchema,
  AccountViewRecordSchema,
  AccountViewScopeSchema,
  CompaniesRouteSearchSchema,
  decodeAccountViewListPage,
  DEFAULT_ACCOUNT_LIST_QUERY,
  fromAccountViewConfiguration,
  isDefaultAccountListQuery,
  isFilteredAccountListQuery,
  NO_INDUSTRY_SEARCH_VALUE,
  readAccountListQuery,
  toAccountListSearchParams,
  toAccountViewConfiguration,
  toConvexAccountListArgs,
  validateAccountSearch,
  validateAccountViewName,
} from './src/domain/account-query.ts';

export type {
  AccountIndustryFilter,
  AccountIndustrySearch,
  AccountListQuery,
  AccountSortDirection,
  AccountViewConfiguration,
  AccountViewFailureCode,
  AccountViewListPage,
  AccountViewRecord,
  AccountViewScope,
  CompaniesRouteSearch,
} from './src/domain/account-query.ts';

export {
  AuthSessionError,
  AuthState,
  classifySignInFailure,
  decodeSessionRecord,
  EMPLOYEE_SIGN_IN_ATTEMPT_KEY,
  EMPLOYEE_SIGN_IN_ATTEMPT_WINDOW_MS,
  SESSION_HEARTBEAT_INTERVAL_MS,
  SESSION_VERIFICATION_TIMEOUT_MS,
  SIGN_IN_TIMEOUT_MS,
  SignInError,
} from './src/domain/auth.ts';

export type {
  AuthSnapshot,
  PasswordFlow,
  SessionGateStatus,
  SessionRecord,
  SignInFailure,
  SignInMode,
} from './src/domain/auth.ts';

export {
  DEFAULT_FORMAT_PREFERENCES,
  formatCurrencyAmount,
  formatIsoDate,
  getLocaleTextDirection,
  isSupportedLocale,
  SUPPORTED_LOCALES,
} from './src/domain/locale.ts';

export type {
  FormatPreferences,
  LocaleDescriptor,
  SupportedLocale,
  TextDirection,
} from './src/domain/locale.ts';

export {
  contrastRatio,
  DensityModeSchema,
  ResolvedThemeSchema,
  resolveTheme,
  ThemeModeSchema,
} from './src/domain/theme.ts';

export type {
  DensityMode,
  ResolvedTheme,
  ThemeMode,
} from './src/domain/theme.ts';

export {
  decodeWorkspaceListPage,
  decodeWorkspaceSummary,
  isBootstrapWorkspaceRole,
  isSalesRole,
  MAX_WORKSPACE_NAME_LENGTH,
  validateWorkspaceName,
  WorkspaceActionError,
} from './src/domain/workspace.ts';

export type {
  BootstrapWorkspaceRole,
  MembershipRole,
  WorkspaceListPage,
  WorkspaceSummary,
} from './src/domain/workspace.ts';

export { LinguiService, makeTranslator } from './src/i18n/lingui-service.ts';

export { CompaniesPage } from './src/pages/objects/companies-page.ts';

export {
  AppRoute,
  getWorkspaceFromRoute,
  routeWithWorkspace,
} from './src/routes.ts';

export type { AppRouteValue } from './src/routes.ts';

export { AccountService } from './src/services/account-service.ts';

export { AccountViewService } from './src/services/account-view-service.ts';

export { AttemptStorage } from './src/services/attempt-storage.ts';

export { AuthSessionService } from './src/services/auth-session-service.ts';

export {
  ConvexClientService,
  ConvexRpcError,
} from './src/services/convex-client-service.ts';

export { ThemeModeService } from './src/services/theme-mode-service.ts';

export { WorkspaceService } from './src/services/workspace-service.ts';

export { DARK_PALETTE, LIGHT_PALETTE } from './src/theme/palette.ts';

export type { ThemePalette } from './src/theme/palette.ts';
