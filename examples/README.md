# Palamedes Example Matrix

These examples are the strongest visible proof that Palamedes is more than a
single-framework integration.

They prove the current Palamedes story across eight server-capable framework
families, two browser-rendered ones, and four locale strategies while
preserving the same underlying runtime and identity model. A focused Vite
example separately proves the first-class MDX build pipeline.

The matrix is a verification surface, not an assumption that one application
uses all of these frameworks. Each example is independently useful as a
reference for its own host and locale strategy.

`examples/` holds 30 apps: the 25 of the verification matrix defined in
[`scripts/example-matrix.mjs`](../scripts/example-matrix.mjs) — 24 server
framework/locale-strategy combinations plus the Vite MDX proof —, the 4
single-build demos for Vue, Nuxt, Svelte, and SvelteKit defined in
[`scripts/component-demos.mjs`](../scripts/component-demos.mjs), and the
focused Node backend fixture described below, which is verified on its own.
Every count on this page is derived from those files and enforced by
`pnpm check:example-matrix`.

The matrix is intended to be run locally and validated in CI — that remains the
canonical verification path. The `Example Verification` workflow smoke-tests
all 25 matrix examples on relevant pull requests and `main` pushes. Those runs
and the weekly run also exercise 25 browser-capable examples with Playwright,
including all four full-stack Remix locale strategies. Manual dispatch can opt
into browser verification with `run_browser`.
Public demo URLs are documented as the live reference surface, but reachability
depends on the hosting and DNS rows in
[docs/demo-deployments.md](../docs/demo-deployments.md).

The server-framework matrix uses the same compiled-only application runtime as
production: macros author source messages, and the host adapters deliver the
compiled active-locale dependencies. The focused Vite MDX example adds the
end-to-end parser-free build proof through the package root entrypoints.

This file is the canonical documentation for the full matrix. Individual
example READMEs are optional and should stay short; add one only when a specific
example needs local setup notes that do not belong in the shared matrix guide.

## What This Matrix Proves

- one i18n mental model across Next.js, TanStack Start, Solid, Waku, React Router, full-stack Remix v3, Vue, Nuxt, Svelte, and SvelteKit
- one runtime story with request-local server i18n plus client interaction
- one message identity story through source-string-first `.po` workflows
- one proof surface with browser verification, screenshots, and SSR checks
- one three-page Vite handbook proving linked, runtime-translated `.mdx` modules

## Focused MDX Proof

[examples/vite-mdx](./vite-mdx) is a standalone React/Vite documentation
application rather than another locale-routing matrix row. Its three linked
MDX pages exercise rich text, expressions, JSX components, translated
attributes, image alt text, code metadata, catalog extraction, production
compilation, and an English/German/French switch that navigates between documents.

Run its full build and browser contract with:

```bash
pnpm verify:examples -- --id vite-mdx
```

That is the real point of the matrix. It is not a pile of demos. It is the
evidence behind the claim that Palamedes stays coherent across frameworks.

## Focused Node Backend Proof

[examples/node-backend](./node-backend) is intentionally outside the 25-app
locale-strategy matrix. It is a plain Node backend without a UI framework: an
async booking service with `t` and `plural` macros, a localized CLI, and the
same endpoint in Express and Hono. `vite build` with
`@palamedes/vite-plugin` compiles the macros and bundles the catalogs,
frameworks, and runtime into `dist/`. The tests copy `dist/` to an empty
directory and run it with plain `node`. The same application code also runs
without a bundler through runtime macros, and the same suite runs it under
plain `node` type stripping and as plain `tsc` output.

```bash
pnpm test:node-backend
```

## Single-Build Component Demos

[examples/vue](./vue), [examples/nuxt](./nuxt), [examples/svelte](./svelte),
and [examples/sveltekit](./sveltekit) each run the shared booking demo from one
build. `PALAMEDES_DEMO_STRATEGY` selects the cookie, route, subdomain, or TLD
strategy at start, so the hosted matrix runs every build four times. Vue and
Svelte render in the browser; Nuxt and SvelteKit render on the server through
`@palamedes/nuxt` and `@palamedes/sveltekit`.

They are pnpm workspaces of their own, excluded from the main workspace,
because `vue-tsc` and `svelte-check` need TypeScript 6. After `pnpm build`:

```bash
pnpm --dir examples/nuxt install --frozen-lockfile
pnpm --dir examples/nuxt test
node scripts/build-component-demos.mjs
node scripts/verify-component-demos.mjs --local
```

Each directory's README lists what its browser suite verifies.

## Live Reference URLs

