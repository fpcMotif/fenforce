// traits-ignore-file reserve-early-returns-for-guards: oxlint no-else-return forbids explicit else after return.
import { Schema } from 'effect';

export const ThemeModeSchema = Schema.Literals(['light', 'dark', 'system']);

export type ThemeMode = typeof ThemeModeSchema.Type;

export const ResolvedThemeSchema = Schema.Literals(['light', 'dark']);

export type ResolvedTheme = typeof ResolvedThemeSchema.Type;

export const DensityModeSchema = Schema.Literals(['comfortable', 'compact']);

export type DensityMode = typeof DensityModeSchema.Type;

export const resolveTheme = (
  mode: ThemeMode,
  prefersDark: boolean,
): ResolvedTheme => {
  if (mode === 'system') {
    return prefersDark ? 'dark' : 'light';
  }

  return mode;
};

type RgbTuple = readonly [number, number, number];

const parseHexColor = (hex: string): RgbTuple => {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const red = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const green = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(clean.slice(4, 6), 16) / 255;

  return [red, green, blue];
};

const linearizeChannel = (channel: number): number =>
  channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const relativeLuminance = (hex: string): number => {
  const [red, green, blue] = parseHexColor(hex);

  return (
    0.2126 * linearizeChannel(red) +
    0.7152 * linearizeChannel(green) +
    0.0722 * linearizeChannel(blue)
  );
};

export const contrastRatio = (hexA: string, hexB: string): number => {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const brighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);

  return (brighter + 0.05) / (darker + 0.05);
};
