import path from "node:path";
import { Readable } from "node:stream";

import type { I18nInstance } from "@palamedes/runtime";
import { createServerI18nScope, type ServerI18nScope } from "@palamedes/runtime/server";
import type {
  BundledServerI18nOptions,
  createBundledServerI18n,
} from "@palamedes/runtime/server/bundled";
import { createViteCatalogDelivery } from "@palamedes/vite-plugin/delivery";
import type { RequestEvent } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";

/** Selects the active locale for one request. Locale policy stays in the application. */
export type SvelteKitLocaleResolver<TLocale extends string = string> = (
  event: RequestEvent,
) => TLocale | Promise<TLocale>;

/** Request-local `createI18n` options other than the locale, such as `timeZone`. */
export type SvelteKitI18nOptions = Omit<BundledServerI18nOptions, "locale">;

/** Production catalog delivery for the documents SvelteKit renders. */
export type SvelteKitCatalogDeliveryOptions = {
  /**
   * The client build directory; defaults to `build/client` in the process
   * working directory, which is where `@sveltejs/adapter-node` writes it.
   */
  readonly clientDirectory?: string;
  /**
   * Skip the client manifest. Defaults to whether Vite built the server as a
   * development build (`import.meta.env.DEV`), not to the runtime `NODE_ENV`.
   */
  readonly development?: boolean;
  /** Override the generated manifest filename for a custom Vite output. */
  readonly manifestName?: string;
  /** Trusted, catalog-independent markup shown when a browser catalog fails to load. */
  readonly errorHtml?: string;
};

export type CreateSvelteKitI18nOptions<TLocale extends string = string> = {
  /** Pick the locale for a request, for example from a cookie, path segment, or host. */
  readonly resolveLocale: SvelteKitLocaleResolver<TLocale>;
  /** Formatting options for the request's i18n instance, or a function that returns them. */
  readonly i18nOptions?:
    | SvelteKitI18nOptions
    | ((
        event: RequestEvent,
        locale: TLocale,
      ) => SvelteKitI18nOptions | Promise<SvelteKitI18nOptions>);
  /** Catalog delivery options, or `false` when the host injects the import map itself. */
  readonly catalogDelivery?: SvelteKitCatalogDeliveryOptions | false;
};

export type SvelteKitI18n = {
  /**
   * The server `handle` hook. Export it from `src/hooks.server.ts`, on its own
   * or inside `sequence(...)`. Server `load` functions, form actions,
   * endpoints, and the page render below it run with the request's i18n
   * instance, so `getI18n()` and compiled macros resolve the request locale.
   * HTML responses receive the locale's `<html lang>` and catalog import map.
   */
  readonly handle: Handle;
  /** The adapter's server i18n scope, created once per `createSvelteKitI18n()` call. */
  readonly scope: ServerI18nScope<I18nInstance>;
};

/** The attribute the generated browser bootstrap reads its time zone from. */
const TIME_ZONE_ATTRIBUTE = "data-palamedes-time-zone";

type BundledRuntime = { createBundledServerI18n: typeof createBundledServerI18n };

let bundledRuntime: Promise<BundledRuntime> | undefined;

/**
 * Load the bundled server runtime on first use, so the package entry stays
 * importable outside a Vite server build, which supplies the generated server
 * catalogs. Concurrent first requests share one import.
 */
function loadBundledRuntime() {
  bundledRuntime ??= import("@palamedes/runtime/server/bundled").catch((error: unknown) => {
    bundledRuntime = undefined;
    throw error;
  });
  return bundledRuntime;
}

/**
 * Whether Vite built this server as a development build. The SvelteKit preset
 * keeps the adapter in Vite's server module graph, so Vite replaces
 * `import.meta.env.DEV` in both `vite dev` and `vite build`. A production build
 * therefore delivers its client catalogs even when the process that serves it
 * has no `NODE_ENV`. Outside Vite, the runtime `NODE_ENV` decides.
 */
function isDevelopmentBuild(): boolean {
  // Keep the literal `import.meta.env.DEV`: bundlers replace that expression.
  if (import.meta.env === undefined) return process.env.NODE_ENV !== "production";
  return import.meta.env.DEV;
}

/**
 * Create the SvelteKit integration once per server process, in
 * `src/hooks.server.ts` or a server-only module it imports.
 */
export function createSvelteKitI18n<TLocale extends string = string>(
  options: CreateSvelteKitI18nOptions<TLocale>,
): SvelteKitI18n {
  // One scope per adapter instance: every scope owns an AsyncLocalStorage, and
  // Node keeps each enabled store for the lifetime of the process.
  const scope = createServerI18nScope<I18nInstance>();
  const deliveryOptions = options.catalogDelivery === false ? undefined : options.catalogDelivery;
  const delivery =
    options.catalogDelivery === false
      ? undefined
      : createViteCatalogDelivery({
          clientDirectory:
            deliveryOptions?.clientDirectory ?? path.resolve(process.cwd(), "build/client"),
          development: deliveryOptions?.development ?? isDevelopmentBuild(),
          ...(deliveryOptions?.manifestName ? { manifestName: deliveryOptions.manifestName } : {}),
        });

  const handle: Handle = async ({ event, resolve }) => {
    const locale = await options.resolveLocale(event);
    const i18nOptions =
      typeof options.i18nOptions === "function"
        ? await options.i18nOptions(event, locale)
        : options.i18nOptions;
    const { createBundledServerI18n } = await loadBundledRuntime();
    const i18n = await createBundledServerI18n({ ...i18nOptions, locale });
    // Rendering, server loads, and endpoint dispatch all happen inside
    // `resolve`, so one scope covers the whole request across its awaits.
    return await scope.run(i18n, async () => {
      const response = await resolve(event);
      if (
        !delivery ||
        !response.body ||
        !response.headers.get("content-type")?.includes("text/html")
      ) {
        return response;
      }
      const transformed = Readable.fromWeb(
        response.body as Parameters<typeof Readable.fromWeb>[0],
      ).pipe(
        delivery.createDocumentTransform(delivery.getLocaleBinding(locale), {
          ...(deliveryOptions?.errorHtml ? { errorHtml: deliveryOptions.errorHtml } : {}),
          // The browser bootstrap reads `<html lang>` and the time zone
          // attribute before component setup, so the adapter owns both.
          lang: locale,
          ...(i18nOptions?.timeZone
            ? { htmlAttributes: { [TIME_ZONE_ATTRIBUTE]: i18nOptions.timeZone } }
            : {}),
        }),
      );
      const headers = new Headers(response.headers);
      // The transform changes the document's length and content.
      headers.delete("content-length");
      headers.delete("etag");
      return new Response(Readable.toWeb(transformed) as ReadableStream<Uint8Array>, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    });
  };

  return { handle, scope };
}
