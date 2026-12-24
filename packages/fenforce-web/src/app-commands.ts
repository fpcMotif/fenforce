import { Command, Component } from '@effect/ui';
import { Effect, Layer } from 'effect';
import { SupportedLocaleSchema } from './domain/locale.ts';
import { ThemeModeSchema } from './domain/theme.ts';
import { LinguiService } from './i18n/lingui-service.ts';
import { ThemeModeService } from './services/theme-mode-service.ts';

export class SetLocaleCommand extends Command.Service<SetLocaleCommand>()(
  'fenforce-web/SetLocale',
  {
    args: { locale: SupportedLocaleSchema },
    success: Component.Noop,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLocaleLayer() {
      const lingui = yield* LinguiService;

      return ({ locale }) => lingui.activate(locale);
    }),
  );
}

export class SetThemeModeCommand extends Command.Service<SetThemeModeCommand>()(
  'fenforce-web/SetThemeMode',
  {
    args: { mode: ThemeModeSchema },
    success: Component.Noop,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildThemeLayer() {
      const themeMode = yield* ThemeModeService;

      return ({ mode }) => themeMode.setMode(mode);
    }),
  );
}

export const AppPreferenceCommandsLayer = Layer.mergeAll(
  SetLocaleCommand.layer,
  SetThemeModeCommand.layer,
);
