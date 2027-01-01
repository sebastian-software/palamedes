# Localized Routes And Slugs

Palamedes provides an opt-in, catalog-driven workflow for localizing static URL
segments and MDX page slugs while keeping routing, middleware, navigation,
redirects, and authoritative locale selection in your application and router.

## Zero-Overhead Boundary

Localized route support is strictly opt-in:

- If your application does not import `@palamedes/core/routes` or
  `palamedes:routes`, Palamedes performs zero route manifest compilation, emits
  zero route chunks, and adds zero bytes to `@palamedes/core`,
  `@palamedes/core/compiled`, `@palamedes/core/macro`, or `@palamedes/runtime`.
- In Vite development mode, catalog edits invalidate `palamedes:routes` only
  when that virtual module was actually loaded in Vite's module graph.
- In the CLI, `pmds catalog compile --target js` performs no route manifest
  work unless `--routes-out <path>` is passed, and MDX slug extraction runs
  only when `mdx.extract-slugs: true` is configured.

## 1. Mark Canonical Routes With `defineRoute`

Use `defineRoute()` from `@palamedes/core/routes` to mark canonical route
patterns whose static segments should be extracted for translation:

```ts
import { defineRoute } from "@palamedes/core/routes";

export const PRODUCT_ROUTE = defineRoute("/products/:slug");
export const COMPARE_ROUTE = defineRoute("/products/compare");
export const ABOUT_ROUTE = defineRoute("/about");
```

`defineRoute()` is a zero-dependency identity function that returns the string
unchanged at runtime and preserves its literal TypeScript type. It is safe at
module top level and in unbundled Node files such as React Router
`app/routes.ts` without any compiler transform.

When `pmds extract` runs, it extracts each static segment under the
`"URL Slug"` gettext context and automatically skips dynamic parameter tokens
(`:param`, `$param`, `[param]`, `[...rest]`, `*`, `*splat`, `$`). An optional
segment such as `edit?` in React Router is extracted as `edit`:

```po
# src/locales/en.po
#. Static route segment from /products/:slug
msgctxt "URL Slug"
msgid "products"
msgstr ""

#. Static route segment from /about
msgctxt "URL Slug"
msgid "about"
msgstr ""
```

```po
# src/locales/de.po
msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "about"
msgstr "ueber-uns"
```

Mixed-source repositories work with per-catalog `source-locale` overrides in
`palamedes.yaml` (for example, an English product catalog alongside a German
legal catalog): every configured locale—including each catalog's source
locale—gets an explicit entry in `segmentsByLocale`.

## 2. Opt In To MDX Page Slugs

To translate MDX page slugs alongside your routes, enable `mdx.extract-slugs`
in `palamedes.yaml` (default `false`):

```yaml
mdx:
  extract-slugs: true
```

Or pass `mdx: { extractSlugs: true }` to `palamedes()` in `vite.config.ts`.

With `extract-slugs: true`:

- **Explicit frontmatter `slug`:** a page with `slug: getting-started` extracts
  `"getting-started"` under `msgctxt "URL Slug"`.
- **Filename-stem fallback:** a page that omits frontmatter `slug` derives its
  canonical slug from the filename stem (for example `docs/pricing.mdx` ->
  `"pricing"`), or the parent directory name for index files
  (`docs/installation/index.mdx` -> `"installation"`).
- **Compiled MDX exports:** the Vite MDX compiler exposes the canonical value
  on `frontmatter.slug` and resolves the active locale's translated slug via
  `getTranslatedFrontmatter().slug`.

Both explicit and fallback MDX slugs are stored under `msgctxt "URL Slug"` in
your PO or FCL catalogs and participate in `pmds audit` and compiled route
manifests.

## 3. Audit Route Slugs In CI

`pmds audit` automatically validates all `msgctxt "URL Slug"` entries across
configured locales:

