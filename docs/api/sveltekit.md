# `@palamedes/sveltekit`

`@palamedes/sveltekit` connects Palamedes to SvelteKit: a server `handle` hook
that gives every request its own i18n instance, and a Vite preset that
compiles macros in `.svelte` components and server modules.

## Installation

```sh
pnpm add @palamedes/core @palamedes/runtime
pnpm add -D @palamedes/sveltekit @palamedes/cli
```

The adapter supports `@sveltejs/kit@^3.1.0` on Node.js 24.3.0 or newer. The
demo application verifies SvelteKit 3.1.0 with Svelte 5.57.2, Vite 8.2, and
`@sveltejs/adapter-node` 6.0.0. The package is ESM-only.

## Setup

Add the preset before `sveltekit()` in `vite.config.ts`:

```ts
import { palamedesSvelteKit } from "@palamedes/sveltekit/vite";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [palamedesSvelteKit(), sveltekit({ adapter: adapter(), paths: { relative: false } })],
});
```

`paths: { relative: false }` is required: the catalog import map needs
root-relative asset URLs. `palamedesSvelteKit(options?)` accepts the same
options as [`palamedesSvelte()`](./svelte.md#setup).

Create the integration in `src/hooks.server.ts`. The application keeps its
locale policy; the adapter loads the compiled catalog for that locale:

```ts
import { createSvelteKitI18n } from "@palamedes/sveltekit";

const i18n = createSvelteKitI18n({
  resolveLocale: (event) => (event.url.searchParams.get("locale") === "de" ? "de" : "en"),
  i18nOptions: { timeZone: "Europe/Berlin" },
});

export const handle = i18n.handle;
```

`resolveLocale` receives SvelteKit's request event, so it can read a cookie, a
path segment, or the host. Combine `i18n.handle` with other hooks through
`sequence()` from `@sveltejs/kit/hooks`; a hook that redirects to a locale
path belongs before it.

Describe the catalogs in `palamedes.yaml`, and include the source directory:

```yaml
locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [src]
```

## What the hook does

For every request the hook resolves the locale, creates a fresh i18n instance
over the shared server catalog, and runs SvelteKit's `resolve` inside that
request scope. Page rendering, server `load` functions, form actions, and
endpoints therefore read the request's locale, also after an `await`:

```ts
// src/routes/api/proof/+server.ts
import { t } from "@palamedes/core/macro";
import { getI18n } from "@palamedes/runtime";

export const GET = () => {
  const locale = getI18n().locale;
  return Response.json({ message: t`Server query confirmed locale ${locale}.` });
};
```

HTML responses pass through catalog delivery. The hook writes the locale to
`<html lang>` and the time zone from `i18nOptions` to
`<html data-palamedes-time-zone>`, and adds the locale's catalog import map
before SvelteKit's hydration imports run. Components then load the compiled
messages of the document's locale before they execute. The application imports
no catalogs and writes no import map. Responses that are not HTML are returned
unchanged.

A language switch navigates to a new document
([ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md)). Links
within one language stay in the client router.

## Options

`createSvelteKitI18n(options)`:

| Option            | Type                                   | Meaning                                                                                                   |
| ----------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `resolveLocale`   | `(event) => string \| Promise<string>` | Required. Picks the locale for a request.                                                                 |
| `i18nOptions`     | object or `(event, locale) => object`  | `createI18n` options other than the locale, such as `timeZone`.                                           |
| `catalogDelivery` | object or `false`                      | Delivery options below. `false` leaves documents untouched, for a host that writes the import map itself. |

`catalogDelivery`:

| Option            | Default         | Meaning                                                                              |
| ----------------- | --------------- | ------------------------------------------------------------------------------------ |
| `clientDirectory` | `build/client`  | The built client directory, resolved from the process working directory.             |
| `development`     | build mode      | Skip the client manifest. Defaults to whether Vite built the server for development. |
| `manifestName`    | generated name  | The catalog manifest's filename in a custom Vite output.                             |
| `errorHtml`       | generic message | Trusted markup shown when a browser catalog fails to load.                           |

The result has `handle` and `scope`, the adapter's server i18n scope.

## What is verified

The [demo application](../../proof/sveltekit-ssr/README.md) runs the shared
booking demo in English, German, French, and Spanish. Its browser suite covers
development and production: translated HTML without JavaScript, matching
hydration, lazy components and routes, endpoint macros, 24 overlapping page
requests and 24 overlapping endpoint requests with mixed locales, document
navigation on a language switch, and recovery from failed initial and lazy
catalog delivery. The production build also runs from a directory outside the
checkout, without source catalogs or build tooling. The
[live demos](../demo-deployments.md) run all four locale strategies:
cookie, route, subdomain, and top-level domain.

## Limits

- Deployments are verified with `@sveltejs/adapter-node`, mounted at the
  root of their origin. Other adapters, a `paths.base`, and assets on a CDN
  are not verified.
- The production server reads `build/client` relative to its working
  directory; start it from the directory that contains `build/`, or set
  `catalogDelivery.clientDirectory`.
- Prerendering, streamed `load` promises, and remote functions are not
  verified.
- The import map and readiness script carry no CSP nonce.
- The [component limits of `@palamedes/svelte`](./svelte.md#limits) apply:
  macros in scripts only, no rich-text component, no catalog HMR.
