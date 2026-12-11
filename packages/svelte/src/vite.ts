import { palamedes, type PalamedesPluginOptions } from "@palamedes/vite-plugin";
import type { Plugin } from "vite";

/**
 * Options of the Svelte preset. They are the Vite plugin's options without
 * the ones a Svelte application has no use for: the component framework
 * contract, MDX, and the React and Solid catalog HMR experiments.
 */
export type PalamedesSvelteOptions = Omit<
  PalamedesPluginOptions,
  "framework" | "mdx" | "experimentalReactCatalogHmr" | "experimentalSolidCatalogHmr"
>;

/**
 * The Palamedes Vite plugin configured for Svelte components. Add it next to
 * `svelte()` from `@sveltejs/vite-plugin-svelte`:
 *
 * ```ts
 * export default defineConfig({ plugins: [palamedesSvelte(), svelte()] });
 * ```
 *
 * Core macros from `@palamedes/core/macro` then work in instance and module
 * scripts. Keep the preset before `svelte()`, so the macro transform sees the
 * component before Svelte compiles it.
 */
export function palamedesSvelte(options: PalamedesSvelteOptions = {}): Plugin[] {
  return palamedes({ ...options, framework: "none", mdx: false });
}
