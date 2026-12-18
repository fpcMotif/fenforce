import { type CollectedTokenLeaf } from '../../types/CollectedTokenLeaf';
import { buildStylexTokens } from '../buildStylexTokens';
import { pathToVarName } from '../pathToVarName';

const createLeaf = (path: string[], light: string): CollectedTokenLeaf => ({
  path,
  varName: pathToVarName(path),
  light,
  dark: light,
});

describe('buildStylexTokens', () => {
  it('emits a deterministic defineVars contract aligned with --t-* custom properties', () => {
    const leaves = [
      createLeaf(['background', 'primary'], '#ffffff'),
      createLeaf(['font', 'color', 'primary'], '#333333'),
    ];

    const output = buildStylexTokens(leaves);

    expect(output).toContain("import * as stylex from '@stylexjs/stylex';");
    expect(output).toContain('export const themeTokens = stylex.defineVars({');
    expect(output).toContain("  '--t-background-primary': null,");
    expect(output).toContain("  '--t-font-color-primary': null,");
    expect(buildStylexTokens(leaves)).toBe(output);
  });
});
