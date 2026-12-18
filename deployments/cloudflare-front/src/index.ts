import { ApiPath } from '../../../packages/twenty-shared/src/types/ApiPath';

type FrontendEnvironment = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  FENFORCE_ROUTE_ALLOWLIST?: string;
};

const API_PREFIXES = new Set<string>(Object.values(ApiPath));
const FENFORCE_INDEX_PATH = '/_fenforce/index.html';
const FENFORCE_ASSETS_PREFIX = '/fenforce-assets/';

const normalizePrefix = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '/') {
    return trimmed;
  }
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/, '');
};

export const parseRouteAllowlist = (raw?: string): ReadonlyArray<string> => {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map(normalizePrefix)
    .filter((prefix) => prefix.length > 0);
};

export const isAllowlistedRoute = (
  pathname: string,
  allowlist: ReadonlyArray<string>,
): boolean => {
  if (
    pathname.startsWith(FENFORCE_ASSETS_PREFIX) ||
    pathname === FENFORCE_INDEX_PATH
  ) {
    return false;
  }

  return allowlist.some((prefix) => {
    if (prefix === '/') {
      return pathname === '/';
    }
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
};

const buildAssetRequest = (
  request: Request,
  url: URL,
  allowlist: ReadonlyArray<string>,
): Request => {
  if (!isAllowlistedRoute(url.pathname, allowlist)) {
    return request;
  }

  const targetUrl = new URL(FENFORCE_INDEX_PATH, url.origin);
  return new Request(targetUrl, {
    method: request.method,
    headers: request.headers,
  });
};

export const handleRequest = async (
  request: Request,
  environment: FrontendEnvironment,
): Promise<Response> => {
  const url = new URL(request.url);
  const prefix = url.pathname.split('/')[1];

  if (API_PREFIXES.has(prefix)) {
    return Response.json(
      {
        error: 'BACKEND_NOT_CONFIGURED',
        message: 'The Fenforce backend is not connected yet.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const allowlist = parseRouteAllowlist(environment.FENFORCE_ROUTE_ALLOWLIST);
  const assetRequest = buildAssetRequest(request, url, allowlist);
  const response = await environment.ASSETS.fetch(assetRequest);
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export default { fetch: handleRequest };
