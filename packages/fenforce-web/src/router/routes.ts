import { Schema } from 'effect';
import { Route } from 'effect/ui';
import { BrowserRouter } from 'effect/ui/html';

// All 11 M1 Convex routes mirrored from packages/twenty-front/src/pages/convex-preview/PreviewRouter.tsx
export const M1_ROUTE_PATHS = [
  '/',
  '/objects/companies',
  '/object/company/:companyId',
  '/settings/members',
  '/objects/companies/trash',
  '/objects/people',
  '/object/person/:personId',
  '/objects/people/trash',
  '/objects/sales-projects',
  '/objects/sales-pipeline',
  '/object/sales-project/:projectId',
] as const;

const workspaceSearch = {
  workspace: Schema.optional(Schema.String),
};

export const AppRoute = Route.union(
  {
    Companies: Route.make('/objects/companies', {
      search: {
        ...workspaceSearch,
        q: Schema.optional(Schema.String),
        owner: Schema.optional(Schema.String),
      },
    }),
    CompanyDetail: Route.make('/object/company/:companyId', {
      params: { companyId: Schema.String },
      search: workspaceSearch,
    }),
    Members: Route.make('/settings/members', {
      search: workspaceSearch,
    }),
    CompaniesTrash: Route.make('/objects/companies/trash', {
      search: workspaceSearch,
    }),
    People: Route.make('/objects/people', {
      search: {
        ...workspaceSearch,
        q: Schema.optional(Schema.String),
      },
    }),
    PersonDetail: Route.make('/object/person/:personId', {
      params: { personId: Schema.String },
      search: workspaceSearch,
    }),
    PeopleTrash: Route.make('/objects/people/trash', {
      search: workspaceSearch,
    }),
    SalesProjects: Route.make('/objects/sales-projects', {
      search: workspaceSearch,
    }),
    SalesPipeline: Route.make('/objects/sales-pipeline', {
      search: workspaceSearch,
    }),
    SalesProjectDetail: Route.make('/object/sales-project/:projectId', {
      params: { projectId: Schema.String },
      search: workspaceSearch,
    }),
    NotFound: Route.make('/*'),
  },
  Route.redirect('/', () => ({
    _tag: 'Companies',
    params: {},
    search: {},
  })),
);

export const makeAppBrowserRouterLayer = (windowInstance?: Window) =>
  BrowserRouter.layer({
    routes: AppRoute,
    window: windowInstance,
  });
