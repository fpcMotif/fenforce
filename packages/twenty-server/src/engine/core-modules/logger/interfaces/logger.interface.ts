import { type LogLevel } from '@nestjs/common';

export type TwentyLogLevel = LogLevel | 'performance';

export const LoggerDriverType = {
  CONSOLE: 'CONSOLE',
} as const;

export type LoggerDriverType =
  (typeof LoggerDriverType)[keyof typeof LoggerDriverType];

export interface ConsoleDriverFactoryOptions {
  type: typeof LoggerDriverType.CONSOLE;
  logLevels?: TwentyLogLevel[];
}

export type LoggerModuleOptions = ConsoleDriverFactoryOptions;
