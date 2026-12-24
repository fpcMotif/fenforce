import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_FORMAT_PREFERENCES,
  formatCurrencyAmount,
  formatIsoDate,
  getLocaleTextDirection,
  SUPPORTED_LOCALES,
} from './locale.ts';

describe('Locale domain', () => {
  it('keeps supported locales including English, both Chinese variants, pseudo, and RTL', () => {
    expect(SUPPORTED_LOCALES.map((entry) => entry.code)).toEqual([
      'en',
      'zh-CN',
      'zh-TW',
      'pseudo-en',
      'ar-SA',
      'he-IL',
    ]);
  });

  it('maps RTL languages to rtl and LTR languages to ltr', () => {
    expect(getLocaleTextDirection('en')).toBe('ltr');
    expect(getLocaleTextDirection('zh-CN')).toBe('ltr');
    expect(getLocaleTextDirection('zh-TW')).toBe('ltr');
    expect(getLocaleTextDirection('pseudo-en')).toBe('ltr');
    expect(getLocaleTextDirection('ar-SA')).toBe('rtl');
    expect(getLocaleTextDirection('he-IL')).toBe('rtl');
  });

  it('formats currency and dates from FormatPreferences independently of interface language', () => {
    const sampleDate = new Date('2026-10-15T12:00:00Z');

    const enFormatted = formatCurrencyAmount(
      12_500,
      DEFAULT_FORMAT_PREFERENCES,
    );

    const dateFormatted = formatIsoDate(sampleDate, DEFAULT_FORMAT_PREFERENCES);

    expect(enFormatted).toContain('12,500');
    expect(dateFormatted).toContain('2026');
  });
});
