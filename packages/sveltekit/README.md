# @palamedes/sveltekit

[![npm version](https://img.shields.io/npm/v/%40palamedes%2Fsveltekit?logo=npm)](https://www.npmjs.com/package/@palamedes/sveltekit)
[![CI](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml)
[![Sponsored by Sebastian Software](https://img.shields.io/badge/Sponsored%20by-Sebastian%20Software-0f172a.svg)](https://oss.sebastian-software.com/)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-0f172a.svg)](https://github.com/sebastian-software/palamedes#license)

The [Palamedes](https://palamedes.dev) adapter for SvelteKit 3: a server
`handle` hook that gives every request its own i18n instance and delivers the
request locale's catalogs before hydration, and a Vite preset that compiles
message macros in `.svelte` components and server modules.

## Installation

```sh
pnpm add @palamedes/core @palamedes/runtime
pnpm add -D @palamedes/sveltekit @palamedes/cli
```

```ts
// src/hooks.server.ts
import { createSvelteKitI18n } from "@palamedes/sveltekit";

export const handle = createSvelteKitI18n({
  resolveLocale: (event) => (event.url.searchParams.get("locale") === "de" ? "de" : "en"),
}).handle;
```

## Documentation

The setup, the reference, and the limits are on the website:

- [SvelteKit with Palamedes](https://palamedes.dev/frameworks/sveltekit)
- [`@palamedes/sveltekit` reference](https://palamedes.dev/docs/api/sveltekit)

<!-- ferramenta-family:start -->

**palamedes** is part of the [Ferramenta](https://ferramenta.dev) family — A family of Rust tools.

Siblings: [ferroni](https://sebastian-software.github.io/ferroni/) — Oniguruma-compatible regex engine · [ferriki](https://github.com/sebastian-software/ferriki) — Shiki-compatible syntax highlighting · [ferromark](https://sebastian-software.github.io/ferromark/) — Markdown to HTML with a secure default and every GFM extension included. · [ferrolex](https://github.com/sebastian-software/ferrolex) — Spell checking for text and code · [ferrocat](https://ferrocat.dev) — Translation catalog engine · [ferrovia](https://github.com/sebastian-software/ferrovia) — SVGO-compatible SVG optimizer · [ferralk](https://github.com/sebastian-software/ferralk) — Glob matching and parallel filesystem walking · [ferrugo](https://github.com/sebastian-software/ferrugo) — PDF previews for untrusted files.
<!-- ferramenta-family:end -->

## License

MIT OR Apache-2.0 © 2026 Sebastian Software
