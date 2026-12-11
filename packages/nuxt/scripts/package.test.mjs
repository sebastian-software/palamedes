import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import {
  assertEsmOnly,
  assertNoWorkspaceRanges,
  installPackedPackage,
} from "../../../scripts/test-support/packed-package.mjs";

const packageDir = path.resolve(import.meta.dirname, "..");
const repositoryRoot = path.resolve(packageDir, "..", "..");
const workspacePackage = (name) => path.join(repositoryRoot, "packages", name);

test("the packed package ships the module, the request helper, and its runtime files", (context) => {
  const packed = installPackedPackage(context, packageDir);
  const { manifest } = packed;

  assert.deepEqual(Object.keys(manifest.exports), [".", "./request", "./server"]);
  assertEsmOnly(packed);
  assertNoWorkspaceRanges(manifest);
  // Nuxt belongs to the application.
  assert.ok(manifest.peerDependencies.nuxt);
  assert.equal(manifest.dependencies.nuxt, undefined);
  // The client plugin imports @palamedes/runtime/internal, so these two
  // siblings are pinned to the exact release.
  for (const name of ["@palamedes/core", "@palamedes/runtime"]) {
    assert.equal(manifest.dependencies[name], manifest.version, name);
  }

  // Nuxt and Nitro compile the runtime files inside the application build.
  // Importing Nuxt through `#app` keeps them on the application's instance.
  for (const file of ["plugin.server", "plugin.client"]) {
    const source = packed.read(`dist/runtime/${file}.mjs`);
    assert.match(source, /from ['"]#app['"]/u, file);
    assert.doesNotMatch(source, /from ['"]nuxt\/app['"]/u, file);
  }
  assert.match(packed.read("dist/runtime/nitro.mjs"), /#palamedes\/catalog-bindings/u);
  // The handler helper resolves the request policy and the generated server
  // catalogs in the application's Nitro build, so both stay imports.
  const server = packed.read("dist/server.mjs");
  assert.match(server, /#palamedes\/request/u);
  assert.match(server, /@palamedes\/runtime\/server\/bundled/u);

  for (const name of ["config", "vite-plugin", "vue"]) {
    packed.link(`@palamedes/${name}`, workspacePackage(name));
  }
  packed.link("@nuxt/kit", path.join(packageDir, "node_modules", "@nuxt", "kit"));
  const esm = packed.run(
    "consumer.mjs",
    `import palamedesNuxt from "@palamedes/nuxt"
import { defineRequestI18n } from "@palamedes/nuxt/request"

const meta = await palamedesNuxt.getMeta()
if (meta.name !== "@palamedes/nuxt" || meta.configKey !== "palamedes") {
  throw new Error("The root entry is not the Nuxt module")
}
const policy = { resolveLocale: () => "en" }
if (defineRequestI18n(policy) !== policy) {
  throw new Error("The request entry did not export defineRequestI18n")
}
`,
  );
  assert.equal(esm.status, 0, esm.stderr);

  const commonJs = packed.run(
    "consumer.cjs",
    `try {
  require("@palamedes/nuxt")
  throw new Error("CommonJS must not load the ESM-only package")
} catch (error) {
  if (error?.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error
}
`,
  );
  assert.equal(commonJs.status, 0, commonJs.stderr);
});
