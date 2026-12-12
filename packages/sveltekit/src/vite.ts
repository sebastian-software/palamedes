import { palamedesSvelte, type PalamedesSvelteOptions } from "@palamedes/svelte/vite";
import type { Plugin } from "vite";

/** Options of the SvelteKit preset: the same as the Svelte preset's. */
export type PalamedesSvelteKitOptions = PalamedesSvelteOptions;

/**
 * The Palamedes Vite plugin configured for SvelteKit. Add it before
 * `sveltekit()` in `vite.config.ts`:
 *
 * ```ts
 * export default defineConfig({
 *   plugins: [palamedesSvelteKit(), sveltekit({ adapter: adapter(), paths: { relative: false } })],
 * });
 * ```
 *
 * It compiles core macros in `.svelte` scripts and server modules, and keeps
 * the Palamedes server packages in Vite's server module graph: they import the
 * generated catalog modules, which Node cannot resolve on its own.
 */
export function palamedesSvelteKit(options: PalamedesSvelteKitOptions = {}): Plugin[] {
  return [
    ...palamedesSvelte(options),
    {
      name: "palamedes:sveltekit",
      config: () => ({
        ssr: { noExternal: [/^@palamedes\/(?:core|runtime|sveltekit)(?:\/|$)/u] },
      }),
    },
  ];
}
