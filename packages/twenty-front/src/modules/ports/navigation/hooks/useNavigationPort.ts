import { useContext } from 'react';

import {
  getDefaultNavigationPort,
  NavigationPortContext,
} from '@/ports/navigation/contexts/NavigationPortContext';
import { type NavigationPort } from '@/ports/navigation/types/NavigationPort';

export const useNavigationPort = (): NavigationPort => {
  const port = useContext(NavigationPortContext) ?? getDefaultNavigationPort();

  if (port === null) {
    throw new Error(
      'NavigationPort is not configured. Wrap the tree in a NavigationPortContext provider.',
    );
  }

  return port;
};
