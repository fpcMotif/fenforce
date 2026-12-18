import path from 'node:path';
import { defineConfig } from 'vitest/config';

const FIXTURE_NODE_PATHS = [
  path.resolve(__dirname, 'node_modules'),
  path.resolve(__dirname, '../twenty-front-component-renderer/node_modules'),
  ...(process.env.TWENTY_SDK_ESBUILD_NODE_PATHS
    ? [process.env.TWENTY_SDK_ESBUILD_NODE_PATHS]
    : []),
].join(path.delimiter);

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'twenty-sdk-unit',
    environment: 'node',
    env: {
      TWENTY_SDK_ESBUILD_NODE_PATHS: FIXTURE_NODE_PATHS,
    },
    include: [
      'src/**/__tests__/**/*.{test,spec}.{ts,tsx}',
      'src/**/*.{test,spec}.{ts,tsx}',
    ],
    exclude: [
      '**/node_modules/**',
      '**/.git/**',
      '**/__e2e__/**',
      '**/__integration__/**',
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/cli/cli.ts'],
      thresholds: {
        statements: 1,
        lines: 1,
        functions: 1,
      },
    },
    globals: true,
  },
});
