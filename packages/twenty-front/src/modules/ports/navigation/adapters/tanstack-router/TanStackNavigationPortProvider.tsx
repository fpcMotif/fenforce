import { type PropsWithChildren } from 'react';

import { tanstackNavigationPort } from '@/ports/navigation/adapters/tanstack-router/tanstackNavigationPort';
import { NavigationPortContext } from '@/ports/navigation/contexts/NavigationPortContext';

type TanStackNavigationPortProviderProps = PropsWithChildren;

export const TanStackNavigationPortProvider = ({
  children,
}: TanStackNavigationPortProviderProps) => (
  <NavigationPortContext.Provider value={tanstackNavigationPort}>
    {children}
  </NavigationPortContext.Provider>
);
