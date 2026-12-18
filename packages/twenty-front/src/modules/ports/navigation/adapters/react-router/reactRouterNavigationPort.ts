import { useCallback } from 'react';
import {
  Link,
  useMatch as useReactRouterMatch,
  useNavigate as useReactRouterNavigate,
  useParams as useReactRouterParams,
  useResolvedPath as useReactRouterResolvedPath,
  useSearchParams as useReactRouterSearchParams,
} from 'react-router-dom';

import {
  type NavigationLinkProps,
  type NavigationMatchOptions,
  type NavigationNavigateOptions,
  type NavigationPort,
  type NavigationSearchParamsInit,
} from '@/ports/navigation/types/NavigationPort';

const useReactRouterPortNavigate = () => {
  const navigate = useReactRouterNavigate();

  return useCallback(
    (to: string, options?: NavigationNavigateOptions) => {
      void navigate(to, options);
    },
    [navigate],
  );
};

const useReactRouterPortParams = <
  T extends Record<string, string | undefined> = Record<
    string,
    string | undefined
  >,
>() => useReactRouterParams() as T;

const useReactRouterPortResolvedPath = (to: string) => {
  const resolved = useReactRouterResolvedPath(to);

  return { pathname: resolved.pathname };
};

const useReactRouterPortMatch = ({
  path,
  end = true,
}: NavigationMatchOptions) => {
  const match = useReactRouterMatch({ path, end });

  return Boolean(match);
};

const useReactRouterPortSearchParams = () => {
  const [searchParams, setSearchParams] = useReactRouterSearchParams();

  const updateSearchParams = useCallback(
    (
      nextInit: NavigationSearchParamsInit,
      options?: NavigationNavigateOptions,
    ) => {
      setSearchParams(nextInit, options);
    },
    [setSearchParams],
  );

  return [searchParams, updateSearchParams] as const;
};

export const reactRouterNavigationPort: NavigationPort = {
  Link: Link as NavigationPort['Link'],
  useNavigate: useReactRouterPortNavigate,
  useParams: useReactRouterPortParams,
  useResolvedPath: useReactRouterPortResolvedPath,
  useMatch: useReactRouterPortMatch,
  useSearchParams: useReactRouterPortSearchParams,
};

export type { NavigationLinkProps };
