import path from 'node:path';
import type { UserOptions } from '@stylexjs/unplugin';
import stylex from '@stylexjs/unplugin/vite';
import browserslist from 'browserslist';
import { browserslistToTargets } from 'lightningcss';
import type { PluginOption } from 'vite';

export const createStylexOptions = (rootDir: string): Partial<UserOptions> => ({
  unstable_moduleResolution: {
    type: 'commonJS',
    rootDir,
  },
  aliases: {
    '#domain/*': [path.resolve(rootDir, 'src/domain/*')],
    '#services/*': [path.resolve(rootDir, 'src/services/*')],
    '#i18n/*': [path.resolve(rootDir, 'src/i18n/*')],
    '#theme/*': [path.resolve(rootDir, 'src/theme/*')],
    '#kit/*': [path.resolve(rootDir, 'src/kit/*')],
    '#auth/*': [path.resolve(rootDir, 'src/auth/*')],
    '#workspace/*': [path.resolve(rootDir, 'src/workspace/*')],
    '#pages/*': [path.resolve(rootDir, 'src/pages/*')],
  },
  lightningcssOptions: {
    targets: browserslistToTargets(browserslist('chrome >= 120')),
  },
  devMode: 'css-only',
});

export const createStylexPlugin = (rootDir: string): PluginOption =>
  stylex(createStylexOptions(rootDir));
