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
    name: 'twenty-sdk-integration',
    environment: 'node',
    env: {
      TWENTY_SDK_ESBUILD_NODE_PATHS: FIXTURE_NODE_PATHS,
    },
    include: ['src/**/__integration__/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/.git/**'],
    globals: true,
    diff: {
      truncateThreshold: 0,
    },
    fileParallelism: false,
    setupFiles: ['src/cli/__tests__/integration/utils/setup-app-dev-mocks.ts'],
  },
});
