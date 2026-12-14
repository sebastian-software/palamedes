import { getRequestHeader, getRequestURL } from "h3";
import { createDemoLocalePolicy } from "@palamedes/example-ui";
import { defineRequestI18n } from "@palamedes/nuxt/request";
import { timeZone } from "#shared/locale";

// The application owns the locale policy. Pages follow the demo's deployment
// strategy; API routes receive the page's locale as a query parameter.
export default defineRequestI18n({
  resolveLocale(event) {
    const url = getRequestURL(event);
    return createDemoLocalePolicy(
      url,
      getRequestHeader(event, "cookie"),
      getRequestHeader(event, "accept-language"),
      url.pathname.startsWith("/api/") ? "query" : process.env.PALAMEDES_DEMO_STRATEGY,
    ).locale;
  },
  i18nOptions: { timeZone },
});