The canonical framework-by-strategy URL matrix, reachability notes, and hosting
ownership live in [Demo Deployments](../docs/demo-deployments.md). It is the
source of truth for public URLs because DNS and deployment state can change
without changing the local example contracts.

All ten framework families have live cookie, route, subdomain, and TLD demos:
six with one app per strategy, and Vue, Nuxt, Svelte, and SvelteKit with one
app each that serves all four.
[Vite MDX](https://vite-mdx.examples.palamedes.dev) is also live.

Try a cookie demo such as
[nextjs-cookie](https://nextjs-cookie.examples.palamedes.dev), or a route demo
such as [Waku in German](https://waku-route.examples.palamedes.dev/de). For how
each strategy encodes and switches locale, see
[Locale Strategies](../docs/locale-strategies.md).

## Locale Strategy Matrix

### Cookie-Derived Locale

- [examples/nextjs-cookie](./nextjs-cookie)
- [examples/tanstack-cookie](./tanstack-cookie)
- [examples/solid-cookie](./solid-cookie)
- [examples/waku-cookie](./waku-cookie)
- [examples/react-router-cookie](./react-router-cookie)
- [examples/remix-cookie](./remix-cookie)

These examples prove:

- first-visit locale detection from `Accept-Language`
- cookie persistence after an explicit locale switch
- SSR with a request-local Palamedes i18n instance
- checked-in PO catalogs delivered by the adapter in real app builds
- localized server-side actions or server functions

### Route-Derived Locale

- [examples/nextjs-route](./nextjs-route)
- [examples/tanstack-route](./tanstack-route)
- [examples/solid-route](./solid-route)
- [examples/waku-route](./waku-route)
- [examples/react-router-route](./react-router-route)
- [examples/remix-route](./remix-route)

These examples prove:

- locale in the URL via `/:locale/...`
- host/domain mapping as an extension of the route model
- wrong-locale or wrong-domain detection via a visible info bar
- redirect/switch CTA generation without automatic redirects
- SSR with localized server actions or server functions

### Subdomain-Derived Locale

- [examples/nextjs-subdomain](./nextjs-subdomain)
- [examples/tanstack-subdomain](./tanstack-subdomain)
- [examples/solid-subdomain](./solid-subdomain)
- [examples/waku-subdomain](./waku-subdomain)
- [examples/react-router-subdomain](./react-router-subdomain)
- [examples/remix-subdomain](./remix-subdomain)

These examples prove:

- the leftmost DNS label as the authoritative locale (`de.<app>` -> `de`), no `/:locale/...` prefix
- `resolve({ strategy: "subdomain", requestHost })` with a base-domain-independent `hosts: { mode: "subdomain" }` config
- `Accept-Language` mismatch detection via the same visible info bar
- locale switching as a full document load to the sibling host (leftmost label swapped)
- SSR with localized server actions or server functions

### TLD-Derived Locale

- [examples/nextjs-tld](./nextjs-tld)
- [examples/tanstack-tld](./tanstack-tld)
- [examples/solid-tld](./solid-tld)
- [examples/waku-tld](./waku-tld)
- [examples/react-router-tld](./react-router-tld)
- [examples/remix-tld](./remix-tld)

These examples prove:

- the rightmost DNS label (TLD) as the authoritative locale (`.de` → de), no `/:locale/...` prefix
- three-level resolution: automatic when country code equals language code, explicit tld map for others, otherwise `Accept-Language` or default
- the generic `.com` mapped to `en` via an explicit `tld` override (authoritative)
- `resolve({ strategy: "tld", requestHost })` with `hosts: { mode: "tld", tld: { com: "en" }, defaultTld: "com" }`
- locale switching as a full document reload with the TLD swapped
- SSR with localized server actions or server functions

## Shared Runtime Model

The five established UI-adapter families (Next.js, TanStack Start, Solid,
Waku, and React Router) use the same public Palamedes stack:

- `@palamedes/core`
- `@palamedes/react` or `@palamedes/solid`
- `@palamedes/runtime`
- `@palamedes/vite-plugin` or `@palamedes/next-plugin`
- the host adapter where the framework needs one: `@palamedes/tanstack`,
  `@palamedes/waku`, or `@palamedes/react-router`

Remix v3 uses its own UI and asset runtime rather than the React-based shared
`@palamedes/example-ui` package, so its examples intentionally do not visually
match the React/Solid matrix. All four prove checked-in `.po` catalogs,
request-local i18n, and locale navigation through Remix's default Node loader.
All four Remix examples also prove the post-compile browser asset loader,
document catalog bootstrap, hydration, ordinary and rich Remix UI macros, and
browser interaction through `@palamedes/remix`, `@palamedes/core`,
`@palamedes/core-node`, and `@palamedes/runtime`.

The matrix does not only prove core/runtime behavior. It also proves
`buildLocaleSwitchItems()` from both first-party UI packages.

Those helpers stay headless on purpose. The examples still own routing, form
submission, and locale policy, but they no longer need to reimplement the same
frontend substrate in each app.

All 24 server-framework examples render the same booking ("Frontend Stage
2026"). They share one stylesheet and the same event data; Remix uses its native
component runtime for the same ticket controls, ICU formatting, and server
locale proof. Its additional browser, Frames, and recovery proofs stay intact.
Vite MDX remains a separate handbook demo.

- [packages/example-ui](../packages/example-ui) — one `styles.css` and the `EVENT` content, loaded by all 24 booking demos

The booking demos support English, German, Spanish, and French in all four
locale strategies. Vite MDX supports English, German, and French. Each language
switch navigates to a new document, preserving the current MDX page where
applicable.

The booking surfaces every common i18n need in a real context: translated
copy, plural seat counts, a personalized greeting variable, and locale-aware
number, currency, date, and time formatting through ICU message arguments
(`{amount, number, ::currency/EUR}`, `{when, date, full}`). A locale switch
loads one coherent new document for all of it.

Each demo wires its locale controls through the public
[`@palamedes/core/locale`](../packages/core/src/locale.ts) surface
(`defineLocaleControls`), so locale resolution, the deliberate-choice cookie,
and the suggestion decision are shared library code rather than a per-demo copy.

## Catalog Loading And Bundle Size

No example imports a catalog file or keeps a locale-to-loader map. The adapter
derives each module's compiled messages from `palamedes.yaml` and the browser
loads only the active locale's fragments, so copied app code needs no catalog
imports either.

For Next.js with PO catalogs, the automatic catalog delivery demonstrated by
`nextjs-cookie` delivers only the active locale's fragments for the evaluated
client module graph without any option.

The other Next.js examples use the same automatic delivery. Their locale
links deliberately use full document navigation, so they need neither live
hooks nor static imports of every catalog.

## Verification

Workspace-level example builds:

```bash
pnpm build:examples
```

Central example verification:

```bash
pnpm verify:examples
pnpm verify:examples -- --framework nextjs
pnpm verify:examples -- --strategy route
```

Versioned browser screenshots:

```bash
pnpm capture:example-screenshots
pnpm capture:example-screenshots -- --id nextjs-cookie
```

The verifier runs in two layers:

- fast Node-based smoke checks from [scripts/verify-examples.mjs](../scripts/verify-examples.mjs)
- browser interaction checks from `Vitest` using direct `Playwright` automation against the running apps

Together they cover:

- SSR output
- first-visit `Accept-Language` handling
- route-locale rendering
- host/domain mismatch banners
- canonical redirect/switch targets
- locale switching
- localized server action or server function output after interaction

`Example Verification` runs the smoke layer across the complete 25-example
matrix on relevant pull requests and `main` pushes, including the deterministic
request-scope concurrency checks for React Router, Solid, TanStack Start,
and Waku. It runs the Playwright layer for its 25 browser-capable examples on
relevant pull requests, `main` pushes, the weekly schedule, and manual dispatch
when a maintainer selects `run_browser`.
All four Remix strategies include SSR, browser interaction, Frames, full-document
locale navigation, reloads, and initial/lazy catalog recovery under CSP.

For the decision model behind cookie, route, subdomain, tld, and domain handling, see:

- [docs/locale-strategies.md](../docs/locale-strategies.md)
- [docs/framework-example-notes.md](../docs/framework-example-notes.md)
- [docs/example-screenshots/README.md](../docs/example-screenshots/README.md)
- [docs/demo-deployments.md](../docs/demo-deployments.md)

## Default Dev Ports

The example scripts use a fixed port layout so the apps can run in parallel:

- `4010` `nextjs-cookie`
- `4011` `nextjs-route`
- `4012` `nextjs-subdomain`
- `4013` `nextjs-tld`
- `4020` `tanstack-cookie`
- `4021` `tanstack-route`
- `4022` `tanstack-subdomain`
- `4023` `tanstack-tld`
- `4030` `waku-cookie`
- `4031` `waku-route`
- `4032` `waku-subdomain`
- `4033` `waku-tld`
- `4040` `react-router-cookie`
- `4041` `react-router-route`
- `4042` `react-router-subdomain`
- `4043` `react-router-tld`
- `4050` `solid-cookie`
- `4051` `solid-route`
- `4052` `solid-subdomain`
- `4053` `solid-tld`
- `4060` `remix-cookie`
- `4061` `remix-route`
- `4062` `remix-subdomain`
- `4063` `remix-tld`
- `4070` `vite-mdx`
