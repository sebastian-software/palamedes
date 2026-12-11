# SvelteKit 3 demo

This application runs the Frontend Stage 2026 booking demo with
[`@palamedes/sveltekit`](../../packages/sveltekit/README.md), SvelteKit 3.1.0,
Svelte 5.57.2, Vite 8.2.2, and `@sveltejs/adapter-node` 6.0.0. It shares
`EVENT` and the stylesheet from `@palamedes/example-ui` with the other
framework examples. English, German, French, and Spanish messages live in
`.svelte` scripts and a server endpoint.

The [`@palamedes/sveltekit` reference](../../docs/api/sveltekit.md) documents
the setup, the hook, and the limits. This README covers running and checking
the demo.

## Run

Use the repository prerequisites in [CONTRIBUTING.md](../../CONTRIBUTING.md).
From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --dir proof/sveltekit-ssr install --frozen-lockfile
pnpm --dir proof/sveltekit-ssr extract
pnpm --dir proof/sveltekit-ssr test
pnpm --dir proof/sveltekit-ssr dev
```

Open <http://127.0.0.1:4075/?locale=de>. If Chromium is missing, run
`pnpm --dir proof/sveltekit-ssr exec playwright install chromium` before the test.
For production, run `pnpm --dir proof/sveltekit-ssr preview` after building.
Deployment requires `build/` and a `package.json` containing `{"type":"module"}`;
start `HOST=127.0.0.1 PORT=4075 node build/index.js` from their parent directory.

The application is its own pnpm workspace with its own lockfile. `link:`
dependencies test the checked-out Palamedes packages. TypeScript 6.0.3 is
pinned here because `svelte-check` 4.7.7 does not run on TypeScript 7, which the main
workspace compiles with.

## What the application shows

[`vite.config.ts`](./vite.config.ts) adds `palamedesSvelteKit()` before
SvelteKit and sets `paths: { relative: false }`.
[`src/hooks.server.ts`](./src/hooks.server.ts) creates the integration with
the shared demo locale policy and a fixed `Europe/Berlin` time zone, and
places it after an application hook that redirects to a locale path under the
route strategy and marks documents as uncacheable.

The booking page's server load calls the translated `/api/proof` endpoint;
the same endpoint handles the refresh button and reports its runtime language
before and after an artificial await. The components contain no catalog
imports, locale loaders, manifest handling, or import-map code.

## Verified behavior

`pnpm --dir proof/sveltekit-ssr test` checks types, builds the Node output,
and drives real browsers against development and production. It verifies:

- Translated SSR HTML and pages without JavaScript in all four languages,
  matching hydration, reactive ticket plurals, currency totals, cart actions,
  and endpoint refreshes.
- Three initial active-language component fragments, one lazy component
  fragment, and one lazy route fragment. Reopening a component reuses its
  module; same-language route changes stay in the document.
- Full document navigation for language controls, fallback for an unsupported
  language, and mobile rendering without horizontal overflow.
- Twenty-four overlapping page requests and twenty-four overlapping endpoint
  requests per mode, mixing all languages and awaits to expose state leaks.
- A failed initial production catalog reaches catalog-independent recovery UI;
  a lazy failure reaches the component's await-block error UI while booking
  stays usable.
- Native CLI extraction without drift, and a copied production build running
  outside the checkout without workspace dependencies or build tooling.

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
