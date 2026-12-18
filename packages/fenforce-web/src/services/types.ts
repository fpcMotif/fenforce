export type WorkspaceRole = 'manager' | 'seller' | 'admin';

export type SupportedLocale =
  | 'en'
  | 'zh-CN'
  | 'zh-TW'
  | 'pseudo-en'
  | 'ar-SA'
  | 'he-IL';

export type TextDirection = 'ltr' | 'rtl';

export type ThemeMode = 'light' | 'dark';

export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'checking'
  | 'active'
  | 'ended'
  | 'unverified';

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'invalid_invite'
  | 'rate_limited'
  | 'network_error'
  | 'timeout'
  | 'unknown';

export type ConnectionSnapshot = {
  readonly isWebSocketConnected: boolean;
  readonly hasEverConnected: boolean;
};

export type SessionInfo = {
  readonly sessionId: string;
  readonly userId: string;
  readonly email: string;
  readonly expiresAt: number;
};

export type WorkspaceSummary = {
  readonly workspaceId: string;
  readonly name: string;
  readonly role: WorkspaceRole;
};

type CompanyDomain = {
  readonly primaryLinkUrl: string;
  readonly primaryLinkLabel: string;
};

export type CompanyRecord = {
  readonly id: string;
  readonly name: string;
  readonly domainName: CompanyDomain;
  readonly accountOwnerId: string | null;
  readonly accountOwnerName: string | null;
  readonly createdByName: string;
  readonly createdAt: number;
  readonly revision: number;
};

export type RawCompanyDto = {
  readonly _id: string;
  readonly name: string;
  readonly domainName?:
    | {
        readonly primaryLinkUrl?: string | null | undefined;
        readonly primaryLinkLabel?: string | null | undefined;
      }
    | null
    | undefined;
  readonly accountOwnerId?: string | null | undefined;
  readonly accountOwnerName?: string | null | undefined;
  readonly createdByName?: string | null | undefined;
  readonly createdAt?: number | null | undefined;
  readonly revision?: number | null | undefined;
};

export type RawWorkspaceDto = {
  readonly workspaceId: string;
  readonly name?: string | null | undefined;
  readonly role?: WorkspaceRole | null | undefined;
};

export type RawSessionDto = {
  readonly sessionId?: string | null | undefined;
  readonly userId?: string | null | undefined;
  readonly email?: string | null | undefined;
  readonly expiresAt: number;
};
