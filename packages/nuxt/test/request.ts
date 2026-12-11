import type { H3Event } from "h3";

import { defineRequestI18n } from "../src/request";

/** The request policy the unit tests load in place of an application's file. */
export default defineRequestI18n({
  resolveLocale: (event: H3Event) =>
    new URL(event.path, "https://example.test").searchParams.get("locale") ?? "en",
  i18nOptions: (_event, locale) => ({ timeZone: locale === "de" ? "Europe/Berlin" : "UTC" }),
});
