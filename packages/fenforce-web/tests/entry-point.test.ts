import { describe, expect, it } from 'bun:test';
import {
  AccountPicker,
  AccountService,
  AccountViewService,
  App,
  AppCommandsLayer,
  AppRoute,
  AttemptStorage,
  AuthSessionService,
  CompaniesPage,
  CompanyForm,
  ConvexClientService,
  LinguiService,
  ListSearchForm,
  ThemeModeService,
  validateAccountName,
  validateAccountViewName,
  WorkspaceService,
} from '../index.ts';

describe('fenforce-web package entry point', () => {
  it('re-exports public app, route, component, domain, and service modules cleanly', () => {
    expect(App).toBeDefined();
    expect(AppCommandsLayer).toBeDefined();
    expect(AppRoute).toBeDefined();
    expect(AccountPicker).toBeDefined();
    expect(CompanyForm).toBeDefined();
    expect(ListSearchForm).toBeDefined();
    expect(CompaniesPage).toBeDefined();
    expect(AccountService).toBeDefined();
    expect(AccountViewService).toBeDefined();
    expect(AttemptStorage).toBeDefined();
    expect(AuthSessionService).toBeDefined();
    expect(ConvexClientService).toBeDefined();
    expect(LinguiService).toBeDefined();
    expect(ThemeModeService).toBeDefined();
    expect(WorkspaceService).toBeDefined();
    expect(validateAccountName('Acme')._tag).toBe('Some');
    expect(validateAccountViewName('My view')._tag).toBe('Some');
  });
});
