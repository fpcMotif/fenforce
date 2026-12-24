import { describe, expect, it } from 'bun:test';
import { contrastRatio, resolveTheme } from './theme.ts';

describe('Theme domain', () => {
  it('resolves explicit and system color schemes', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('computes WCAG 2.1 contrast ratios accurately', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 1);
  });
});
