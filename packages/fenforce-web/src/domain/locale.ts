import { Schema } from 'effect';

export const SupportedLocaleSchema = Schema.Literals([
  'en',
  'zh-CN',
  'zh-TW',
  'pseudo-en',
  'ar-SA',
  'he-IL',
]);

export type SupportedLocale = typeof SupportedLocaleSchema.Type;

const TextDirectionSchema = Schema.Literals(['ltr', 'rtl']);

export type TextDirection = typeof TextDirectionSchema.Type;

export type LocaleDescriptor = {
  readonly code: SupportedLocale;
  readonly label: string;
  readonly direction: TextDirection;
};

export const SUPPORTED_LOCALES: readonly LocaleDescriptor[] = [
  { code: 'en', label: 'English', direction: 'ltr' },
  { code: 'zh-CN', label: '简体中文 (zh-CN)', direction: 'ltr' },
  { code: 'zh-TW', label: '繁體中文 (zh-TW)', direction: 'ltr' },
  { code: 'pseudo-en', label: 'Pseudo-English', direction: 'ltr' },
  { code: 'ar-SA', label: 'العربية (ar-SA)', direction: 'rtl' },
  { code: 'he-IL', label: 'עברית (he-IL)', direction: 'rtl' },
];

const RIGHT_TO_LEFT_LANGUAGES = new Set([
  'ar',
  'dv',
  'fa',
  'he',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
]);

export const getLocaleTextDirection = (locale: string): TextDirection => {
  const language = locale.split('-')[0] ?? '';

  return RIGHT_TO_LEFT_LANGUAGES.has(language) ? 'rtl' : 'ltr';
};

export const isSupportedLocale = (value: string): value is SupportedLocale =>
  SUPPORTED_LOCALES.some((entry) => entry.code === value);

export type FormatPreferences = {
  readonly numberLocale: string;
  readonly timeZone: string;
  readonly currency: string;
  readonly dateStyle: 'short' | 'medium';
};

export const DEFAULT_FORMAT_PREFERENCES: FormatPreferences = {
  numberLocale: 'en-US',
  timeZone: 'UTC',
  currency: 'USD',
  dateStyle: 'medium',
};

export const formatCurrencyAmount = (
  amount: number,
  preferences: FormatPreferences,
): string =>
  new Intl.NumberFormat(preferences.numberLocale, {
    style: 'currency',
    currency: preferences.currency,
    maximumFractionDigits: 0,
  }).format(amount);

export const formatIsoDate = (
  value: Date,
  preferences: FormatPreferences,
): string =>
  new Intl.DateTimeFormat(preferences.numberLocale, {
    dateStyle: preferences.dateStyle,
    timeZone: preferences.timeZone,
  }).format(value);
