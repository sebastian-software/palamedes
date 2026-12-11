# `@palamedes/nuxt`

`@palamedes/nuxt` is a Nuxt module. It compiles macros in Vue single-file
components and Nitro server code, gives every rendered request its own i18n
instance, and delivers the request locale's catalogs to the browser before
hydration.

## Installation

```sh
pnpm add @palamedes/core @palamedes/nuxt @palamedes/runtime
pnpm add -D @palamedes/cli
```

The module supports Nuxt `^4.6.0` on Node.js 24.3.0 or newer. The demo
application verifies Nuxt 4.6.2 with Vue 3.5.44, Vite 8.3, and Nitro 2.13.5.
The package is ESM-only.

## Setup

Register the module in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ["@palamedes/nuxt"],
});
```

Create the request policy in `server/palamedes.ts`. The application keeps its
locale policy; the module loads the compiled catalog for that locale:

```ts
import { getQuery } from "h3";
import { defineRequestI18n } from "@palamedes/nuxt/request";

export default defineRequestI18n({
  resolveLocale: (event) => (getQuery(event).locale === "de" ? "de" : "en"),
  i18nOptions: { timeZone: "Europe/Berlin" },
});
```

`resolveLocale` receives the H3 event, so it can read a cookie, a path
segment, or the host. `i18nOptions` holds `createI18n` options other than the
locale; it may also be a function of the event and the resolved locale. A
redirect to a locale path belongs in the application's own server middleware.

Describe the catalogs in `palamedes.yaml`, and include the application and
server directories:

```yaml
locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [app, server]
```

## Module options

Options live under the `palamedes` key of `nuxt.config.ts`.

| Option          | Default                 | Meaning                                              |
| --------------- | ----------------------- | ---------------------------------------------------- |
| `request`       | `"~~/server/palamedes"` | The request policy file. Nuxt aliases are supported. |
| `failOnMissing` | `false`                 | Fail the build when a message has no translation.    |

The build fails with a message that names the file when the request policy
file does not exist.

## Components and pages

Write messages with the core macros in script blocks, as described for
[`@palamedes/vue`](./vue.md#author-messages-in-components):

```vue
<script setup lang="ts">
import { t } from "@palamedes/core/macro";
import { getI18n } from "@palamedes/runtime";

const title = t`Choose your tickets`;
const locale = getI18n().locale;
</script>

<template>
  <h1>{{ title }}</h1>
</template>
```

For each rendered request the module resolves the locale, creates a fresh
i18n instance over the shared server catalog, and activates it for the
render. It writes the locale to `<html lang>`, the time zone to
`<html data-palamedes-time-zone>`, and the locale's catalog import map into
the document. In the browser the module initializes the same locale after
Nuxt revives its payload and before page setup. Components load the compiled
messages of the document's locale before they run, including async components
and lazy pages. The application imports no catalogs and writes no import map.

A language switch navigates to a new document
([ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md)). Links
within one language stay in the Nuxt router.

## Nitro handlers

Macros also compile in `server/` code. Wrap a handler's work in
`runWithI18n()` to give it the request's i18n instance, resolved by the same
request policy:

```ts
// server/api/proof.get.ts
import { defineEventHandler } from "h3";
import { t } from "@palamedes/core/macro";
import { runWithI18n } from "@palamedes/nuxt/server";
import { getI18n } from "@palamedes/runtime";

export default defineEventHandler((event) =>
  runWithI18n(event, () => {
    const locale = getI18n().locale;
    return { message: t`Server query confirmed locale ${locale}.` };
  }),
);
```

The instance stays the same across awaits inside `work`. Import
`@palamedes/nuxt/server` from Nitro code only.

## What is verified

The [demo application](../../proof/nuxt-ssr/README.md) runs the shared booking
demo in English, German, French, and Spanish. Its browser suite covers
development and production: translated HTML without JavaScript, matching
hydration, lazy components and pages, Nitro API handlers, 24 overlapping page
requests and 24 overlapping API requests with mixed locales, document
navigation on a language switch, and recovery from failed initial and
async-component catalog delivery. The production output also runs from a
directory outside the checkout: it needs `.output` only, not the source
catalogs or the native compiler. The
[live demos](../demo-deployments.md) run all four locale strategies:
cookie, route, subdomain, and top-level domain.

## Limits

- Deployments are verified with Nitro's `node-server` preset, mounted at the
  root of their origin. The module sets Vite's `base` to `/` in production,
  because the catalog import map needs absolute URLs. An `app.baseURL`, assets
  on a CDN, and other Nitro presets are not verified.
- Prerendering, streaming, and server islands are not verified.
- The import map and readiness script carry no CSP nonce.
- The [component limits of `@palamedes/vue`](./vue.md#limits) apply: macros in
  scripts only, no rich-text component, no catalog HMR.
- The module establishes Nuxt support. It does not establish support for
  other Vue server-rendering hosts.
