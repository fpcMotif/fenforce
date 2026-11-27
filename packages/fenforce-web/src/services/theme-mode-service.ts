import { Context, Effect, Layer, PubSub, Stream } from 'effect';
import type { ResolvedTheme, ThemeMode } from '../domain/theme.ts';
import { resolveTheme } from '../domain/theme.ts';

type ThemeModeOperations = {
  readonly currentMode: Effect.Effect<ThemeMode>;
  readonly resolvedTheme: Effect.Effect<ResolvedTheme>;
  readonly setMode: (mode: ThemeMode) => Effect.Effect<void>;
  readonly changes: Stream.Stream<ResolvedTheme>;
};

const detectPrefersDark = (): boolean => {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
};

export class ThemeModeService extends Context.Service<
  ThemeModeService,
  ThemeModeOperations
>()('fenforce-web/ThemeModeService') {
  static readonly makeLayer = (
    initialMode: ThemeMode = 'light',
    initialPrefersDark = false,
  ): Layer.Layer<ThemeModeService> =>
    Layer.effect(
      ThemeModeService,
      Effect.gen(function* buildThemeMode() {
        let mode: ThemeMode = initialMode;
        const prefersDark = initialPrefersDark;
        const pubsub = yield* PubSub.unbounded<ResolvedTheme>();

        return {
          currentMode: Effect.sync(() => mode),
          resolvedTheme: Effect.sync(() => resolveTheme(mode, prefersDark)),
          setMode: (nextMode) =>
            Effect.gen(function* updateMode() {
              mode = nextMode;
              yield* PubSub.publish(pubsub, resolveTheme(mode, prefersDark));
            }),
          changes: Stream.fromPubSub(pubsub),
        };
      }),
    );

  static readonly layerBrowser: Layer.Layer<ThemeModeService> = Layer.unwrap(
    Effect.sync(() =>
      ThemeModeService.makeLayer('system', detectPrefersDark()),
    ),
  );

  static readonly layerMemory: Layer.Layer<ThemeModeService> =
    ThemeModeService.makeLayer('light', false);
}
