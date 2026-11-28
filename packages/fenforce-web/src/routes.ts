import { Command, Route, Router } from '@effect/ui';
import { Option, Schema } from 'effect';
import { COMPANIES_SEARCH_FIELDS } from './domain/account-query.ts';

const WORKSPACE_SEARCH = {
  workspace: Schema.optional(Schema.String),
};

export const AppRoute = Route.union({
  Index: Route.make('/', { search: WORKSPACE_SEARCH }),
  Companies: Route.make('/objects/companies', {
    search: COMPANIES_SEARCH_FIELDS,
  }),
  CompanyDetail: Route.make('/object/company/:companyId', {
    params: { companyId: Schema.String },
    search: WORKSPACE_SEARCH,
  }),
  Members: Route.make('/settings/members', { search: WORKSPACE_SEARCH }),
  CompaniesTrash: Route.make('/objects/companies/trash', {
    search: WORKSPACE_SEARCH,
  }),
  People: Route.make('/objects/people', { search: WORKSPACE_SEARCH }),
  PersonDetail: Route.make('/object/person/:personId', {
    params: { personId: Schema.String },
    search: WORKSPACE_SEARCH,
  }),
  PeopleTrash: Route.make('/objects/people/trash', {
    search: WORKSPACE_SEARCH,
  }),
  SalesProjects: Route.make('/objects/sales-projects', {
    search: WORKSPACE_SEARCH,
  }),
  SalesPipeline: Route.make('/objects/sales-pipeline', {
    search: WORKSPACE_SEARCH,
  }),
  SalesProjectDetail: Route.make('/object/sales-project/:projectId', {
    params: { projectId: Schema.String },
    search: WORKSPACE_SEARCH,
  }),
  NotFound: Route.make('/*', { search: WORKSPACE_SEARCH }),
});

export type AppRouteValue = typeof AppRoute.Type;

export const getWorkspaceFromRoute = (
  route: AppRouteValue,
): Option.Option<string> => Option.fromNullishOr(route.search.workspace);

export const routeWithWorkspace = (
  route: AppRouteValue,
  workspaceId: string,
): AppRouteValue => {
  if (route._tag === 'Members') {
    return AppRoute.Members({ search: { workspace: workspaceId } });
  }

  if (route._tag === 'Companies') {
    const search =
      route.search.q === undefined
        ? { workspace: workspaceId }
        : { workspace: workspaceId, q: route.search.q };

    return AppRoute.Companies({ search });
  }

  return AppRoute.Companies({ search: { workspace: workspaceId } });
};

export const pushAppRoute = (route: AppRouteValue) =>
  Router.push(AppRoute, route).pipe(Command.asNoop);
