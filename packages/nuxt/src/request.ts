import type { BundledServerI18nOptions } from "@palamedes/runtime/server/bundled";
import type { H3Event } from "h3";

/** Request-local `createI18n` options other than the locale, such as `timeZone`. */
export type NuxtI18nOptions = Omit<BundledServerI18nOptions, "locale">;

/**
 * The application's request policy: which locale a request gets, and how its
 * i18n instance formats. The module loads it from the file its `request`
 * option names, for page rendering and for `runWithI18n()` in Nitro handlers.
 */
export type NuxtRequestI18n<TLocale extends string = string> = {
  /** Pick the locale for a request, for example from a cookie, path segment, or host. */
  readonly resolveLocale: (event: H3Event) => TLocale | Promise<TLocale>;
  /** Formatting options for the request's i18n instance, or a function that returns them. */
  readonly i18nOptions?:
    | NuxtI18nOptions
    | ((event: H3Event, locale: TLocale) => NuxtI18nOptions | Promise<NuxtI18nOptions>);
};

/**
 * Types the default export of the request policy file:
 *
 * ```ts
 * // server/palamedes.ts
 * export default defineRequestI18n({
 *   resolveLocale: (event) => (getQuery(event).locale === "de" ? "de" : "en"),
 *   i18nOptions: { timeZone: "Europe/Berlin" },
 * });
 * ```
 */
export function defineRequestI18n<TLocale extends string = string>(
  policy: NuxtRequestI18n<TLocale>,
): NuxtRequestI18n<TLocale> {
  return policy;
}
