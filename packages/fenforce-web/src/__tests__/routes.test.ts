import { Option } from 'effect';
import { describe, expect, it } from 'vitest';

import { AppRoute, M1_ROUTE_PATHS } from '../router/routes.ts';

describe('M1 route registrations', () => {
  it('declares all 11 M1 preview route paths', () => {
    expect(M1_ROUTE_PATHS).toHaveLength(11);
  });

  it('redirects root path / to /objects/companies', () => {
    const resolved = AppRoute.resolve('/');
    expect(Option.isSome(resolved)).toBe(true);
    if (Option.isSome(resolved)) {
      expect(resolved.value.redirected).toBe(true);
      expect(resolved.value.route._tag).toBe('Companies');
    }
  });

  it('parses every M1 route path into its typed route tag', () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ['/objects/companies?q=northstar&owner=Mei+Lin', 'Companies'],
      ['/object/company/co-northstar', 'CompanyDetail'],
      ['/settings/members', 'Members'],
      ['/objects/companies/trash', 'CompaniesTrash'],
      ['/objects/people?q=ada', 'People'],
      ['/object/person/per-1', 'PersonDetail'],
      ['/objects/people/trash', 'PeopleTrash'],
      ['/objects/sales-projects', 'SalesProjects'],
      ['/objects/sales-pipeline', 'SalesPipeline'],
      ['/object/sales-project/proj-42', 'SalesProjectDetail'],
      ['/unknown/deep/path', 'NotFound'],
    ];

    for (const [url, expectedTag] of cases) {
      const parsed = AppRoute.parse(url);
      expect(Option.isSome(parsed)).toBe(true);
      if (Option.isSome(parsed)) {
        expect(parsed.value._tag).toBe(expectedTag);
      }
    }
  });

  it('prints parameterized URLs accurately', () => {
    expect(
      AppRoute.CompanyDetail.href({ params: { companyId: 'co-42' } }),
    ).toBe('/object/company/co-42');
    expect(
      AppRoute.SalesProjectDetail.href({ params: { projectId: 'proj-9' } }),
    ).toBe('/object/sales-project/proj-9');
  });
});
