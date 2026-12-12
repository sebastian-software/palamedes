import path from "node:path";

import { defineConfig } from "vitest/config";

const stub = (name: string) => path.join(import.meta.dirname, "test", name);

// Nuxt and Nitro resolve these imports inside an application build. The unit
// tests replace them with small stand-ins.
export default defineConfig({
  resolve: {
    alias: {
      "#app": stub("nuxt-app.ts"),
      "#palamedes/request": stub("request.ts"),
      "#palamedes/catalog-bindings": stub("catalog-bindings.ts"),
    },
  },
  // scripts/package.test.mjs is a node:test file and runs separately.
  test: { environment: "node", globals: true, include: ["src/**/*.test.ts"] },
});
