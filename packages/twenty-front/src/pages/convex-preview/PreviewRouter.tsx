import { useLingui } from '@lingui/react/macro';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { SettingsPath } from 'twenty-shared/types';
import { IconSettings } from 'twenty-ui/icon';

import { TanStackNavigationPortProvider } from '@/ports/navigation/adapters/tanstack-router/TanStackNavigationPortProvider';
import { useMyConnectedAccounts } from '@/settings/accounts/hooks/useMyConnectedAccounts';
import { SettingsNavigationDrawerItem } from '@/settings/components/SettingsNavigationDrawerItem';

import {
  CompaniesPage,
  CompanyDetailPage,
  WorkspaceGate,
} from './CompaniesWorkspace';
import { PreviewError } from './PreviewError';

const PreviewSettingsNavItem = () => {
  const { t } = useLingui();

  return (
    <SettingsNavigationDrawerItem
      item={{
        label: t`Accounts`,
        path: SettingsPath.Accounts,
        Icon: IconSettings,
        indentationLevel: 1,
      }}
    />
  );
};

const PreviewAccountsSettingsPage = () => {
  const { t } = useLingui();
  const { accounts, loading } = useMyConnectedAccounts();

  return (
    <div className="fenforce-page">
      <header className="fenforce-page-header">
        <div>
          <h1>{t`Accounts`}</h1>
          <p>{t`Manage connected email and calendar accounts.`}</p>
        </div>
      </header>
      <section className="fenforce-details" aria-label={t`Connected accounts`}>
        {loading ? (
          <div role="status">{t`Loading accounts…`}</div>
        ) : accounts.length === 0 ? (
          <div>{t`No connected accounts yet.`}</div>
        ) : (
          <ul>
            {accounts.map((account) => (
              <li key={account.id}>{account.handle}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

const rootRoute = createRootRoute({
  component: () => (
    <TanStackNavigationPortProvider>
      <WorkspaceGate settingsNavigation={<PreviewSettingsNavItem />}>
        <Outlet />
      </WorkspaceGate>
    </TanStackNavigationPortProvider>
  ),
});
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <Navigate to="/objects/companies" />,
});
const companiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/objects/companies',
  component: CompaniesPage,
});
const companyDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/object/company/$companyId',
  component: CompanyDetailPage,
});
const accountsSettingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/accounts',
  component: PreviewAccountsSettingsPage,
});
const router = createRouter({
  defaultErrorComponent: PreviewError,
  routeTree: rootRoute.addChildren([
    indexRoute,
    companiesRoute,
    companyDetailRoute,
    accountsSettingsRoute,
  ]),
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export const PreviewRouter = () => <RouterProvider router={router} />;
