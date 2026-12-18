import { type PropsWithChildren } from 'react';

import { ApolloProvider } from '@/apollo/components/ApolloProvider';
import { PendingServerSignOutEffect } from '@/auth/effect-components/PendingServerSignOutEffect';
import { ClientConfigProvider } from '@/client-config/components/ClientConfigProvider';
import { ClientConfigProviderEffect } from '@/client-config/components/ClientConfigProviderEffect';
import { ApolloDataPortProvider } from '@/ports/data/adapters/apollo/ApolloDataPortProvider';
import { ReactRouterNavigationPortProvider } from '@/ports/navigation/adapters/react-router/ReactRouterNavigationPortProvider';
import { BaseThemeProvider } from '@/ui/theme/components/BaseThemeProvider';

type SharedAppProvidersProps = PropsWithChildren;

export const SharedAppProviders = ({ children }: SharedAppProvidersProps) => {
  return (
    <ApolloProvider>
      <ApolloDataPortProvider>
        <ReactRouterNavigationPortProvider>
          <BaseThemeProvider>
            <ClientConfigProviderEffect />
            <PendingServerSignOutEffect />
            <ClientConfigProvider>{children}</ClientConfigProvider>
          </BaseThemeProvider>
        </ReactRouterNavigationPortProvider>
      </ApolloDataPortProvider>
    </ApolloProvider>
  );
};
