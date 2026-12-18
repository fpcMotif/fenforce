import { describe, expect, test } from 'bun:test';
import { ApiPath } from '../../../packages/twenty-shared/src/types/ApiPath';
import { handleRequest } from './index';

describe('frontend preview routing', () => {
  test('every declared API prefix fails explicitly without serving the SPA', async () => {
    for (const prefix of Object.values(ApiPath)) {
      for (const suffix of ['', '/nested', '?probe=true']) {
        const response = await handleRequest(
          new Request(`https://preview.example/${prefix}${suffix}`),
          {
            ASSETS: {
              fetch: async () => {
                throw new Error('API reached assets');
              },
            },
          },
        );
        expect(response.status).toBe(503);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect((await response.json()).error).toBe('BACKEND_NOT_CONFIGURED');
      }
    }
  });

  test('frontend deep links and similar names reach the static asset binding', async () => {
    for (const path of [
      '/',
      '/welcome',
      '/objects/companies',
      '/settings/profile',
      '/graphql-example',
      '/assets/index.js',
    ]) {
      const request = new Request(`https://preview.example${path}`);
      const response = await handleRequest(request, {
        ASSETS: {
          fetch: async (received) => {
            expect(received).toBe(request);
            return new Response('asset', {
              headers: { 'Content-Type': 'text/plain' },
            });
          },
        },
      });
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('asset');
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    }
  });

  test('allowlisted prefixes route to fenforce-web while unmigrated prefixes stay on twenty-front', async () => {
    const requestedUrls: string[] = [];
    const environment = {
      FENFORCE_ROUTE_ALLOWLIST: '/objects/companies',
      ASSETS: {
        fetch: async (received: Request) => {
          const path = new URL(received.url).pathname;
          requestedUrls.push(path);
          return new Response(
            path === '/_fenforce/index.html' ? 'fenforce-web' : 'twenty-front',
            { headers: { 'Content-Type': 'text/html' } },
          );
        },
      },
    };

    const migrated = await handleRequest(
      new Request('https://preview.example/objects/companies'),
      environment,
    );
    expect(migrated.status).toBe(200);
    expect(await migrated.text()).toBe('fenforce-web');
    expect(migrated.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const migratedSubpath = await handleRequest(
      new Request('https://preview.example/objects/companies/trash'),
      environment,
    );
    expect(await migratedSubpath.text()).toBe('fenforce-web');

    const fenforceAsset = await handleRequest(
      new Request('https://preview.example/fenforce-assets/index.js'),
      environment,
    );
    expect(fenforceAsset.status).toBe(200);
    expect(requestedUrls.at(-1)).toBe('/fenforce-assets/index.js');

    const unmigrated = await handleRequest(
      new Request('https://preview.example/objects/sales-pipeline'),
      environment,
    );
    expect(await unmigrated.text()).toBe('twenty-front');
    expect(unmigrated.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const apiResponse = await handleRequest(
      new Request('https://preview.example/graphql'),
      environment,
    );
    expect(apiResponse.status).toBe(503);
  });

  test('removing a prefix from FENFORCE_ROUTE_ALLOWLIST rolls back instantly to twenty-front', async () => {
    const request = new Request('https://preview.example/objects/companies');
    const response = await handleRequest(request, {
      FENFORCE_ROUTE_ALLOWLIST: '',
      ASSETS: {
        fetch: async (received) => {
          expect(new URL(received.url).pathname).toBe('/objects/companies');
          return new Response('twenty-front');
        },
      },
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('twenty-front');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
});
