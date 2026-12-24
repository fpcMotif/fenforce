export type ThemePalette = {
  readonly bg: string;
  readonly surface: string;
  readonly surfaceSubtle: string;
  readonly surfaceHover: string;
  readonly text: string;
  readonly textMuted: string;
  readonly borderSubtle: string;
  readonly borderStrong: string;
  readonly focusRing: string;
  readonly accent: string;
  readonly accentHover: string;
  readonly accentText: string;
  readonly accentContrast: string;
  readonly dangerBg: string;
  readonly dangerBorder: string;
  readonly dangerText: string;
  readonly warningBg: string;
  readonly warningBorder: string;
  readonly warningText: string;
  readonly successBg: string;
  readonly successBorder: string;
  readonly successText: string;
};

export const LIGHT_PALETTE: ThemePalette = {
  bg: '#f8f9fb',
  surface: '#ffffff',
  surfaceSubtle: '#f1f4f9',
  surfaceHover: '#e8edf5',
  text: '#111827',
  textMuted: '#4b5563',
  borderSubtle: '#dce3ed',
  borderStrong: '#6b7280',
  focusRing: '#1d4ed8',
  accent: '#1d4ed8',
  accentHover: '#1e40af',
  accentText: '#1d4ed8',
  accentContrast: '#ffffff',
  dangerBg: '#fef2f2',
  dangerBorder: '#dc2626',
  dangerText: '#b91c1c',
  warningBg: '#fffbeb',
  warningBorder: '#d97706',
  warningText: '#92400e',
  successBg: '#f0fdf4',
  successBorder: '#16a34a',
  successText: '#166534',
};

export const DARK_PALETTE: ThemePalette = {
  bg: '#0d1017',
  surface: '#141923',
  surfaceSubtle: '#1c2331',
  surfaceHover: '#242d3f',
  text: '#f3f4f6',
  textMuted: '#a6b0c3',
  borderSubtle: '#293347',
  borderStrong: '#708099',
  focusRing: '#60a5fa',
  accent: '#60a5fa',
  accentHover: '#93c5fd',
  accentText: '#93c5fd',
  accentContrast: '#090d16',
  dangerBg: '#2c1215',
  dangerBorder: '#f87171',
  dangerText: '#fca5a5',
  warningBg: '#291d09',
  warningBorder: '#f59e0b',
  warningText: '#fcd34d',
  successBg: '#0c2416',
  successBorder: '#4ade80',
  successText: '#86efac',
};
