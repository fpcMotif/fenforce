import path from 'node:path';
import type { UserConfig } from 'vite';
import { defineConfig } from 'vite';
import { createStylexPlugin } from './stylex.config.ts';

export default defineConfig((): UserConfig => {
  const convexUrl =
    process.env.VITE_FENFORCE_CONVEX_URL ??
    process.env.REACT_APP_FENFORCE_CONVEX_URL ??
    'https://upbeat-mandrill-971.convex.cloud';

  return {
    publicDir: false,
    envDir: false,
    envPrefix: ['VITE_FENFORCE_', 'REACT_APP_FENFORCE_'],
    define: {
      'import.meta.env.VITE_FENFORCE_CONVEX_URL': JSON.stringify(convexUrl),
    },
    plugins: [createStylexPlugin(path.resolve(import.meta.dirname))],
    build: {
      outDir: path.resolve(import.meta.dirname, 'dist'),
      emptyOutDir: true,
      manifest: true,
      target: 'chrome120',
    },
    server: {
      host: '127.0.0.1',
    },
  };
});
