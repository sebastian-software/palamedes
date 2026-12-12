import { defineBuildConfig } from "unbuild";

export default defineBuildConfig({
  entries: [
    "./src/module",
    "./src/request",
    "./src/server",
    // Nuxt and Nitro compile these files inside the application build, where
    // the `#app` and `#palamedes/*` imports resolve.
    "./src/runtime/plugin.server",
    "./src/runtime/plugin.client",
    "./src/runtime/nitro",
  ],
  declaration: true,
  externals: ["#app", "#palamedes/request", "#palamedes/catalog-bindings", "nitropack", "nuxt"],
  failOnWarn: false,
  rollup: {
    emitCJS: false,
  },
});
