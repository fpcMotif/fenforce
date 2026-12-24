import { Option } from 'effect';
import { describe, expect, it } from 'bun:test';
import { AppRoute } from './routes.ts';

describe('AppRoute', () => {
  it('round-trips all 11 M1 routes and preserves the workspace search param', () => {
    const cases = [
      ['/objects/companies?workspace=ws-1', 'Companies'],
      ['/object/company/acc-1?workspace=ws-1', 'CompanyDetail'],
      ['/settings/members?workspace=ws-1', 'Members'],
      ['/objects/companies/trash?workspace=ws-1', 'CompaniesTrash'],
      ['/objects/people?workspace=ws-1', 'People'],
      ['/object/person/per-1?workspace=ws-1', 'PersonDetail'],
      ['/objects/people/trash?workspace=ws-1', 'PeopleTrash'],
      ['/objects/sales-projects?workspace=ws-1', 'SalesProjects'],
      ['/objects/sales-pipeline?workspace=ws-1', 'SalesPipeline'],
      ['/object/sales-project/proj-1?workspace=ws-1', 'SalesProjectDetail'],
    ] as const;

    for (const [url, expectedTag] of cases) {
      const resolved = Option.getOrThrow(AppRoute.resolve(url));

      expect(resolved.route._tag).toBe(expectedTag);
      expect(AppRoute.print(resolved.route)).toBe(url);
    }

    expect(Option.getOrThrow(AppRoute.resolve('/')).route._tag).toBe('Index');
    expect(
      Option.getOrThrow(AppRoute.resolve('/unknown/path')).route._tag,
    ).toBe('NotFound');
  });

  it('round-trips Companies query parameters and drops invalid industry or sort values', () => {
    const fullUrl =
      '/objects/companies?workspace=ws-1&q=acme&industry=none&owner=owner-1&sort=desc&view=view-1';

    const resolved = Option.getOrThrow(AppRoute.resolve(fullUrl));

    expect(resolved.route._tag).toBe('Companies');
    expect(AppRoute.print(resolved.route)).toBe(fullUrl);

    const invalidResolved = Option.getOrThrow(
      AppRoute.resolve(
        '/objects/companies?workspace=ws-1&industry=bogus&sort=weird&q=acme',
      ),
    );

    expect(invalidResolved.invalid).toEqual(['industry', 'sort']);
    expect(invalidResolved.route).toEqual(
      AppRoute.Companies({ search: { workspace: 'ws-1', q: 'acme' } }),
    );
  });

  it('round-trips People search and account filter parameters', () => {
    const peopleUrl = '/objects/people?workspace=ws-1&q=lin&account=acc-1';
    const resolved = Option.getOrThrow(AppRoute.resolve(peopleUrl));

    expect(resolved.route._tag).toBe('People');
    expect(AppRoute.print(resolved.route)).toBe(peopleUrl);
  });
});
