import type { H3Event } from "h3";

import type { NuxtI18nOptions, NuxtRequestI18n } from "../request";

/** Nuxt state key that carries the request locale from the server to the browser. */
export const LOCALE_STATE_KEY = "palamedes.locale";

/** The attribute the generated browser bootstrap reads its time zone from. */
export const TIME_ZONE_ATTRIBUTE = "data-palamedes-time-zone";

/** Resolve a request's locale and i18n options from the application's policy. */
export async function resolveRequestI18n<TLocale extends string>(
  policy: NuxtRequestI18n<TLocale>,
  event: H3Event,
): Promise<{ locale: TLocale; i18nOptions: NuxtI18nOptions | undefined }> {
  const locale = await policy.resolveLocale(event);
  const i18nOptions =
    typeof policy.i18nOptions === "function"
      ? await policy.i18nOptions(event, locale)
      : policy.i18nOptions;
  return { locale, i18nOptions };
}
