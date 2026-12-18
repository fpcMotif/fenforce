import * as stylex from '@stylexjs/stylex';

import type { ThemeMode } from '../services/types.ts';
import { darkTheme, lightTheme } from './tokens.stylex.ts';

type StylexPropsResult = {
  readonly className?: string | undefined;
};

export const cls = (result: StylexPropsResult): string =>
  result.className ?? '';

export const getThemeClassName = (mode: ThemeMode): string =>
  mode === 'dark'
    ? cls(stylex.props(darkTheme))
    : cls(stylex.props(lightTheme));
