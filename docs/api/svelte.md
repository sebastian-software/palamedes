# `@palamedes/svelte`

`@palamedes/svelte` configures the Palamedes Vite plugin for Svelte 5
components. Messages are written with the core macros inside `.svelte`
scripts; the native compiler extracts and transforms them before Svelte
compiles the component.

The package contains one build-time entry, `@palamedes/svelte/vite`. It has no
root entry and no runtime components: a Svelte application imports macros from
`@palamedes/core/macro` and nothing else from Palamedes. For server rendering
with SvelteKit, use [`@palamedes/sveltekit`](./sveltekit.md), which builds on
this preset.

## Installation

```sh
pnpm add @palamedes/core @palamedes/runtime
pnpm add -D @palamedes/svelte @palamedes/cli @sveltejs/vite-plugin-svelte
```

The preset is verified with Svelte 5.57.2, `@sveltejs/vite-plugin-svelte`
7.3.1, and Vite 8.2 on Node.js 24.3.0 or newer. It needs Svelte 5. The package
is ESM-only.

`svelte` is deliberately not a peer dependency. `vite-plugin-svelte` treats
every package that depends on `svelte` as a Svelte library and, in
development, loads that package's other dependencies outside Vite. The
Palamedes runtime imports generated catalog modules that only Vite can
resolve.

## Setup

Add the preset before `svelte()` in `vite.config.ts`:

```ts
import { palamedesSvelte } from "@palamedes/svelte/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [palamedesSvelte(), svelte()],
});
```

`palamedesSvelte(options?)` accepts the
[Vite plugin's options](./vite-plugin.md#options) except `framework`, `mdx`,
and the React and Solid catalog HMR experiments. It is the same as
`palamedes({ framework: "none", mdx: false })` from `@palamedes/vite-plugin`.

Describe the catalogs in `palamedes.yaml`, and include the directory that
holds the components:

```yaml
locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
```

`pmds extract` discovers `.svelte` files through `include` and records the
original component locations.

## Author messages in components

```svelte
<script lang="ts">
import { plural, t } from "@palamedes/core/macro";

const title = t`Choose your tickets`;
let quantity = $state(1);
const label = $derived(plural(quantity, { one: "# ticket", other: "# tickets" }));
</script>

<h1>{title}</h1>
<button onclick={() => quantity++}>{label}</button>
```

Macros work in instance scripts and in module scripts (`<script module>` or
the legacy `<script context="module">`), in JavaScript and TypeScript. Calls at
the top level of an instance script run once per component. In a module
script, a macro call must be inside a function. Import macros in the script
block that uses them.

The application imports no catalogs and initializes no runtime. Each
component loads the compiled messages of the document's locale before it runs,
including dynamically imported components.

## Locale

The locale is fixed for a browser document
([ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md)). Generated
code reads it from `<html lang>` and reads an optional time zone from
`<html data-palamedes-time-zone>`. In a browser-only application the page has
to set `lang` before its module scripts run: in the served HTML, or with a
small blocking script that applies the application's policy. A language switch
navigates to a new document. Svelte reactivity updates values within that
document; it does not switch the locale.

The four hosted demos select the locale from a cookie, a path prefix, a
subdomain, and a top-level domain with one such blocking script. Its source is
[`packages/example-ui/vite.mjs`](../../packages/example-ui/vite.mjs). See
[locale strategies](../locale-strategies.md) for the policies themselves.

## What is verified

The [demo application](../../examples/svelte/README.md) runs the shared
booking demo in English, German, French, and Spanish. Its browser suite covers
development and production: reactive plurals and currency totals, module and
instance scripts in one component, lazy component catalogs and their reuse,
document navigation on a language switch, fallback for an unsupported locale,
and recovery from failed initial and lazy catalog delivery.
`pmds extract --check` runs against the same source. The
[live demos](../demo-deployments.md) run all four locale
strategies.

## Limits

- Macros work in script blocks only. A macro call in a markup expression, such
  as ``{t`Hello`}``, fails extraction and the transform with a located error;
  create the message in a script and render the value.
- Markup text is not extracted automatically.
- There is no rich-text component for Svelte. A message cannot wrap Svelte
  elements the way `Trans` does in React and Solid.
- Script preprocessors other than JavaScript and TypeScript are not supported.
- Catalog edits reload the page in development; there is no catalog HMR.
- This package covers browser rendering with Vite. Server rendering is
  verified with SvelteKit only.
