import { Command, Route, Router } from '@effect/ui';
import { Option, Schema } from 'effect';
import { COMPANIES_SEARCH_FIELDS } from './domain/account-query.ts';
import { PEOPLE_SEARCH_FIELDS } from './domain/contact-query.ts';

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
  People: Route.make('/objects/people', { search: PEOPLE_SEARCH_FIELDS }),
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

type MutablePeopleRouteSearch = {
  workspace: string;
  q?: string;
  account?: string;
};

const toWorkspaceCompaniesRoute = (
  workspaceId: string,
  query?: string,
): AppRouteValue =>
  AppRoute.Companies({
    search:
      query === undefined
        ? { workspace: workspaceId }
        : { workspace: workspaceId, q: query },
  });

const toWorkspacePeopleRoute = (
  workspaceId: string,
  search: {
    readonly q?: string | undefined;
    readonly account?: string | undefined;
  },
): AppRouteValue => {
  const nextSearch: MutablePeopleRouteSearch = { workspace: workspaceId };

  if (search.q !== undefined) {
    nextSearch.q = search.q;
  }

  if (search.account !== undefined) {
    nextSearch.account = search.account;
  }

  return AppRoute.People({ search: nextSearch });
};

export const routeWithWorkspace = (
  route: AppRouteValue,
  workspaceId: string,
): AppRouteValue => {
  if (AppRoute.guards.Members(route)) {
    return AppRoute.Members({ search: { workspace: workspaceId } });
  }

  if (AppRoute.guards.Companies(route)) {
    return toWorkspaceCompaniesRoute(workspaceId, route.search.q);
  }

  if (AppRoute.guards.People(route)) {
    return toWorkspacePeopleRoute(workspaceId, route.search);
  }

  if (AppRoute.guards.PersonDetail(route)) {
    return AppRoute.PersonDetail({
      params: route.params,
      search: { workspace: workspaceId },
    });
  }

  if (AppRoute.guards.PeopleTrash(route)) {
    return AppRoute.PeopleTrash({ search: { workspace: workspaceId } });
  }

  return AppRoute.Companies({ search: { workspace: workspaceId } });
};

export const pushAppRoute = (route: AppRouteValue) =>
  Router.push(AppRoute, route).pipe(Command.asNoop);
