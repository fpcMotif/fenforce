import { type AnchorHTMLAttributes, type ComponentType } from 'react';

export type NavigationLinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
> & {
  to: string;
  replace?: boolean;
};

export type NavigationNavigateOptions = {
  replace?: boolean;
};

export type NavigationMatchOptions = {
  path: string;
  end?: boolean;
};

export type NavigationResolvedPath = {
  pathname: string;
};

export type NavigationSearchParamsInit =
  | Record<string, string>
  | URLSearchParams;

export type NavigationSearchParamsSetter = (
  nextInit: NavigationSearchParamsInit,
  options?: NavigationNavigateOptions,
) => void;

export type NavigationPort = {
  Link: ComponentType<NavigationLinkProps>;
  useNavigate: () => (to: string, options?: NavigationNavigateOptions) => void;
  useParams: <
    T extends Record<string, string | undefined> = Record<
      string,
      string | undefined
    >,
  >() => T;
  useResolvedPath: (to: string) => NavigationResolvedPath;
  useMatch: (options: NavigationMatchOptions) => boolean;
  useSearchParams: () => readonly [
    URLSearchParams,
    NavigationSearchParamsSetter,
  ];
};
