import { Context, Effect, Layer } from 'effect';

import type { ThemeMode } from './types.ts';

type ThemeModeShape = {
  readonly getMode: () => ThemeMode;
  readonly setMode: (mode: ThemeMode) => Effect.Effect<ThemeMode>;
  readonly toggle: () => Effect.Effect<ThemeMode>;
  readonly subscribe: (listener: (mode: ThemeMode) => void) => () => void;
};

export class ThemeModeService extends Context.Service<
  ThemeModeService,
  ThemeModeShape
>()('fenforce/ThemeModeService') {}

const syncDocumentTheme = (mode: ThemeMode, doc?: Document): void => {
  if (!doc?.documentElement) {
    return;
  }
  doc.documentElement.dataset.theme = mode;
  doc.documentElement.style.colorScheme = mode;
};

const createThemeModeStore = (
  initialMode: ThemeMode = 'light',
  doc?: Document,
): ThemeModeShape => {
  let mode: ThemeMode = initialMode;
  const listeners = new Set<(next: ThemeMode) => void>();
  syncDocumentTheme(mode, doc);

  const applyMode = (nextMode: ThemeMode): Effect.Effect<ThemeMode> =>
    Effect.sync(() => {
      mode = nextMode;
      syncDocumentTheme(mode, doc);
      for (const listener of listeners) {
        listener(mode);
      }
      return mode;
    });

  return {
    getMode: () => mode,
    setMode: applyMode,
    toggle: () => applyMode(mode === 'light' ? 'dark' : 'light'),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export const makeThemeModeLayer = (
  initialMode: ThemeMode = 'light',
  doc?: Document,
): Layer.Layer<ThemeModeService> =>
  Layer.succeed(ThemeModeService, createThemeModeStore(initialMode, doc));
