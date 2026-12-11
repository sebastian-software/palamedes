import { describe, expect, it } from "vitest";

import { palamedesSvelteKit } from "./vite";

describe("palamedesSvelteKit", () => {
  it("adds the Svelte macro compiler", () => {
    const names = palamedesSvelteKit({ projectRoot: "/tmp/unused" }).map((plugin) => plugin.name);

    expect(names).toContain("palamedes:transform");
    expect(names.some((name) => name.startsWith("palamedes:mdx"))).toBe(false);
  });

  it("keeps the Palamedes server packages in Vite's server module graph", () => {
    const plugin = palamedesSvelteKit({ projectRoot: "/tmp/unused" }).find(
      (candidate) => candidate.name === "palamedes:sveltekit",
    );
    const config = plugin?.config;
    if (typeof config !== "function") throw new TypeError("Expected a config hook");

    const result = config.call({} as never, {}, { command: "serve", mode: "development" }) as {
      ssr: { noExternal: RegExp[] };
    };
    const [pattern] = result.ssr.noExternal;

    // These import generated catalog modules that Node cannot resolve.
    for (const id of [
      "@palamedes/sveltekit",
      "@palamedes/runtime/server/bundled",
      "@palamedes/core",
    ]) {
      expect(pattern.test(id)).toBe(true);
    }
    for (const id of ["@palamedes/sveltekit-extra", "@palamedes/vite-plugin", "svelte"]) {
      expect(pattern.test(id)).toBe(false);
    }
  });
});
