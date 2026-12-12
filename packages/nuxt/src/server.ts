import { createServerI18nScope } from "@palamedes/runtime/server";
import { createBundledServerI18n } from "@palamedes/runtime/server/bundled";
import type { H3Event } from "h3";
import request from "#palamedes/request";

import { resolveRequestI18n } from "./runtime/shared";

// One scope per server process: every scope owns an AsyncLocalStorage, and
// Node keeps each enabled store for the lifetime of the process.
const scope = createServerI18nScope();

/**
 * Run a Nitro handler's work with the request's i18n instance, resolved by the
 * same request policy that page rendering uses. `getI18n()` and compiled
 * macros inside `work` keep that instance across awaits.
 *
 * ```ts
 * export default defineEventHandler((event) =>
 *   runWithI18n(event, () => ({ message: t`Saved.` })),
 * );
 * ```
 */
export async function runWithI18n<Result>(
  event: H3Event,
  work: () => Result | Promise<Result>,
): Promise<Result> {
  const { locale, i18nOptions } = await resolveRequestI18n(request, event);
  const i18n = await createBundledServerI18n({ ...i18nOptions, locale });
  return await scope.run(i18n, async () => await work());
}
