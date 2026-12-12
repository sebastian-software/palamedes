import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  describeTrustedPublisher,
  placeholderFiles,
  publishPlaceholders,
  trustedPublisherSettings,
} from "./publish-placeholder-packages.mjs";

const manifest = {
  name: "@palamedes/example",
  description: "Example adapter for Palamedes",
  license: "MIT OR Apache-2.0",
  repository: {
    type: "git",
    url: "git+https://github.com/sebastian-software/palamedes.git",
    directory: "packages/example",
  },
  dependencies: { "@palamedes/runtime": "workspace:^" },
  exports: { ".": "./dist/index.mjs" },
};

test("the placeholder carries only the name reservation", () => {
  const files = placeholderFiles({ name: manifest.name, manifest });

  assert.deepEqual(Object.keys(files), ["package.json", "README.md"]);
  assert.deepEqual(JSON.parse(files["package.json"]), {
    name: "@palamedes/example",
    // The website and the release checks recognize 0.0.0 as "not released",
    // and every release version is above it.
    version: "0.0.0",
    description: "Reserved for Example adapter for Palamedes.",
    license: "MIT OR Apache-2.0",
    // npm matches a trusted publisher against this URL.
    repository: manifest.repository,
    publishConfig: { access: "public" },
  });
  assert.match(files["README.md"], /^# @palamedes\/example\n/u);
  assert.match(files["README.md"], /placeholder/u);
  assert.match(files["README.md"], /normal Palamedes release pipeline/u);
});

test("trusted-publisher settings come from the manifest and the publish workflow", () => {
  const settings = trustedPublisherSettings({
    manifest,
    workflowFile: "publish.yml",
    workflowText: "jobs:\n  publish-js:\n    runs-on: ubuntu-24.04\n",
  });

  assert.deepEqual(settings, {
    organization: "sebastian-software",
    repository: "palamedes",
    workflow: "publish.yml",
    environments: [],
    settingsUrl: "https://www.npmjs.com/package/@palamedes/example/access",
  });
  const text = describeTrustedPublisher(manifest.name, settings);
  assert.match(text, /Environment name:\s+leave empty/u);
  assert.match(
    text,
    /npm trust github @palamedes\/example --repo sebastian-software\/palamedes --file publish\.yml --allow-publish/u,
  );
});

test("a workflow environment has to be repeated in the npm entry", () => {
  for (const workflowText of [
    "jobs:\n  publish-js:\n    environment: npm\n",
    "jobs:\n  publish-js:\n    environment:\n      name: npm\n",
  ]) {
    const settings = trustedPublisherSettings({
      manifest,
      workflowFile: "publish.yml",
      workflowText,
    });

    assert.deepEqual(settings.environments, ["npm"]);
    assert.match(describeTrustedPublisher(manifest.name, settings), /Environment name:\s+npm/u);
  }
});

test("the repository's publish workflow uses no environment today", () => {
  const workflowText = readFileSync(
    path.join(import.meta.dirname, "..", ".github/workflows/publish.yml"),
    "utf8",
  );

  const settings = trustedPublisherSettings({
    manifest,
    workflowFile: "publish.yml",
    workflowText,
  });

  assert.deepEqual(settings.environments, []);
});

/** Drives the run against a registry and an npm that exist only in the test. */
function createRun({ onRegistry = [], loggedIn = true, answer = "publish", failOn } = {}) {
  const calls = [];
  const output = [];
  const packageNamed = (name) => ({ name, manifest: { ...manifest, name } });
  return {
    calls,
    output,
    publishedNames: () => calls.filter((call) => call[0] === "publish").map((call) => call[2]),
    run: (args, { isTerminal = true } = {}) =>
      publishPlaceholders({
        args,
        packages: [
          packageNamed("@palamedes/vue"),
          packageNamed("@palamedes/svelte"),
          packageNamed("@palamedes/nuxt"),
          // The unscoped umbrella package is never a placeholder candidate.
          packageNamed("palamedes"),
        ],
        workflowText: "jobs:\n  publish-js:\n    runs-on: ubuntu-24.04\n",
        lookup: (name) =>
          onRegistry.includes(name) ? { state: "found", value: name } : { state: "missing" },
        npm(npmArgs, options) {
          if (npmArgs[0] === "whoami") {
            calls.push(["whoami"]);
            return loggedIn
              ? { status: 0, stdout: "maintainer\n" }
              : { status: 1, stderr: "npm error code E401" };
          }
          const published = JSON.parse(readFileSync(path.join(npmArgs[1], "package.json"), "utf8"));
          calls.push(["publish", npmArgs.slice(2).join(" "), published.name, options.stdio]);
          return { status: published.name === failOn ? 1 : 0 };
        },
        ask: async () => answer,
        isTerminal,
        log: (line) => output.push(line),
        error: (line) => output.push(line),
      }),
  };
}

test("publishes a placeholder for every unpublished scoped package after confirmation", async () => {
  const flow = createRun({ onRegistry: ["@palamedes/svelte"] });

  assert.equal(await flow.run([]), 0);

  assert.deepEqual(flow.calls, [
    ["whoami"],
    // npm gets the terminal, so it can ask for the one-time password itself.
    [
      "publish",
      "--access public --registry https://registry.npmjs.org/",
      "@palamedes/vue",
      "inherit",
    ],
    [
      "publish",
      "--access public --registry https://registry.npmjs.org/",
      "@palamedes/nuxt",
      "inherit",
    ],
  ]);
  const text = flow.output.join("\n");
  assert.match(text, /Logged in to https:\/\/registry\.npmjs\.org\/ as maintainer/u);
  assert.match(text, /Workflow filename:\s+publish\.yml/u);
  assert.match(text, /Environment name:\s+leave empty/u);
});

test("publishes nothing without the typed confirmation", async () => {
  // `null` stands for a prompt closed without an answer.
  for (const answer of ["yes", "", null]) {
    const flow = createRun({ answer });

    assert.equal(await flow.run([]), 0);
    assert.deepEqual(flow.publishedNames(), []);
    assert.match(flow.output.join("\n"), /Not confirmed\. Nothing was published\./u);
  }
});

test("stops before any upload when nobody is logged in", async () => {
  const flow = createRun({ loggedIn: false });

  assert.equal(await flow.run([]), 1);
  assert.deepEqual(flow.publishedNames(), []);
  assert.match(flow.output.join("\n"), /Nobody is logged in.*npm login/su);
});

test("refuses to publish when it cannot ask for confirmation", async () => {
  const flow = createRun();

  assert.equal(await flow.run([], { isTerminal: false }), 1);
  assert.deepEqual(flow.publishedNames(), []);
});

test("a dry run shows the plan and publishes nothing, also without a login", async () => {
  const flow = createRun({ loggedIn: false });

  assert.equal(await flow.run(["--dry-run"]), 0);
  assert.deepEqual(flow.publishedNames(), []);
  const text = flow.output.join("\n");
  assert.match(text, /@palamedes\/vue@0\.0\.0/u);
  assert.match(text, /Dry run: nothing was published\./u);
});

test("skips a name that already exists and prints its settings", async () => {
  const flow = createRun({ onRegistry: ["@palamedes/svelte"] });

  assert.equal(await flow.run(["@palamedes/svelte"]), 0);
  assert.deepEqual(flow.calls, []);
  const text = flow.output.join("\n");
  assert.match(text, /@palamedes\/svelte already exists on npm; skipping\./u);
  assert.match(text, /Repository:\s+palamedes/u);
});

test("rejects names outside the scope and unknown options", async () => {
  for (const args of [["palamedes"], ["@palamedes/unknown"], ["--yes"]]) {
    const flow = createRun();

    assert.equal(await flow.run(args), 1);
    assert.deepEqual(flow.calls, []);
  }
});

test("reports what went out when a publish fails midway", async () => {
  const flow = createRun({ failOn: "@palamedes/svelte" });

  assert.equal(await flow.run([]), 1);
  assert.deepEqual(flow.publishedNames(), ["@palamedes/vue", "@palamedes/svelte"]);
  assert.match(flow.output.join("\n"), /Published before the failure: @palamedes\/vue\./u);
});

test("stops when the registry state of a name is unknown", async () => {
  const output = [];
  const code = await publishPlaceholders({
    args: [],
    packages: [{ name: "@palamedes/vue", manifest }],
    workflowText: "",
    lookup: () => ({ state: "error", detail: "ETIMEDOUT" }),
    npm: () => assert.fail("npm must not run"),
    ask: async () => assert.fail("must not ask"),
    isTerminal: true,
    log: (line) => output.push(line),
    error: (line) => output.push(line),
  });

  assert.equal(code, 1);
  assert.match(output.join("\n"), /Could not read the registry state of @palamedes\/vue/u);
});
