import { describe, expect, it } from 'bun:test';
import {
  ACCOUNT_PROOF_ROWS,
  App,
  AppCommandsLayer,
  AppRoute,
  AttemptStorage,
  AuthSessionService,
  ConvexClientService,
  LinguiService,
  ThemeModeService,
  WorkspaceService,
} from '../index.ts';

describe('fenforce-web package entry point', () => {
  it('re-exports public app, route, domain, and service modules cleanly', () => {
    expect(App).toBeDefined();
    expect(AppCommandsLayer).toBeDefined();
    expect(AppRoute).toBeDefined();
    expect(AttemptStorage).toBeDefined();
    expect(AuthSessionService).toBeDefined();
    expect(ConvexClientService).toBeDefined();
    expect(LinguiService).toBeDefined();
    expect(ThemeModeService).toBeDefined();
    expect(WorkspaceService).toBeDefined();
    expect(ACCOUNT_PROOF_ROWS.length).toBeGreaterThan(0);
  });
});
