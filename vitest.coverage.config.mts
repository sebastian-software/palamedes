import { defineConfig } from "vitest/config";

import { COVERAGE_GATES } from "./scripts/coverage-gate.mjs";

const standardPackages = [
  "config",
  "core-node",
  "core",
  "extractor",
  "next-plugin",
  "react",
  "remix",
  "runtime",
  "site-ui",
  "svelte",
  "sveltekit",
  "tanstack",
  "transform",
  "vite-plugin",
  "vue",
  "waku",
];

export default defineConfig({
  test: {
    projects: [
      ...standardPackages.map((name) => ({
        test: {
          name: `@palamedes/${name}`,
          root: `./packages/${name}`,
          globals: true,
          include: ["src/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
        },
      })),
      "packages/nuxt/vitest.config.ts",
      "packages/solid/vitest.config.ts",
      "packages/solid/vitest.client.config.ts",
    ],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{js,jsx,ts,tsx}"],
      exclude: ["**/*.test.*", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary", "lcov"],
      reportsDirectory: "coverage/javascript",
      reportOnFailure: true,
      // The gate. `scripts/coverage-gate.mjs` is the single source for both
      // this floor and the Rust one the coverage job passes to cargo-llvm-cov,
      // and CONTRIBUTING names the command that reproduces this run locally.
      thresholds: {
        lines: COVERAGE_GATES.javascript.threshold,
      },
    },
  },
});
