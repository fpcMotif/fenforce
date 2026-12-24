import { defineConfig } from 'oxlint';
import antiSlop from 'ultracite/oxlint/anti-slop';
import core from 'ultracite/oxlint/core';

const coreWithoutJsdoc = {
  ...core,
  plugins: (core.plugins ?? []).filter((plugin) => plugin !== 'jsdoc'),
  rules: Object.fromEntries(
    Object.entries(core.rules ?? {}).filter(
      ([name]) => !name.startsWith('jsdoc/'),
    ),
  ),
};

export default defineConfig({
  extends: [coreWithoutJsdoc, antiSlop],
  options: { typeAware: true },
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    'env.d.ts',
    'dist/**',
    '.fallow/**',
    'test-results/**',
    'src/i18n/catalogs/**',
  ],
  jsPlugins: ['oxlint-plugin-complexity'],
  rules: {
    'typescript/consistent-type-definitions': ['error', 'type'],
    'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
    'max-classes-per-file': ['error', 2],
    'sort-keys': 'off',
    'require-await': 'off',
    complexity: ['error', { max: 10, variant: 'modified' }],
    'complexity/complexity': ['error', { cognitive: 10 }],
  },
  overrides: [
    { files: ['scripts/**/*.ts'], rules: { 'no-await-in-loop': 'off' } },
  ],
});
