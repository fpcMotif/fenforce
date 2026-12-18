import { createContext } from 'react';

import { type NavigationPort } from '@/ports/navigation/types/NavigationPort';

export const NavigationPortContext = createContext<NavigationPort | null>(null);

let defaultNavigationPort: NavigationPort | null = null;

export const registerDefaultNavigationPort = (port: NavigationPort): void => {
  defaultNavigationPort = port;
};

export const getDefaultNavigationPort = (): NavigationPort | null =>
  defaultNavigationPort;