- **`route-slug-invalid`:** rejects empty segments, leading/trailing or inner
  whitespace, control characters, path separators (`/` or `\`), query or hash
  delimiters (`?` or `#`), percent signs (write `über`, not `%C3%BCber`), dot
  segments (`.` or `..`), dynamic parameter syntax (`:`, `*`, `$`, `[`, `]`), and
  the reserved canonical name `__proto__`.
- **`route-slug-collision`:** rejects two distinct canonical `"URL Slug"`
  entries that translate to the same case-insensitive segment within a locale.
- **`route-slug-conflict`:** rejects multiple configured catalogs that assign
  different translations to the same canonical `"URL Slug"` segment in one
  locale (reported during manifest compilation).

```bash
pnpm exec pmds extract
pnpm exec pmds audit
```

Invalid or colliding slugs also fail `palamedes:routes` and
`pmds catalog compile --routes-out` builds with the same diagnostic codes.

## 4. Consume The Compiled Route Manifest

### Vite Builds: Lazy `palamedes:routes` Virtual Module

Inside any Vite-bundled application, import the virtual module directly:

```ts
import routeManifest, { routeManifestData } from "palamedes:routes";
```

- **Strictly lazy:** `@palamedes/vite-plugin` runs `compileRouteManifest()`
  only when a module imports `palamedes:routes`.
- **Compact and parser-free:** the generated module imports only
  `createRouteManifest` from `@palamedes/core/routes` and contains only static
  `segmentsByLocale` maps—zero UI strings and zero ICU formatters. Extracted MDX
  slugs are part of these maps.
- **TypeScript support:** `@palamedes/vite-plugin` ships ambient declarations
  for `palamedes:routes` with its package types (if your application source
  files do not reference `@palamedes/vite-plugin`, add
  `/// <reference types="@palamedes/vite-plugin" />` to `env.d.ts`).
- **Dev HMR:** editing a `.po` or `.fcl` catalog file invalidates
  `palamedes:routes` across active Vite environments only when that virtual
  module is present in the environment's module graph.

### Unbundled Node Files: `pmds catalog compile --routes-out`

Config files executed directly by Node outside Vite (such as React Router
`app/routes.ts` or standalone scripts) cannot import Vite virtual modules.
Compile a static ESM route manifest module alongside your catalogs instead:

```bash
pnpm exec pmds catalog compile \
  --target js \
  --output .palamedes/catalogs \
  --routes-out .palamedes/routes.mjs
```

The module exports the same `routeManifestData` as `palamedes:routes`. Pass it to
`createRouteManifest()` from `@palamedes/core/routes`:

```ts
import { createRouteManifest } from "@palamedes/core/routes";
import { routeManifestData } from "./.palamedes/routes.mjs";

export const routeManifest = createRouteManifest(routeManifestData);
```

### Parameter Values That Equal A Route Segment

A compiled manifest knows the translated segments, but not which part of a URL
is a parameter. If `/pricing` is a route and a product is called `pricing` too,
`/de/produkte/pricing` looks like a mix of two languages. Pass your canonical
patterns as `routes`, and parameter values stay as they are:

```ts
import { createRouteManifest } from "@palamedes/core/routes";
import { routeManifestData } from "palamedes:routes";
import { ABOUT_ROUTE, COMPARE_ROUTE, PRODUCT_ROUTE } from "./routes";

export const routeManifest = createRouteManifest({
  ...routeManifestData,
  routes: [PRODUCT_ROUTE, COMPARE_ROUTE, ABOUT_ROUTE],
});

routeManifest.delocalizePath("/produkte/pricing", "de"); // "/products/pricing"
```

- `localizePath()` and `delocalizePath()` look for the most specific pattern and
  translate only its static segments. From left to right, static segments win
  over parameters, and parameters win over splats. TanStack Router and SvelteKit
  choose the same way. React Router scores the whole pattern instead, so it can
  choose another one if several fit: for `/p/x/y` it prefers `/:a/x/y` to
  `/p/:b/:c`.
- Write the patterns without a locale prefix: `/products/:slug`, not
  `/$locale/products/$slug`. The parameter syntax of your router works, but a
  parameter has to fill a whole segment. Optional parameters and splats are only
  allowed at the end. `createRouteManifest()` rejects anything else, such as
  `/blog/:year?/archive`. List both variants instead: `/blog/archive` and
  `/blog/:year/archive`.
- SvelteKit matchers aren't evaluated: `[id=integer]` counts as `[id]`.
- Matching ignores case, as TanStack Router and React Router do by default. Only a
  segment in its exact spelling is translated, so `delocalizePath()` returns
  `null` for `/Produkte/pricing`.
- A path that matches no pattern is translated segment by segment, as without
  `routes`. The same goes for a path without a leading slash.
- A parameter can't share its value with a static segment next to it. With
  `/products/compare` and `/products/:slug`, no product can be called `compare`
  or its German translation.
- Translated MDX slugs are segments of the same table. If a pattern matches the
  path of an MDX page, its slug counts as a parameter value and isn't translated.
  Leave out the dynamic route of these pages, such as `/docs/:slug`, and every
  catch-all that covers them, such as `/*`.

Without `routes`, a parameter value must not equal any canonical or translated
segment.

## 5. Connect Native Framework Router Hooks

Palamedes does not wrap `<Link>`, replace router middleware, or take over
navigation. Instead, `@palamedes/core/routes` provides pure adapters for
framework-native hooks.

### TanStack Router / TanStack Start (`createTanStackRewrite`)

Pass `createTanStackRewrite(routeManifest, controls)` directly to
`createRouter({ rewrite })`:

```ts
import { createRouter } from "@tanstack/react-router";
import { defineLocaleControls } from "@palamedes/core/locale";
import { createTanStackRewrite } from "@palamedes/core/routes";
import routeManifest from "palamedes:routes";
import { routeTree } from "./routeTree.gen";

const locales = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
});

export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: createTanStackRewrite(routeManifest, locales),
  });
}
```

- `input` rewrites `/de/produkte/widget` to the canonical route
  `/de/products/widget` (or `/products/widget` in host-based `domain`,
  `subdomain`, and `tld` modes).
- `output` rewrites internal canonical paths back to `/de/produkte/widget`.
- Cross-locale mismatches (such as `/de/products/widget` when `"products"`
  translates to `"produkte"` in `de`) return the unchanged URL by default so
  your router can 404 or redirect via `onMismatch`.

If your route tree has no `$locale` segment but your URLs do, set
`preserveLocalePrefix: false`. The router then only sees `/products/widget`, so
`output` needs `resolveLocale` to know which locale to put back. In TanStack
Start, take it from the request on the server and from `<html lang>` in the
browser:

```ts
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

const currentLocale = createIsomorphicFn()
  .server(() => locales.extractLocaleFromPath(new URL(getRequest().url).pathname))
  .client(() => locales.normalizeLocale(document.documentElement.lang));

const rewrite = createTanStackRewrite(routeManifest, locales, {
  preserveLocalePrefix: false,
  resolveLocale: currentLocale,
});
```

- `input` always removes the locale from the URL, and `output` always adds the one
  from `resolveLocale`. The first segment can therefore be a parameter that looks
  like a locale, as in `/$country/pricing`.
- Return `null` from `resolveLocale` only if the URL of the current page has no
  locale. `output` then adds none, so a page that does have one would lose it.
- If your app runs under a `basepath`, the request URL still contains it. Remove it
  before you call `extractLocaleFromPath()`.
- A URL with canonical segments, such as `/de/products/widget`, opens the product
  route, and TanStack Start redirects it to `/de/produkte/widget`.
- Link to other languages with a plain `<a href>`: client-side navigation would
  add the current page's locale again.

### SvelteKit (`createSvelteKitReroute`)

Export `reroute` from `src/hooks.ts`:

```ts
import { defineLocaleControls } from "@palamedes/core/locale";
import { createSvelteKitReroute } from "@palamedes/core/routes";
import routeManifest from "palamedes:routes";

const locales = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
});

export const reroute = createSvelteKitReroute(routeManifest, locales);
```

By default, `createSvelteKitReroute` strips the leading `/{locale}` prefix so
`src/routes/products/[slug]/+page.svelte` matches `/de/produkte/widget`
directly. Pass `{ preserveLocalePrefix: true }` if your route tree uses a
`src/routes/[locale]/...` root parameter folder.

### React Router (`expandLocalizedRoutes` in `app/routes.ts`)

Because `app/routes.ts` runs in Node before Vite bundles your app, load the
compiled manifest emitted by `--routes-out` and expand your canonical routes
purely at build time:

```ts
import { route, type RouteConfig } from "@react-router/dev/routes";
import { createRouteManifest, defineRoute, expandLocalizedRoutes } from "@palamedes/core/routes";
import { routeManifestData } from "../.palamedes/routes.mjs";

const manifest = createRouteManifest(routeManifestData);

const canonicalRoutes = [
  { id: "product", path: defineRoute("/products/:slug"), file: "routes/product.tsx" },
  { id: "about", path: defineRoute("/about"), file: "routes/about.tsx" },
];

export default expandLocalizedRoutes(manifest, canonicalRoutes).map((entry) =>
  route(entry.path!, entry.file, { id: entry.id }),
) satisfies RouteConfig;
```

## 6. SEO Links, Mismatch Suggestions, And Client-Bundle Boundary

Use `routeManifest.alternates(canonicalPath, { availableLocales })` to produce
an `O(locales)` map of the current page's localized pathnames, and pass it as
`pathnames` to `controls.seoLinks()` and `controls.suggest()` from
`@palamedes/core/locale`:

```ts
const pathnames = routeManifest.alternates("/products/widget", {
  availableLocales: ["en", "de"],
});
// { en: "/products/widget", de: "/produkte/widget" }

const seoLinks = locales.seoLinks({
  locale: currentLocale,
  pathname: pathnames[currentLocale]!,
  pathnames,
});

const suggestion = locales.suggest({
  currentLocale,
  acceptLanguageHeader,
  cookieHeader,
  pathname: requestUrl.pathname,
  pathnames,
});
```

- When `pathnames` is supplied, `seoLinks()` emits alternates only for locales
  present in `pathnames`, uses `pathnames[locale]` for the canonical URL, and
  omits `x-default` if `xDefaultLocale` is unavailable on that page.
- `suggest()` uses `pathnames[recommendedLocale]` for `recommendedUrl` and
  returns `null` if the recommended locale is absent from `pathnames`.
- With locale-prefixed URLs, both replace a first segment that looks like a locale.
  If a path can start with such a parameter, as in `/$country/pricing`, add the
  prefix yourself: pass `/de/en/preise` instead of `/en/preise`.

### What Ends Up In The Client Bundle

A compiled manifest has a single table, `segmentsByLocale`. It holds the segments
from `defineRoute()` and, with `mdx.extract-slugs: true`, the slug of every MDX
page in every locale. TanStack Router and SvelteKit run their rewrite hooks in
the browser as well, so importing `palamedes:routes` there puts the whole table
into the client bundle, and every new page makes it larger.

- Components that only link to the current page in other locales, such as a
  locale switcher, don't need the manifest. Call `routeManifest.alternates(...)`
  on the server and send them the result.
- Keep hundreds of article slugs out of the compiled table: leave
  `mdx.extract-slugs` off and pass the slugs as `contentSlugsByLocale` to your own
  `createRouteManifest()` call, in a module that only server code imports.
  `localizeSlug()` and `delocalizeSlug()` read that table. A compiled manifest
  never contains it, so both return `null` there.

## 7. Guard Published URLs With `diffPublishedRoutes`

Translating a URL segment after launch changes public URLs and can break
indexed links. Record your published URLs per release as a
`PublishedRouteSnapshot` (`Record<Locale, Record<pageId, path>>`) and compare
each build with `diffPublishedRoutes()` in CI:

```ts
import { diffPublishedRoutes } from "@palamedes/core/routes";

const diff = diffPublishedRoutes(previousSnapshot, currentSnapshot, {
  previousRedirects,
});

if (diff.hasErrors) {
  // Reject removed published routes (`published-path-removed`)
  // or redirects colliding with a live route (`redirect-collision`).
  throw new Error(JSON.stringify(diff.diagnostics, null, 2));
}

// `diff.moved` warns on renamed published URLs (`published-path-moved`).
// `diff.redirects` provides chain-collapsed 301 descriptors (`A -> B -> C`
// collapses to `A -> C`) to feed into your host's redirect rules.
```

Your host (framework middleware, reverse proxy, CDN edge rules, or static
`_redirects`) still owns serving the resulting `301` responses.

## Related Documentation

- [Locale Strategies And URL Policies](./locale-strategies.md)
- [Multilingual URL And Domain Strategies](./multilingual-url-strategies.md)
- [MDX Messages](./mdx.md)
- [Configuration Reference](./configuration.md)
- [`@palamedes/core` API Reference](./api/core.md#localized-routes-preview)
- [`@palamedes/vite-plugin` API Reference](./api/vite-plugin.md)
