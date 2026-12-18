import type { FunctionReference } from 'convex/server';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';

import {
  AuthSessionService,
  makeAuthSessionLayer,
  mapAuthErrorCode,
  type AuthTransport,
} from '../services/AuthSessionService.ts';
import {
  ConvexClientService,
  makeTestConvexClientLayer,
  normalizeCompanyRecord,
  normalizeSessionInfo,
  normalizeWorkspaceSummary,
} from '../services/ConvexClientService.ts';
import {
  LinguiService,
  getLocaleDirection,
  makeLinguiLayer,
} from '../services/LinguiService.ts';
import {
  ThemeModeService,
  makeThemeModeLayer,
} from '../services/ThemeModeService.ts';

const MOCK_QUERY =
  'workspaceCompanies:list' as unknown as FunctionReference<'query'>;

describe('ConvexClientService', () => {
  it('normalizes optional raw DTOs cleanly at the service boundary', () => {
    const company = normalizeCompanyRecord({
      _id: 'co-1',
      name: '  Acme Corp  ',
      domainName: { primaryLinkUrl: null, primaryLinkLabel: undefined },
      accountOwnerId: undefined,
      accountOwnerName: '  ',
      createdByName: null,
      createdAt: undefined,
      revision: undefined,
    });

    expect(company).toEqual({
      id: 'co-1',
      name: 'Acme Corp',
      domainName: { primaryLinkUrl: '', primaryLinkLabel: '' },
      accountOwnerId: null,
      accountOwnerName: null,
      createdByName: 'System',
      createdAt: 0,
      revision: 1,
    });

    expect(
      normalizeWorkspaceSummary({ workspaceId: 'ws-1', name: null }),
    ).toEqual({
      workspaceId: 'ws-1',
      name: 'Untitled workspace',
      role: 'seller',
    });

    expect(normalizeSessionInfo(null)).toBeNull();
    expect(
      normalizeSessionInfo({ expiresAt: 1000, email: 'rep@fenforce.test' }),
    ).toEqual({
      sessionId: 'session',
      userId: 'user',
      email: 'rep@fenforce.test',
      expiresAt: 1000,
    });
  });

  it('executes queries through the Effect test layer', async () => {
    const layer = makeTestConvexClientLayer({
      query: async () => [{ _id: 'co-1', name: 'Northstar' }],
    });

    const program = Effect.gen(function* () {
      const client = yield* ConvexClientService;
      const result = yield* client.query<ReadonlyArray<{ _id: string }>>(
        MOCK_QUERY,
        {},
      );
      return {
        count: result.length,
        connected: client.connectionState().isWebSocketConnected,
      };
    });

    const outcome = await Effect.runPromise(
      program.pipe(Effect.provide(layer)),
    );
    expect(outcome).toEqual({ count: 1, connected: true });
  });
});

