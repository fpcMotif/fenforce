import { Effect } from 'effect';
import { BrowserHost, HtmlServer } from 'effect/ui/html';
import { describe, expect, it } from 'vitest';

import { FenforceApp } from '../components/App.ts';
import { filterCompanies } from '../components/CompaniesPage.ts';
import { AppMessage, DEFAULT_SEED_COMPANIES } from '../components/model.ts';

describe('/objects/companies StyleX & Effect UI proof surface', () => {
  it('renders Sign-in gate, Session gate, and Workspace creation gate cleanly', async () => {
    const signInHtml = await Effect.runPromise(
      HtmlServer.renderToHtml(FenforceApp, {
        initialAuthStatus: 'unauthenticated',
      }),
    );
    expect(signInHtml.html).toContain('Continue with Employee SSO');
    expect(signInHtml.html).toContain('Sign in');

    const sessionEndedHtml = await Effect.runPromise(
      HtmlServer.renderToHtml(FenforceApp, {
        initialAuthStatus: 'ended',
      }),
    );
    expect(sessionEndedHtml.html).toContain('role="alert"');
    expect(sessionEndedHtml.html).toContain('Your session has ended');

    const workspaceCreateHtml = await Effect.runPromise(
      HtmlServer.renderToHtml(FenforceApp, {
        initialAuthStatus: 'active',
        initialWorkspaces: [],
      }),
    );
    expect(workspaceCreateHtml.html).toContain('Create your workspace');
    expect(workspaceCreateHtml.html).toContain('Manager');
    expect(workspaceCreateHtml.html).toContain('Seller');
    expect(workspaceCreateHtml.html).toContain('Admin');
  });

  it('renders /objects/companies with ARIA roles, light/dark themes, and RTL support', async () => {
    const light = await Effect.runPromise(
      HtmlServer.renderToHtml(FenforceApp, {
        initialAuthStatus: 'active',
        initialTheme: 'light',
        initialLocale: 'en',
      }),
    );
    expect(light.html).toContain('data-theme="light"');
    expect(light.html).toContain('dir="ltr"');
    expect(light.html).toContain('role="grid"');
    expect(light.html).toContain('role="search"');
    expect(light.html).toContain('role="switch"');
    expect(light.html).toContain('Northstar Logistics');

    const darkRtl = await Effect.runPromise(
      HtmlServer.renderToHtml(FenforceApp, {
        initialAuthStatus: 'active',
        initialTheme: 'dark',
        initialLocale: 'ar-SA',
      }),
    );
    expect(darkRtl.html).toContain('data-theme="dark"');
    expect(darkRtl.html).toContain('dir="rtl"');
    expect(darkRtl.html).toContain('الحسابات');
  });

  it('filters companies by query and owner', () => {
    expect(filterCompanies(DEFAULT_SEED_COMPANIES, 'north', '')).toHaveLength(
      1,
    );
    expect(filterCompanies(DEFAULT_SEED_COMPANIES, '', 'Mei Lin')).toHaveLength(
      2,
    );
    expect(
      filterCompanies(DEFAULT_SEED_COMPANIES, 'meridian', 'Mei Lin'),
    ).toHaveLength(0);
  });

  it('mounts in DOM, toggles dark mode, and opens/dismisses the Create Account dialog', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const root = yield* BrowserHost.mountEffect(
            FenforceApp,
            { initialAuthStatus: 'active', initialTheme: 'light' },
            container,
          );

          yield* Effect.sync(() => {
            root.send(AppMessage.ToggleTheme({ checked: true }));
          });
          yield* Effect.promise(() => Promise.resolve());
          expect(container.querySelector('[data-theme="dark"]')).not.toBeNull();

          yield* Effect.sync(() => {
            root.send(AppMessage.OpenCreateDialog());
          });
          yield* Effect.promise(() => Promise.resolve());
          const dialogPopup = container.querySelector('[role="dialog"]');
          expect(dialogPopup).not.toBeNull();
          expect(dialogPopup?.hasAttribute('aria-labelledby')).toBe(true);
          expect(dialogPopup?.hasAttribute('aria-describedby')).toBe(true);

          yield* Effect.sync(() => {
            document.dispatchEvent(
              new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
          });
          yield* Effect.promise(
            () => new Promise((resolve) => setTimeout(resolve, 20)),
          );
          const openDialogAfterEscape = container.querySelector(
            '[role="dialog"]:not([data-closed])',
          );
          expect(openDialogAfterEscape).toBeNull();
        }),
      ),
    );

    container.remove();
  });
});
