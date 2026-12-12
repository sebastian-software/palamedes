# Svelte 5 + Vite demo

This application runs the Frontend Stage 2026 booking demo with
[`@palamedes/svelte`](../../packages/svelte/README.md), Svelte 5.57.2, and
Vite 8.2. It shares `EVENT` and the stylesheet from `@palamedes/example-ui`
with the other framework examples. Messages are written directly inside
`.svelte` component scripts, and the application renders in the browser.

The [`@palamedes/svelte` reference](../../docs/api/svelte.md) documents the
setup, the authoring rules, and the limits. This README covers running and
checking the demo.

## Run

Use the repository prerequisites in [CONTRIBUTING.md](../../CONTRIBUTING.md).
From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --dir examples/svelte install --frozen-lockfile
pnpm --dir examples/svelte extract
pnpm --dir examples/svelte test
pnpm --dir examples/svelte dev
```

Open <http://127.0.0.1:4074/?locale=de>. If Chromium is missing, run
`pnpm --dir examples/svelte exec playwright install chromium` before the test.

The application is its own pnpm workspace with its own lockfile. `link:`
dependencies test the checked-out Palamedes packages. TypeScript 6.0.3 is
pinned here because `svelte-check` 4.7.7 does not run on TypeScript 7, which the main
workspace compiles with.

## What the application shows

[`vite.config.ts`](./vite.config.ts) adds `palamedesSvelte()` before the
Svelte plugin. The components import `t` and `plural` from
`@palamedes/core/macro` in their scripts; there are no catalog imports and no
runtime setup. `pmds extract` discovers the `.svelte` files through
`include: [src]`.

A blocking script from [`@palamedes/example-ui/vite`](../../packages/example-ui/vite.mjs)
sets `<html lang>` before the module graph runs, so each component loads the
compiled messages of the document's locale.

## Verified behavior

The browser suite runs in development and production for English, German,
French, and Spanish. It checks the shared layout, translated plurals, ticket
quantity and currency totals, the cart action, and client runtime calls. The
proof panel uses module and instance script macros in one component.

Only the three initial component fragments load at startup, all for the active
locale. Opening the lazy details component loads one more fragment; closing
and reopening it reuses the module. Initial catalog failures show the plugin's
error page. Lazy failures reach the local await-block error UI while the
ticket panel stays usable. The suite also checks `pmds extract --check`,
fallback for an unsupported locale, and mobile overflow.

Language controls navigate to a new document and reset component state,
following [ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md).

Native tests cover both script kinds, aliases, shadowing, cross-script
runtime-name collisions, source origins and maps, unsupported blocks, and
script lookalikes in markup expressions, HTML comments, attributes, styles,
and nested HTML scripts.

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
