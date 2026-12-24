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
import type * as payments_access from "../payments/access.js";
import type * as payments_calendar from "../payments/calendar.js";
import type * as payments_contract from "../payments/contract.js";
import type * as payments_letterOfCredit from "../payments/letterOfCredit.js";
import type * as payments_money from "../payments/money.js";
import type * as payments_orderPosition from "../payments/orderPosition.js";
import type * as payments_orders from "../payments/orders.js";
import type * as payments_paymentTerms from "../payments/paymentTerms.js";
import type * as payments_receiptMatching from "../payments/receiptMatching.js";
import type * as payments_receipts from "../payments/receipts.js";
import type * as payments_store from "../payments/store.js";
import type * as payments_tables from "../payments/tables.js";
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
  "payments/access": typeof payments_access;
  "payments/calendar": typeof payments_calendar;
  "payments/contract": typeof payments_contract;
  "payments/letterOfCredit": typeof payments_letterOfCredit;
  "payments/money": typeof payments_money;
  "payments/orderPosition": typeof payments_orderPosition;
  "payments/orders": typeof payments_orders;
  "payments/paymentTerms": typeof payments_paymentTerms;
  "payments/receiptMatching": typeof payments_receiptMatching;
  "payments/receipts": typeof payments_receipts;
  "payments/store": typeof payments_store;
  "payments/tables": typeof payments_tables;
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
