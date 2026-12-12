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

test("the packed package exposes loadable ESM entries for the hook and the Vite preset", (context) => {
  const packed = installPackedPackage(context, packageDir);
  const { manifest } = packed;

  assert.deepEqual(Object.keys(manifest.exports), [".", "./vite"]);
  assertEsmOnly(packed);
  assertNoWorkspaceRanges(manifest);
  // SvelteKit belongs to the application.
  assert.ok(manifest.peerDependencies["@sveltejs/kit"]);
  assert.equal(manifest.dependencies["@sveltejs/kit"], undefined);
  // vite-plugin-svelte treats every package that depends on `svelte` as a
  // Svelte library and, in development, externalizes that package's other
  // dependencies. Node then loads the Palamedes runtime outside Vite and
  // cannot resolve its generated catalog modules. So `svelte` is not a peer.
  assert.equal(manifest.peerDependencies.svelte, undefined);
  assert.equal(manifest.dependencies.svelte, undefined);
  // The server entry must not pull SvelteKit's virtual modules into Node.
  assert.doesNotMatch(packed.read("dist/index.mjs"), /\$app\//u);

  for (const name of ["runtime", "vite-plugin", "svelte"]) {
    packed.link(`@palamedes/${name}`, workspacePackage(name));
  }
  const esm = packed.run(
    "consumer.mjs",
    `import { createSvelteKitI18n } from "@palamedes/sveltekit"
import { palamedesSvelteKit } from "@palamedes/sveltekit/vite"

const i18n = createSvelteKitI18n({ resolveLocale: () => "en", catalogDelivery: false })
if (typeof i18n.handle !== "function" || typeof i18n.scope.run !== "function") {
  throw new Error("The root entry did not create the server hook")
}
const names = palamedesSvelteKit({ projectRoot: process.cwd() }).map((plugin) => plugin.name)
if (!names.includes("palamedes:transform") || !names.includes("palamedes:sveltekit")) {
  throw new Error("The preset did not return the Palamedes Vite plugins")
}
`,
  );
  assert.equal(esm.status, 0, esm.stderr);

  const commonJs = packed.run(
    "consumer.cjs",
    `try {
  require("@palamedes/sveltekit")
  throw new Error("CommonJS must not load the ESM-only package")
} catch (error) {
  if (error?.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error
}
`,
  );
  assert.equal(commonJs.status, 0, commonJs.stderr);
});