describe('AuthSessionService', () => {
  const makeTransport = (
    overrides: Partial<AuthTransport> = {},
  ): AuthTransport => ({
    signInWithOidc: async () => ({
      sessionId: 's-1',
      userId: 'u-1',
      email: 'rep@fenforce.test',
      expiresAt: 20_000,
    }),
    signInWithPassword: async () => ({
      sessionId: 's-2',
      userId: 'u-1',
      email: 'rep@fenforce.test',
      expiresAt: 20_000,
    }),
    verifySession: async () => ({
      sessionId: 's-2',
      userId: 'u-1',
      email: 'rep@fenforce.test',
      expiresAt: 20_000,
    }),
    signOut: async () => undefined,
    ...overrides,
  });

  it('maps all six auth failure categories', () => {
    expect(mapAuthErrorCode(new Error('AUTH_TIMEOUT'))).toBe('timeout');
    expect(mapAuthErrorCode(new Error('Invalid invitation code'))).toBe(
      'invalid_invite',
    );
    expect(mapAuthErrorCode(new Error('429 too many requests'))).toBe(
      'rate_limited',
    );
    expect(mapAuthErrorCode(new Error('Network fetch failed'))).toBe(
      'network_error',
    );
    expect(mapAuthErrorCode(new Error('Invalid credentials'))).toBe(
      'invalid_credentials',
    );
    expect(mapAuthErrorCode(new Error('Unexpected boom'))).toBe('unknown');
  });

  it('transitions across loading, active, ended, unverified, and unauthenticated states', async () => {
    const layer = makeAuthSessionLayer(makeTransport(), 'loading', () => 1_000);

    const states = await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* AuthSessionService;
        const initial = auth.getSnapshot().status;
        yield* auth.signInWithOidc();
        const afterSignIn = auth.getSnapshot().status;
        const verified = yield* auth.verifySession();
        yield* auth.signOut();
        const afterSignOut = auth.getSnapshot().status;
        return { initial, afterSignIn, verified, afterSignOut };
      }).pipe(Effect.provide(layer)),
    );

    expect(states).toEqual({
      initial: 'loading',
      afterSignIn: 'active',
      verified: 'active',
      afterSignOut: 'unauthenticated',
    });
  });

  it('marks expired sessions as ended and failed verification as unverified', async () => {
    const expiredLayer = makeAuthSessionLayer(
      makeTransport({
        verifySession: async () => ({
          sessionId: 's-old',
          userId: 'u-1',
          email: 'rep@fenforce.test',
          expiresAt: 500,
        }),
      }),
      'checking',
      () => 1_000,
    );

    const ended = await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* AuthSessionService;
        return yield* auth.verifySession();
      }).pipe(Effect.provide(expiredLayer)),
    );
    expect(ended).toBe('ended');

    const failingLayer = makeAuthSessionLayer(
      makeTransport({
        verifySession: async () => {
          throw new Error('Network offline');
        },
      }),
      'checking',
      () => 1_000,
    );

    const unverified = await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* AuthSessionService;
        return yield* auth.verifySession();
      }).pipe(Effect.provide(failingLayer)),
    );
    expect(unverified).toBe('unverified');
  });
});

describe('LinguiService', () => {
  it('switches English, Simplified Chinese, Traditional Chinese, pseudo-en, and RTL locales', async () => {
    const layer = makeLinguiLayer('en', 'en-US');

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const i18n = yield* LinguiService;
        const enTitle = i18n.translate('companies.title');
        yield* i18n.setLocale('zh-CN');
        const zhCnTitle = i18n.translate('companies.title');
        yield* i18n.setLocale('zh-TW');
        const zhTwTitle = i18n.translate('companies.title');
        yield* i18n.setLocale('pseudo-en');
        const pseudoTitle = i18n.translate('companies.title');
        yield* i18n.setLocale('ar-SA');
        const rtlDir = i18n.getDirection();
        const arTitle = i18n.translate('companies.title');
        const formattedNumber = i18n.formatNumber(12345);
        return {
          enTitle,
          zhCnTitle,
          zhTwTitle,
          pseudoTitle,
          rtlDir,
          arTitle,
          formattedNumber,
        };
      }).pipe(Effect.provide(layer)),
    );

    expect(result.enTitle).toBe('Accounts');
    expect(result.zhCnTitle).toBe('客户账户');
    expect(result.zhTwTitle).toBe('客戶帳戶');
    expect(result.pseudoTitle).toContain('Accounts');
    expect(result.rtlDir).toBe('rtl');
    expect(result.arTitle).toBe('الحسابات');
    expect(result.formattedNumber).toBe('12,345');
    expect(getLocaleDirection('he-IL')).toBe('rtl');
    expect(getLocaleDirection('en')).toBe('ltr');
  });
});

describe('ThemeModeService', () => {
  it('toggles between light and dark modes and syncs document attributes', async () => {
    const layer = makeThemeModeLayer('light', document);

    const modes = await Effect.runPromise(
      Effect.gen(function* () {
        const theme = yield* ThemeModeService;
        const first = theme.getMode();
        const second = yield* theme.toggle();
        const third = yield* theme.toggle();
        return {
          first,
          second,
          third,
          attr: document.documentElement.dataset.theme,
        };
      }).pipe(Effect.provide(layer)),
    );

    expect(modes).toEqual({
      first: 'light',
      second: 'dark',
      third: 'light',
      attr: 'light',
    });
  });
});
