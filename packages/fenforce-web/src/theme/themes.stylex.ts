import * as stylex from '@stylexjs/stylex';
import { tokens } from './tokens.stylex.ts';

export const darkTheme = stylex.createTheme(tokens, {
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
  shadowDialog: '0 24px 54px rgba(0, 0, 0, 0.6)',
});

export const compactDensity = stylex.createTheme(tokens, {
  spaceSm: '6px',
  spaceMd: '10px',
  spaceRowY: '4px',
  spaceRowX: '8px',
  controlHeight: '28px',
  tableCellY: '6px',
});
