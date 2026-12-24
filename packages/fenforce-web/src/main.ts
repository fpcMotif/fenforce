import './theme/base.css';
import { Router } from '@effect/ui';
import { BrowserHost, BrowserRouter } from '@effect/ui/html';
import { Effect, Layer } from 'effect';
import { App, AppCommandsLayer } from './app.ts';
import { LinguiService } from './i18n/lingui-service.ts';
import { AppRoute } from './routes.ts';
import { AccountActivityService } from './services/account-activity-service.ts';
import { AccountService } from './services/account-service.ts';
import { AccountViewService } from './services/account-view-service.ts';
import { AttemptStorage } from './services/attempt-storage.ts';
import { AuthSessionService } from './services/auth-session-service.ts';
import { ContactActivityService } from './services/contact-activity-service.ts';
import { ContactService } from './services/contact-service.ts';
import { ConvexClientService } from './services/convex-client-service.ts';
import { ThemeModeService } from './services/theme-mode-service.ts';
import { WorkspaceService } from './services/workspace-service.ts';

if (import.meta.env.DEV) {
  void import('virtual:stylex:css-only');
}

const convexUrl = import.meta.env.VITE_FENFORCE_CONVEX_URL;

const coreLayer = Layer.mergeAll(
  ConvexClientService.layerBrowser(convexUrl),
  AttemptStorage.layerBrowser,
  LinguiService.layer,
  ThemeModeService.layerBrowser,
  BrowserRouter.layer({ routes: AppRoute }),
);

const serviceLayer = Layer.mergeAll(
  AuthSessionService.layerLive,
  WorkspaceService.layerLive,
  AccountService.layerLive,
  AccountViewService.layerLive,
  AccountActivityService.layerLive,
  ContactService.layerLive,
  ContactActivityService.layerLive,
).pipe(Layer.provideMerge(coreLayer));

const runtimeLayer = AppCommandsLayer.pipe(Layer.provideMerge(serviceLayer));

const mountApp = async (): Promise<void> => {
  const container = document.querySelector('#app');

  if (container === null) {
    throw new Error('Missing #app root element.');
  }

  const baseMounted = BrowserHost.mount(
    App,
    Router.props(AppRoute),
    container,
  ).pipe(Layer.provide(runtimeLayer));

  if (import.meta.env.DEV) {
    const { DevTools } = await import('@effect/ui-devtools');

    const devMounted = baseMounted.pipe(
      Layer.provide(DevTools.layer({ position: 'BottomRight' })),
    );

    Effect.runFork(Layer.launch(devMounted));

    return;
  }

  Effect.runFork(Layer.launch(baseMounted));
};

void mountApp();
