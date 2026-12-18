// Adding or renaming a value here also requires updating the nginx ingress rules
// in the infra repo, which route these prefixes to the server instead of the front.
export const ApiPath = {
  AdminPanel: 'admin-panel',
  App: 'app',
  ApplicationRegistrationClaim: 'application-registration-claim',
  Apps: 'apps',
  Auth: 'auth',
  ClientConfig: 'client-config',
  Cloudflare: 'cloudflare',
  Emailing: 'emailing',
  File: 'file',
  FileUpload: 'file-upload',
  Files: 'files',
  GraphQL: 'graphql',
  Health: 'healthz',
  Mcp: 'mcp',
  Metadata: 'metadata',
  OAuth: 'oauth',
  OpenApi: 'open-api',
  PublicAssets: 'public-assets',
  Rest: 'rest',
  RouteTrigger: 's',
  Webhooks: 'webhooks',
  WellKnown: '.well-known',
} as const;

export type ApiPath = (typeof ApiPath)[keyof typeof ApiPath];
