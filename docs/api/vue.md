# `@palamedes/vue`

`@palamedes/vue` configures the Palamedes Vite plugin for Vue 3 single-file
components. Messages are written with the core macros inside `.vue` script
blocks; the native compiler extracts and transforms them before Vue compiles
the component.

The package contains one build-time entry, `@palamedes/vue/vite`. It has no
root entry and no runtime components: a Vue application imports macros from
`@palamedes/core/macro` and nothing else from Palamedes. For server rendering
with Nuxt, use [`@palamedes/nuxt`](./nuxt.md), which builds on this preset.

## Installation

```sh
pnpm add @palamedes/core @palamedes/runtime
pnpm add -D @palamedes/vue @palamedes/cli @vitejs/plugin-vue
```

The preset supports Vue `^3.5.0` with Vite 8 and Node.js 24.3.0 or newer. The
demo application verifies Vue 3.5.44, `@vitejs/plugin-vue` 6.0.10, and Vite
8.2. The package is ESM-only.

## Setup

Add the preset before `vue()` in `vite.config.ts`:

```ts
import { palamedesVue } from "@palamedes/vue/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [palamedesVue(), vue()],
});
```

`palamedesVue(options?)` accepts the [Vite plugin's options](./vite-plugin.md#options)
except `framework`, `mdx`, and the React and Solid catalog HMR experiments. It
is the same as `palamedes({ framework: "none", mdx: false })` from
`@palamedes/vite-plugin`.

Describe the catalogs in `palamedes.yaml`, and include the directory that
holds the components:

```yaml
locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
```

`pmds extract` discovers `.vue` files through `include` and records the
original component locations.

## Author messages in components

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { plural, t } from "@palamedes/core/macro";

const title = t`Choose your tickets`;
const quantity = ref(1);
const label = computed(() => {
  const count = quantity.value;
  return plural(count, { one: "# ticket", other: "# tickets" });
});
</script>

<template>
  <h1>{{ title }}</h1>
  <p>{{ label }}</p>
</template>
```

Macros work in `<script setup>` and in normal `<script>` blocks, with `js`,
`jsx`, `ts`, and `tsx`. Calls at the top level of `<script setup>` run once per
component instance. In a normal `<script>` block, a macro call must be inside a
function. Import macros in the script block that uses them.

The application imports no catalogs and initializes no runtime. Each
component loads the compiled messages of the document's locale before it runs,
including components behind `defineAsyncComponent`.

## Locale

The locale is fixed for a browser document
([ADR-007](../../adr/007-locale-is-fixed-for-a-browser-document.md)). Generated
code reads it from `<html lang>` and reads an optional time zone from
`<html data-palamedes-time-zone>`. In a browser-only application the page has
to set `lang` before its module scripts run: in the served HTML, or with a
small blocking script that applies the application's policy. A language switch
navigates to a new document.

The four hosted demos select the locale from a cookie, a path prefix, a
subdomain, and a top-level domain with one such blocking script. Its source is
[`packages/example-ui/vite.mjs`](../../packages/example-ui/vite.mjs). See
[locale strategies](../locale-strategies.md) for the policies themselves.

## What is verified

The [demo application](../../examples/vue/README.md) runs the shared booking
demo in English, German, French, and Spanish. Its browser suite covers
development and production: reactive plurals and currency totals, lazy
component catalogs and their reuse, document navigation on a language switch,
fallback for an unsupported locale, and recovery from failed initial and lazy
catalog delivery. `pmds extract --check` runs against the same source. The
[live demos](../demo-deployments.md) run all four locale strategies.

## Limits

- Macros work in script blocks only. A macro call in a template expression
  fails with a located diagnostic; create the message in the script and render
  the value.
- Template text is not extracted automatically.
- There is no rich-text component for Vue. A message cannot wrap Vue elements
  the way `Trans` does in React and Solid.
- Script preprocessors other than JavaScript and TypeScript are not supported.
- Catalog edits reload the page in development; there is no catalog HMR.
- This package covers browser rendering with Vite. Server rendering is
  verified with Nuxt only.
