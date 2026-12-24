import { Effect } from 'effect';
import { describe, expect, it } from 'bun:test';
import type { SupportedLocale } from '../domain/locale.ts';
import { SUPPORTED_LOCALES } from '../domain/locale.ts';
import { LinguiService } from './lingui-service.ts';
import type { MessageKey } from './messages.ts';
import { MESSAGE_KEYS } from './messages.ts';

const verifyLocaleCatalog = (localeCode: SupportedLocale) =>
  Effect.gen(function* verifySingleLocale() {
    const i18n = yield* LinguiService;

    yield* i18n.activate(localeCode);

    for (const key of MESSAGE_KEYS) {
      const text = yield* i18n.translate(key);

      expect(text.length, `${localeCode}:${key}`).toBeGreaterThan(0);

      if (localeCode !== 'en' && key !== 'brand.name') {
        expect(text, `${localeCode}:${key}`).not.toBe(key);
      }
    }
  });

describe('LinguiService', () => {
  it('translates every required UI message across all six locales without empty values', async () => {
    const program = Effect.gen(function* checkAllLocales() {
      const i18n = yield* LinguiService;

      for (const locale of SUPPORTED_LOCALES) {
        yield* verifyLocaleCatalog(locale.code);
      }

      yield* i18n.activate('zh-CN');
      const zhCnSignIn = yield* i18n.translate('Sign in' satisfies MessageKey);

      yield* i18n.activate('zh-TW');
      const zhTwSignIn = yield* i18n.translate('Sign in' satisfies MessageKey);

      yield* i18n.activate('pseudo-en');

      const pseudoSignIn = yield* i18n.translate(
        'Sign in' satisfies MessageKey,
      );

      yield* i18n.activate('ar-SA');
      const arSignIn = yield* i18n.translate('Sign in' satisfies MessageKey);

      expect(zhCnSignIn).not.toBe('Sign in');
      expect(zhTwSignIn).not.toBe('Sign in');
      expect(pseudoSignIn).not.toBe('Sign in');
      expect(arSignIn).not.toBe('Sign in');
    }).pipe(Effect.provide(LinguiService.layer));

    await Effect.runPromise(program);
  });
});
