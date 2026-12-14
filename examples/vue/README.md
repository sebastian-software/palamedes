# Vue 3 + Vite demo

This application runs the Frontend Stage 2026 booking demo with
[`@palamedes/vue`](../../packages/vue/README.md), Vue 3.5.44, and Vite 8.2. It
shares `EVENT` and the stylesheet from `@palamedes/example-ui` with the other
framework examples. Messages are written directly inside Vue single-file
components, and the application renders in the browser.

The [`@palamedes/vue` reference](../../docs/api/vue.md) documents the setup,
the authoring rules, and the limits. This README covers running and checking
the demo.

## Run

Use the repository prerequisites in [CONTRIBUTING.md](../../CONTRIBUTING.md).
From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --dir examples/vue install --frozen-lockfile
pnpm --dir examples/vue extract
pnpm --dir examples/vue test
pnpm --dir examples/vue dev
```

Open <http://127.0.0.1:4072/?locale=de>. If Chromium is missing, run
`pnpm --dir examples/vue exec playwright install chromium` before the test.

The application is its own pnpm workspace with its own lockfile. `link:`
dependencies test the checked-out Palamedes packages. TypeScript 6.0.3 is
pinned here because `vue-tsc` 3.3.13 does not run on TypeScript 7, which the main
workspace compiles with.

## What the application shows

[`vite.config.ts`](./vite.config.ts) adds `palamedesVue()` before the Vue
plugin. The components import `t` and `plural` from `@palamedes/core/macro`
in their script blocks; there are no catalog imports and no runtime setup.
`pmds extract` discovers the `.vue` files through `include: [src]` and records
36 source messages with their component locations.

A blocking script from [`@palamedes/example-ui/vite`](../../packages/example-ui/vite.mjs)
sets `<html lang>` before the module graph runs, so each component loads the
compiled messages of the document's locale.

## Verified behavior

The browser suite runs in development and production for English, German,
French, and Spanish. It covers the shared booking layout, reactive ticket
plurals and currency totals, a translated cart action, and client runtime
calls.

The three initial components load only their active-locale fragments. Opening
the async details component fetches one more fragment; closing and reopening
it reuses that module. Language controls navigate to a new document and reset
Vue state, following [ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md).
Unsupported locale input selects English. Failed initial delivery renders the
plugin's error page; failed lazy delivery reaches Vue's async error component
while the ticket panel stays usable. The suite also runs `pmds extract --check`
and checks the narrow mobile layout for overflow.

Native tests cover both script kinds, import aliases and shadowing, original
Unicode source locations, invalid blocks, and script lookalikes in comments,
templates, styles, and custom blocks.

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
