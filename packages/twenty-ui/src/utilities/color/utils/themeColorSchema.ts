import { enum as zEnum } from 'zod';

import { type ThemeColor, MAIN_COLOR_NAMES } from '@ui/theme';

export const themeColorSchema = zEnum(
  MAIN_COLOR_NAMES as [ThemeColor, ...ThemeColor[]],
);
