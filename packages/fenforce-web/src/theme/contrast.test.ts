import { describe, expect, it } from 'bun:test';
import { contrastRatio } from '#domain/theme';
import type { ThemePalette } from '#theme/palette';
import { DARK_PALETTE, LIGHT_PALETTE } from '#theme/palette';
import { compactDensity, darkTheme } from '#theme/themes.stylex';
import { tokens } from '#theme/tokens.stylex';

type ContrastCheck = {
  readonly label: string;
  readonly fg: (palette: ThemePalette) => string;
  readonly bg: (palette: ThemePalette) => string;
  readonly minimum: number;
};

const TEXT_CHECKS: readonly ContrastCheck[] = [
  { label: 'text on bg', fg: (p) => p.text, bg: (p) => p.bg, minimum: 4.5 },
  {
    label: 'text on surface',
    fg: (p) => p.text,
    bg: (p) => p.surface,
    minimum: 4.5,
  },
  {
    label: 'text on surfaceSubtle',
    fg: (p) => p.text,
    bg: (p) => p.surfaceSubtle,
    minimum: 4.5,
  },
  {
    label: 'textMuted on bg',
    fg: (p) => p.textMuted,
    bg: (p) => p.bg,
    minimum: 4.5,
  },
  {
    label: 'textMuted on surface',
    fg: (p) => p.textMuted,
    bg: (p) => p.surface,
    minimum: 4.5,
  },
  {
    label: 'textMuted on surfaceSubtle',
    fg: (p) => p.textMuted,
    bg: (p) => p.surfaceSubtle,
    minimum: 4.5,
  },
  {
    label: 'accentText on surface',
    fg: (p) => p.accentText,
    bg: (p) => p.surface,
    minimum: 4.5,
  },
  {
    label: 'accentContrast on accent',
    fg: (p) => p.accentContrast,
    bg: (p) => p.accent,
    minimum: 4.5,
  },
  {
    label: 'dangerText on dangerBg',
    fg: (p) => p.dangerText,
    bg: (p) => p.dangerBg,
    minimum: 4.5,
  },
  {
    label: 'warningText on warningBg',
    fg: (p) => p.warningText,
    bg: (p) => p.warningBg,
    minimum: 4.5,
  },
  {
    label: 'successText on successBg',
    fg: (p) => p.successText,
    bg: (p) => p.successBg,
    minimum: 4.5,
  },
  {
    label: 'borderStrong on surface (non-text UI)',
    fg: (p) => p.borderStrong,
    bg: (p) => p.surface,
    minimum: 3,
  },
  {
    label: 'focusRing on surface (non-text UI)',
    fg: (p) => p.focusRing,
    bg: (p) => p.surface,
    minimum: 3,
  },
];

const assertPaletteContrast = (palette: ThemePalette): void => {
  for (const check of TEXT_CHECKS) {
    const ratio = contrastRatio(check.fg(palette), check.bg(palette));
    expect(ratio, check.label).toBeGreaterThanOrEqual(check.minimum);
  }
};

describe('Theme palette & StyleX tokens', () => {
  it('passes WCAG AA contrast ratios for light palette', () => {
    assertPaletteContrast(LIGHT_PALETTE);
  });

  it('passes WCAG AA contrast ratios for dark palette', () => {
    assertPaletteContrast(DARK_PALETTE);
  });

  it('exposes matching keys across light and dark palettes and StyleX themes', () => {
    expect(Object.keys(LIGHT_PALETTE)).toEqual(Object.keys(DARK_PALETTE));
    expect(tokens.bg).toBeDefined();
    expect(tokens.spaceRowY).toBeDefined();
    expect(darkTheme).toBeDefined();
    expect(compactDensity).toBeDefined();
  });
});
