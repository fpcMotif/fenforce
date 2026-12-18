import './styles/base.css';

import { Effect, Layer } from 'effect';
import { BrowserHost } from 'effect/ui/html';

import { FenforceApp } from './components/App.ts';
import { renderRootErrorFallback } from './components/ErrorFallback.ts';
import { makeAppBrowserRouterLayer } from './router/routes.ts';
import { makeConvexClientLayer } from './services/ConvexClientService.ts';
import { makeLinguiLayer } from './services/LinguiService.ts';
import { makeThemeModeLayer } from './services/ThemeModeService.ts';
import type { SupportedLocale, ThemeMode } from './services/types.ts';

const SUPPORTED_LOCALES = new Set<SupportedLocale>([
  'en',
  'zh-CN',
  'zh-TW',
  'pseudo-en',
  'ar-SA',
  'he-IL',
]);

const readQueryParam = (name: string): string | null =>
  new URLSearchParams(window.location.search).get(name);

const readInitialLocale = (): SupportedLocale => {
  const param = readQueryParam('locale') as SupportedLocale | null;
  if (param && SUPPORTED_LOCALES.has(param)) {
    return param;
  }
  return 'en';
};

const readInitialTheme = (): ThemeMode =>
  readQueryParam('theme') === 'dark' ? 'dark' : 'light';

const readInitialAuthStatus = () =>
  readQueryParam('auth') === 'signed-out'
    ? ('unauthenticated' as const)
    : ('active' as const);

const readConvexUrl = (): string =>
  import.meta.env.VITE_FENFORCE_CONVEX_URL ??
  'https://upbeat-mandrill-971.convex.cloud';

const readMountContainer = (): Element =>
  document.getElementById('root') ?? document.body;

const readInitialPath = (): string =>
  window.location.pathname || '/objects/companies';

const mountApp = (): void => {
  const initialLocale = readInitialLocale();
  const initialTheme = readInitialTheme();

  const servicesLayer = Layer.mergeAll(
    makeConvexClientLayer(readConvexUrl()),
    makeAppBrowserRouterLayer(window),
    makeLinguiLayer(initialLocale),
    makeThemeModeLayer(initialTheme, document),
  );

  const appLayer = BrowserHost.mount(
    FenforceApp,
    {
      initialPath: readInitialPath(),
      initialAuthStatus: readInitialAuthStatus(),
      initialLocale,
      initialTheme,
    },
    readMountContainer(),
    {
      fallback: (_failure, h) => renderRootErrorFallback(h),
    },
  ).pipe(Layer.provideMerge(servicesLayer));

  Effect.runFork(Layer.launch(appLayer));
};

mountApp();
