import { type PropsWithChildren } from 'react';

import { apolloDataPort } from '@/ports/data/adapters/apollo/apolloDataPort';
import { DataPortContext } from '@/ports/data/contexts/DataPortContext';

type ApolloDataPortProviderProps = PropsWithChildren;

export const ApolloDataPortProvider = ({
  children,
}: ApolloDataPortProviderProps) => (
  <DataPortContext.Provider value={apolloDataPort}>
    {children}
  </DataPortContext.Provider>
);
