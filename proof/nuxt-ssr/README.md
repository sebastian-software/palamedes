# Nuxt 4 demo

This application runs the Frontend Stage 2026 booking demo with
[`@palamedes/nuxt`](../../packages/nuxt/README.md), Nuxt 4.6.2, Vue 3.5.44,
Vite 8.3.4, and Nitro 2.13.5 on Node.js. It shares `EVENT` and the stylesheet
from `@palamedes/example-ui` with the other framework examples. English,
German, French, and Spanish messages live in `.vue` scripts and a Nitro API
handler.

The [`@palamedes/nuxt` reference](../../docs/api/nuxt.md) documents the setup,
the request policy, and the limits. This README covers running and checking
the demo.

## Run

Use the repository prerequisites in [CONTRIBUTING.md](../../CONTRIBUTING.md).
From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --dir proof/nuxt-ssr install --frozen-lockfile
pnpm --dir proof/nuxt-ssr extract
pnpm --dir proof/nuxt-ssr test
pnpm --dir proof/nuxt-ssr dev
```

Open <http://127.0.0.1:4073/?locale=de>. If Chromium is missing, run
`pnpm --dir proof/nuxt-ssr exec playwright install chromium` before the test.
The production output starts with
`NITRO_HOST=127.0.0.1 NITRO_PORT=4073 node proof/nuxt-ssr/.output/server/index.mjs`.

The application is its own pnpm workspace with its own lockfile. `link:`
dependencies test the checked-out Palamedes packages. TypeScript 6.0.3 is
pinned here because `vue-tsc` 3.3.13 does not run on TypeScript 7, which the main
workspace compiles with.

## What the application shows

[`nuxt.config.ts`](./nuxt.config.ts) registers the module.
[`server/palamedes.ts`](./server/palamedes.ts) is the request policy: it
resolves the locale with the shared demo policy and fixes the time zone to
`Europe/Berlin`. [`server/api/proof.get.ts`](./server/api/proof.get.ts) wraps
its work in `runWithI18n()`. Everything else is application code: a server
middleware that redirects to a locale path under the route strategy, a plugin
that marks documents as uncacheable, and the components.

The components contain no catalog loaders, manifest handling, or import-map
code. Deployment needs `.output` only; it does not read `.nuxt`, the source PO
files, or the native compiler.

## Verified behavior

`pnpm --dir proof/nuxt-ssr test` type-checks Nuxt's app, server, and build
configurations, runs the production build, and drives real browsers against
development and production servers. It checks:

- Translated SSR HTML, rendering without JavaScript, matching hydration,
  reactive ticket plurals and currency totals, cart actions, and server
  queries.
- Exactly three initial active-language component fragments, one more for an
  async component, and one more for a lazy Nuxt page. Reopening a component
  reuses its module; same-language routes stay in the document.
- Full document navigation for language controls, English fallback for
  unsupported input, and a narrow mobile viewport without overflow.
- Twenty-four overlapping page requests and twenty-four API requests per mode,
  mixing languages and artificial awaits to expose request-state leaks.
- A failed initial production catalog shows catalog-independent recovery UI;
  a failed async component reaches Vue's error component while booking stays
  usable.
- Native CLI extraction across component and Nitro source, with no catalog
  drift, and the production output running outside the checkout.

## Locale strategies

Started on its own, the application selects the locale from `?locale=`. The
hosted demos run the same build four times with `PALAMEDES_DEMO_STRATEGY` set
to `cookie`, `route`, `subdomain`, or `tld`; the shared policy is
`createDemoLocalePolicy` from `@palamedes/example-ui`. After `pnpm build`,
build and check all sixteen variants of the four demo applications with:

```sh
node scripts/build-component-demos.mjs
node scripts/verify-component-demos.mjs --local
```

The live URLs are listed in [demo deployments](../../docs/demo-deployments.md).
