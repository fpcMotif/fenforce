/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as approvalContract from "../approvalContract.js";
import type * as approvalEffects from "../approvalEffects.js";
import type * as approvalLedger from "../approvalLedger.js";
import type * as approvalWorkflow from "../approvalWorkflow.js";
import type * as auth from "../auth.js";
import type * as authorization from "../authorization.js";
import type * as companies from "../companies.js";
import type * as companyDomain from "../companyDomain.js";
import type * as http from "../http.js";
import type * as quoteContract from "../quoteContract.js";
import type * as quoteDecimal from "../quoteDecimal.js";
import type * as quoteIncoterms from "../quoteIncoterms.js";
import type * as quoteInquiry from "../quoteInquiry.js";
import type * as quoteLineChecks from "../quoteLineChecks.js";
import type * as quoteMoment from "../quoteMoment.js";
import type * as quotePricing from "../quotePricing.js";
import type * as quoteReply from "../quoteReply.js";
import type * as quoteTermChecks from "../quoteTermChecks.js";
import type * as quoteText from "../quoteText.js";
import type * as workflowRuntime from "../workflowRuntime.js";
import type * as workspaceCompanies from "../workspaceCompanies.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  approvalContract: typeof approvalContract;
  approvalEffects: typeof approvalEffects;
  approvalLedger: typeof approvalLedger;
  approvalWorkflow: typeof approvalWorkflow;
  auth: typeof auth;
  authorization: typeof authorization;
  companies: typeof companies;
  companyDomain: typeof companyDomain;
  http: typeof http;
  quoteContract: typeof quoteContract;
  quoteDecimal: typeof quoteDecimal;
  quoteIncoterms: typeof quoteIncoterms;
  quoteInquiry: typeof quoteInquiry;
  quoteLineChecks: typeof quoteLineChecks;
  quoteMoment: typeof quoteMoment;
  quotePricing: typeof quotePricing;
  quoteReply: typeof quoteReply;
  quoteTermChecks: typeof quoteTermChecks;
  quoteText: typeof quoteText;
  workflowRuntime: typeof workflowRuntime;
  workspaceCompanies: typeof workspaceCompanies;
  workspaces: typeof workspaces;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
};
