import { type PropsWithChildren } from 'react';

import { reactRouterNavigationPort } from '@/ports/navigation/adapters/react-router/reactRouterNavigationPort';
import { NavigationPortContext } from '@/ports/navigation/contexts/NavigationPortContext';

type ReactRouterNavigationPortProviderProps = PropsWithChildren;

export const ReactRouterNavigationPortProvider = ({
  children,
}: ReactRouterNavigationPortProviderProps) => (
  <NavigationPortContext.Provider value={reactRouterNavigationPort}>
    {children}
  </NavigationPortContext.Provider>
);
