import stylex from '@stylexjs/unplugin';
import path from 'node:path';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  plugins: [
    stylex.vite({
      dev: false,
      useCSSLayers: false,
      unstable_moduleResolution: {
        type: 'commonJS',
        rootDir: import.meta.dirname,
      },
    }),
  ],
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist'),
    assetsDir: 'fenforce-assets',
    emptyOutDir: true,
    manifest: true,
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
  },
  test: {
    environment: 'happy-dom',
    include: ['src/__tests__/**/*.test.ts'],
  },
});
