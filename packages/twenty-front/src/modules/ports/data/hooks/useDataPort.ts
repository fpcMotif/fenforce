import { useContext } from 'react';

import {
  DataPortContext,
  getDefaultDataPort,
} from '@/ports/data/contexts/DataPortContext';
import { type DataPort } from '@/ports/data/types/DataPort';

export const useDataPort = (): DataPort => {
  const port = useContext(DataPortContext) ?? getDefaultDataPort();

  if (port === null) {
    throw new Error(
      'DataPort is not configured. Wrap the tree in a DataPortContext provider.',
    );
  }

  return port;
};
