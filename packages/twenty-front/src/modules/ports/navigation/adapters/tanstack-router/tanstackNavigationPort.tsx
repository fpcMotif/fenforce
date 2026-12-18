import {
  Link as TanStackLink,
  useLocation,
  useNavigate as useTanStackNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { createElement, useCallback, useMemo } from 'react';

import {
  type NavigationLinkProps,
  type NavigationMatchOptions,
  type NavigationNavigateOptions,
  type NavigationPort,
  type NavigationSearchParamsInit,
} from '@/ports/navigation/types/NavigationPort';
import {
  matchNavigationPath,
  resolveNavigationPathname,
} from '@/ports/navigation/utils/matchNavigationPath';

type TanStackPortLinkProps = NavigationLinkProps;

const TanStackPortLink = ({ children, ...linkProps }: TanStackPortLinkProps) =>
  createElement(TanStackLink, linkProps, children);

const useTanStackPortNavigate = () => {
  const navigate = useTanStackNavigate();

  return useCallback(
    (to: string, options?: NavigationNavigateOptions) => {
      void navigate({
        to,
        replace: options?.replace,
      });
    },
    [navigate],
  );
};

const useTanStackPortParams = <
  T extends Record<string, string | undefined> = Record<
    string,
    string | undefined
  >,
>() => {
  const routerState = useRouterState();

  return useMemo(() => {
    const mergedParams: Record<string, string | undefined> = {};

    for (const match of routerState.matches) {
      Object.assign(mergedParams, match.params);
    }

    return mergedParams as T;
  }, [routerState.matches]);
};

const useTanStackPortResolvedPath = (to: string) =>
  useMemo(
    () => ({
      pathname: resolveNavigationPathname(to),
    }),
    [to],
  );

const useTanStackPortMatch = ({ path, end = true }: NavigationMatchOptions) => {
  const location = useLocation();

  return matchNavigationPath({
    currentPathname: location.pathname,
    targetPath: path,
    end,
  });
};

const useTanStackPortSearchParams = () => {
  const location = useLocation();
  const navigate = useTanStackNavigate();

  const searchParams = useMemo(() => {
    const rawSearch =
      typeof location.searchStr === 'string'
        ? location.searchStr
        : window.location.search;

    return new URLSearchParams(rawSearch);
  }, [location.searchStr]);

  const setSearchParams = useCallback(
    (
      nextInit: NavigationSearchParamsInit,
      options?: NavigationNavigateOptions,
    ) => {
      const nextParams =
        nextInit instanceof URLSearchParams
          ? nextInit
          : new URLSearchParams(nextInit);
      const searchString = nextParams.toString();
      const target = searchString
        ? `${location.pathname}?${searchString}`
        : location.pathname;

      void navigate({
        to: target,
        replace: options?.replace,
      });
    },
    [location.pathname, navigate],
  );

  return [searchParams, setSearchParams] as const;
};

export const tanstackNavigationPort: NavigationPort = {
  Link: TanStackPortLink,
  useNavigate: useTanStackPortNavigate,
  useParams: useTanStackPortParams,
  useResolvedPath: useTanStackPortResolvedPath,
  useMatch: useTanStackPortMatch,
  useSearchParams: useTanStackPortSearchParams,
};
