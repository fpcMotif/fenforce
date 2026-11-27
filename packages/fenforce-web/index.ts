export { App, AppCommandsLayer } from './src/app.ts';

export {
  ACCOUNT_PROOF_ROWS,
  AccountPreviewRowSchema,
} from './src/domain/account-preview.ts';

export type { AccountPreviewRow } from './src/domain/account-preview.ts';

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

export {
  AppRoute,
  getWorkspaceFromRoute,
  routeWithWorkspace,
} from './src/routes.ts';

export type { AppRouteValue } from './src/routes.ts';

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
