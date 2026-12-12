import { palamedes, type PalamedesPluginOptions } from "@palamedes/vite-plugin";
import type { Plugin } from "vite";

/**
 * Options of the Vue preset. They are the Vite plugin's options without the
 * ones a Vue application has no use for: the component framework contract,
 * MDX, and the React and Solid catalog HMR experiments.
 */
export type PalamedesVueOptions = Omit<
  PalamedesPluginOptions,
  "framework" | "mdx" | "experimentalReactCatalogHmr" | "experimentalSolidCatalogHmr"
>;

/**
 * The Palamedes Vite plugin configured for Vue single-file components. Add it
 * next to `vue()` from `@vitejs/plugin-vue`:
 *
 * ```ts
 * export default defineConfig({ plugins: [palamedesVue(), vue()] });
 * ```
 *
 * Core macros from `@palamedes/core/macro` then work in `<script setup>` and
 * `<script>` blocks. Keep the preset before `vue()`, so the macro transform
 * sees the component before Vue compiles it.
 */
export function palamedesVue(options: PalamedesVueOptions = {}): Plugin[] {
  return palamedes({ ...options, framework: "none", mdx: false });
}
