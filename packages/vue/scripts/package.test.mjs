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

test("the packed package exposes the Vite preset as its only entry", (context) => {
  const packed = installPackedPackage(context, packageDir);
  const { manifest } = packed;

  assert.deepEqual(Object.keys(manifest.exports), ["./vite"]);
  assertEsmOnly(packed);
  assertNoWorkspaceRanges(manifest);
  // The application owns Vue and Vite; the preset only configures the plugin.
  assert.deepEqual(Object.keys(manifest.dependencies), ["@palamedes/vite-plugin"]);
  assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), ["vite", "vue"]);

  packed.link("@palamedes/vite-plugin", workspacePackage("vite-plugin"));
  const esm = packed.run(
    "consumer.mjs",
    `import { palamedesVue } from "@palamedes/vue/vite"

const names = palamedesVue({ projectRoot: process.cwd() }).map((plugin) => plugin.name)
if (!names.includes("palamedes:transform")) {
  throw new Error("The preset did not return the Palamedes Vite plugins")
}
`,
  );
  assert.equal(esm.status, 0, esm.stderr);

  // The package has no root entry: a Vue application imports macros from
  // @palamedes/core/macro and has no Palamedes runtime components to import.
  const root = packed.run(
    "root.mjs",
    `try {
  await import("@palamedes/vue")
  throw new Error("The package must not have a root entry")
} catch (error) {
  if (error?.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error
}
`,
  );
  assert.equal(root.status, 0, root.stderr);
});
