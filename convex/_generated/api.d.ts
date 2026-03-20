/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as http from "../http.js";
import type * as passwordReset from "../passwordReset.js";
import type * as password_utils from "../password_utils.js";
import type * as pulses from "../pulses.js";
import type * as resendOTP from "../resendOTP.js";
import type * as resendPasswordOTP from "../resendPasswordOTP.js";
import type * as router from "../router.js";
import type * as sync from "../sync.js";
import type * as sync_logic from "../sync_logic.js";
import type * as teams from "../teams.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  http: typeof http;
  passwordReset: typeof passwordReset;
  password_utils: typeof password_utils;
  pulses: typeof pulses;
  resendOTP: typeof resendOTP;
  resendPasswordOTP: typeof resendPasswordOTP;
  router: typeof router;
  sync: typeof sync;
  sync_logic: typeof sync_logic;
  teams: typeof teams;
  users: typeof users;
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

export declare const components: {};
