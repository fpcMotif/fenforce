import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import { Provider as JotaiProvider } from 'jotai';
import { type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { IconSettings } from 'twenty-ui/icon';
import { ThemeProvider } from 'twenty-ui/theme';

import { useRecordShowPage } from '@/object-record/record-show/hooks/useRecordShowPage';
import { ReactRouterNavigationPortProvider } from '@/ports/navigation/adapters/react-router/ReactRouterNavigationPortProvider';
import { TanStackNavigationPortProvider } from '@/ports/navigation/adapters/tanstack-router/TanStackNavigationPortProvider';
import { NavigationPortContext } from '@/ports/navigation/contexts/NavigationPortContext';
import { type NavigationPort } from '@/ports/navigation/types/NavigationPort';
import { SettingsNavigationDrawerItem } from '@/settings/components/SettingsNavigationDrawerItem';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { getTestEnrichedObjectMetadataItemsMock } from '~/testing/utils/getTestEnrichedObjectMetadataItemsMock';
import { setTestObjectMetadataItemsInMetadataStore } from '~/testing/utils/setTestObjectMetadataItemsInMetadataStore';

setTestObjectMetadataItemsInMetadataStore(
  jotaiStore,
  getTestEnrichedObjectMetadataItemsMock(),
);

describe('NavigationPort adapters', () => {
  it('reads route params in useRecordShowPage via ReactRouterNavigationPortProvider', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <JotaiProvider store={jotaiStore}>
        <MemoryRouter initialEntries={['/object/person/record-123']}>
          <ReactRouterNavigationPortProvider>
            <Routes>
              <Route
                path="/object/:objectNameSingular/:objectRecordId"
                element={children}
              />
            </Routes>
          </ReactRouterNavigationPortProvider>
        </MemoryRouter>
      </JotaiProvider>
    );

    const { result } = renderHook(
      () =>
        useRecordShowPage(
          undefined as unknown as string,
          undefined as unknown as string,
        ),
      { wrapper },
    );

    expect(result.current.objectNameSingular).toBe('person');
    expect(result.current.objectRecordId).toBe('record-123');
    expect(result.current.objectMetadataItem.nameSingular).toBe('person');
  });

  it('reads route params in useRecordShowPage via a non-React-Router NavigationPort', () => {
    const customPort: NavigationPort = {
      Link: ({ to, children, className, onClick }) => (
        <a href={to} className={className} onClick={onClick}>
          {children}
        </a>
      ),
      useNavigate: () => () => {},
      useParams: <T extends Record<string, string | undefined>>() =>
        ({
          objectNameSingular: 'company',
          objectRecordId: 'convex-company-42',
        }) as unknown as T,
      useResolvedPath: (to) => ({ pathname: to }),
      useMatch: () => false,
      useSearchParams: () => [new URLSearchParams(), () => {}] as const,
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <JotaiProvider store={jotaiStore}>
        <NavigationPortContext.Provider value={customPort}>
          {children}
        </NavigationPortContext.Provider>
      </JotaiProvider>
    );

    const { result } = renderHook(
      () =>
        useRecordShowPage(
          undefined as unknown as string,
          undefined as unknown as string,
        ),
      { wrapper },
    );

    expect(result.current.objectNameSingular).toBe('company');
    expect(result.current.objectRecordId).toBe('convex-company-42');
    expect(result.current.objectMetadataItem.nameSingular).toBe('company');
  });

  it('renders SettingsNavigationDrawerItem active state via ReactRouterNavigationPortProvider', () => {
    render(
      <JotaiProvider store={jotaiStore}>
        <ThemeProvider colorScheme="light">
          <MemoryRouter initialEntries={['/settings/accounts']}>
            <ReactRouterNavigationPortProvider>
              <SettingsNavigationDrawerItem
                item={{
                  label: 'Accounts',
                  path: SettingsPath.Accounts,
                  Icon: IconSettings,
                  indentationLevel: 1,
                }}
              />
            </ReactRouterNavigationPortProvider>
          </MemoryRouter>
        </ThemeProvider>
      </JotaiProvider>,
    );

    const link = screen.getByRole('link', { name: 'Accounts' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('href', '/settings/accounts');
  });

  it('renders SettingsNavigationDrawerItem active state via TanStackNavigationPortProvider', async () => {
    const rootRoute = createRootRoute({
      component: () => (
        <TanStackNavigationPortProvider>
          <SettingsNavigationDrawerItem
            item={{
              label: 'Accounts',
              path: SettingsPath.Accounts,
              Icon: IconSettings,
              indentationLevel: 1,
            }}
          />
          <Outlet />
        </TanStackNavigationPortProvider>
      ),
    });
    const accountsRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/settings/accounts',
      component: () => <div>Accounts Content</div>,
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([accountsRoute]),
      history: createMemoryHistory({
        initialEntries: ['/settings/accounts'],
      }),
    });

    render(
      <JotaiProvider store={jotaiStore}>
        <ThemeProvider colorScheme="light">
          <RouterProvider router={router} />
        </ThemeProvider>
      </JotaiProvider>,
    );

    await waitFor(() => {
      const link = screen.getByRole('link', { name: 'Accounts' });
      expect(link).toHaveAttribute('aria-current', 'page');
      expect(link).toHaveAttribute('href', '/settings/accounts');
    });
  });
});
