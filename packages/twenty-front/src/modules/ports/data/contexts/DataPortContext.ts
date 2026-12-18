import { createContext } from 'react';

import { type DataPort } from '@/ports/data/types/DataPort';

export const DataPortContext = createContext<DataPort | null>(null);

let defaultDataPort: DataPort | null = null;

export const registerDefaultDataPort = (port: DataPort): void => {
  defaultDataPort = port;
};

export const getDefaultDataPort = (): DataPort | null => defaultDataPort;
