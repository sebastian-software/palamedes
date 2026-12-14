import { createDemoLocalePolicy } from "@palamedes/example-ui";
import { createSvelteKitI18n } from "@palamedes/sveltekit";
import type { RequestEvent } from "@sveltejs/kit";
import { sequence, type Handle } from "@sveltejs/kit/hooks";
import { timeZone } from "./locale";

// The application owns the locale policy. Pages follow the demo's deployment
// strategy; API routes receive the page's locale as a query parameter.
function localePolicy(event: RequestEvent) {
  return createDemoLocalePolicy(
    event.url,
    event.request.headers.get("cookie") ?? "",
    event.request.headers.get("accept-language") ?? "en",
    event.url.pathname.startsWith("/api/") ? "query" : process.env.PALAMEDES_DEMO_STRATEGY,
  );
}

const i18n = createSvelteKitI18n({
  resolveLocale: (event) => localePolicy(event).locale,
  i18nOptions: { timeZone },
});

const demoPolicy: Handle = async ({ event, resolve }) => {
  const policy = localePolicy(event);
  if (policy.redirect) {
    return new Response(null, {
      status: 302,
      headers: { location: new URL(policy.redirect).pathname + event.url.search },
    });
  }
  event.locals.locale = policy.locale;
  const response = await resolve(event);
  // Cookie and Accept-Language select the document, so shared caches must not store it.
  if (response.headers.get("content-type")?.includes("text/html")) {
    response.headers.set("cache-control", "private, no-store");
    response.headers.set("vary", "Cookie, Accept-Language");
  }
  return response;
};

export const handle = sequence(demoPolicy, i18n.handle);
