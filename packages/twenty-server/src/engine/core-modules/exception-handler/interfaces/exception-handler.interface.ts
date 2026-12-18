import { type Router } from 'express';

export const ExceptionHandlerDriver = {
  SENTRY: 'SENTRY',
  CONSOLE: 'CONSOLE',
} as const;

export type ExceptionHandlerDriver =
  (typeof ExceptionHandlerDriver)[keyof typeof ExceptionHandlerDriver];

export interface ExceptionHandlerSentryDriverFactoryOptions {
  type: typeof ExceptionHandlerDriver.SENTRY;
  options: {
    environment?: string;
    release?: string;
    dsn: string;
    serverInstance?: Router;
    debug?: boolean;
  };
}

export interface ExceptionHandlerDriverFactoryOptions {
  type: typeof ExceptionHandlerDriver.CONSOLE;
}

export type ExceptionHandlerModuleOptions =
  | ExceptionHandlerSentryDriverFactoryOptions
  | ExceptionHandlerDriverFactoryOptions;
