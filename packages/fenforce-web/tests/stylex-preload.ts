import path from 'node:path';
import { isFunction, isString } from '@sniptt/guards';
import { unpluginFactory } from '@stylexjs/unplugin';
import { Function as Fn } from 'effect';
import { createStylexOptions } from '../stylex.config.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

const plugin = unpluginFactory(
  {
    ...createStylexOptions(ROOT_DIR),
    dev: true,
    runtimeInjection: false,
    useCSSLayers: true,
    treeshakeCompensation: false,
  },
  { framework: 'rollup' },
);

const noopWatchFiles = (): string[] => [];

const noopParse = () => ({ type: 'Program', start: 0, end: 0 });

const failPlugin = (msg: string | { readonly message: string }): void => {
  throw new Error(isString(msg) ? msg : msg.message);
};

const pluginContext = {
  addWatchFile: Fn.constVoid,
  emitFile: Fn.constVoid,
  getWatchFiles: noopWatchFiles,
  parse: noopParse,
  error: failPlugin,
  warn: Fn.constVoid,
};

if (plugin.buildStart !== undefined) {
  await plugin.buildStart.call(pluginContext);
}

const transformHook = plugin.transform;

const runTransform = async (
  code: string,
  filePath: string,
): Promise<string> => {
  if (transformHook === undefined) {
    return code;
  }

  const handler = isFunction(transformHook)
    ? transformHook
    : transformHook.handler;

  const result = await handler.call(pluginContext, code, filePath);

  if (result === null || result === undefined) {
    return code;
  }

  if (isString(result)) {
    return result;
  }

  return 'code' in result ? result.code : code;
};

Bun.plugin({
  name: 'stylex-test-transform',
  setup(build) {
    build.onLoad({ filter: /\/src\/.*\.ts$/u }, async (args) => {
      const code = await Bun.file(args.path).text();

      if (!code.includes('@stylexjs/stylex')) {
        return { contents: code, loader: 'ts' };
      }

      const nextCode = await runTransform(code, args.path);

      return { contents: nextCode, loader: 'ts' };
    });
  },
});
