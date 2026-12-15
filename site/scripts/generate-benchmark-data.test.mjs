import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import test from "node:test";

import { reactBenchmarkVersions } from "../../scripts/benchmark-tool-versions.mjs";
import {
  FRAMEWORK_REPORT,
  INTLAYER_REPORT,
  loadFrameworkBenchData,
} from "../../scripts/framework-bench-data.mjs";
import { writeBenchmarkData } from "./generate-benchmark-data.mjs";

const repository = resolve(import.meta.dirname, "../..");
const reactReport = "benchmarks/e2e-workflow/results/latest.json";
const browserRuntimeReport = "benchmarks/browser-runtime/results.json";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "palamedes-benchmark-data-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const file of [reactReport, browserRuntimeReport, FRAMEWORK_REPORT, INTLAYER_REPORT]) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await copyFile(join(repository, file), join(root, file));
  }
  return root;
}

test("a fresh checkout generates the exact benchmark imports without a site build", async (t) => {
  const root = await fixture(t);
  const output = join(root, "site/app/data/generated");
  await assert.rejects(readdir(output), { code: "ENOENT" });
  const original = await readFile(join(root, reactReport), "utf8");
  await writeBenchmarkData(root);
  const runtime = JSON.parse(await readFile(join(root, browserRuntimeReport), "utf8"));
  assert.deepEqual((await readdir(output)).sort(), [
    "benchmark-versions.json",
    "browser-runtime.json",
    "framework-bench.json",
  ]);
  for (const [file, expected] of [
    [
      "benchmark-versions.json",
      `${JSON.stringify(reactBenchmarkVersions(JSON.parse(original)))}\n`,
    ],
    ["framework-bench.json", `${JSON.stringify(await loadFrameworkBenchData(root), null, 2)}\n`],
    [
      "browser-runtime.json",
      `${JSON.stringify(
        {
          measuredAt: runtime.measuredAt,
          profiles: runtime.treeShakenProfiles.map(({ id, bytes }) => ({ id, bytes })),
          catalog: { messages: runtime.catalog.messages, bytes: runtime.catalog.bytes },
        },
        null,
        2,
      )}\n`,
    ],
  ]) {
    assert.equal(await readFile(join(output, file), "utf8"), expected);
    await writeFile(join(output, file), "stale data\n");
  }
  await writeBenchmarkData(root);
  const versions = JSON.parse(await readFile(join(output, "benchmark-versions.json"), "utf8"));
  assert.equal(versions.Lingui, JSON.parse(original).versions.lingui.cli);
  assert.equal(await readFile(join(root, reactReport), "utf8"), original);
  assert.deepEqual(await readdir(join(root, "site")), ["app"]);
});

test("invalid measured versions fail before creating generated data", async (t) => {
  const root = await fixture(t);
  const path = join(root, reactReport);
  const report = JSON.parse(await readFile(path, "utf8"));
  delete report.versions.lingui;
  await writeFile(path, JSON.stringify(report));
  await assert.rejects(
    writeBenchmarkData(root),
    /Missing measured tool version for react\/lingui/u,
  );
  await assert.rejects(readdir(join(root, "site")), { code: "ENOENT" });
});

// CI builds the site before it runs the tests, which leaves every generated file
// in place and hides a missing one. The Publish workflow runs the tests without
// that build, so follow the imports here instead of relying on the file system.
test("site tests import no generated file that the test script does not write", async (t) => {
  const root = await fixture(t);
  await writeBenchmarkData(root);
  const written = new Set(await readdir(join(root, "site/app/data/generated")));
  const site = join(repository, "site");
  const { scripts } = JSON.parse(await readFile(join(site, "package.json"), "utf8"));
  const queue = scripts.test.match(/\bapp\/\S+\.test\.tsx?\b/gu).map((file) => join(site, file));
  assert(queue.length > 0, "the site test script lists its Vitest files");
  const seen = new Set(queue);
  const generated = new Map();
  for (const file of queue) {
    const source = await readFile(file, "utf8");
    for (const [, specifier] of source.matchAll(
      /(?:\bfrom\s*|\bimport\s*\(?\s*)["']((?:\.{1,2}|~)\/[^"']+)["']/gu,
    )) {
      const target = specifier.startsWith("~/")
        ? join(site, "app", specifier.slice(2))
        : resolve(dirname(file), specifier);
      if (basename(dirname(target)) === "generated") {
        generated.set(basename(target), file);
        continue;
      }
      const resolved = resolveModule(target);
      if (!resolved || seen.has(resolved)) continue;
      seen.add(resolved);
      queue.push(resolved);
    }
  }
  assert(generated.has("browser-runtime.json"), "the import walk reaches the generated data");
  for (const [name, importer] of generated)
    assert(
      written.has(name),
      `${importer} imports generated/${name}, which writeBenchmarkData does not write`,
    );
});

function resolveModule(target) {
  return [
    target,
    `${target}.ts`,
    `${target}.tsx`,
    join(target, "index.ts"),
    join(target, "index.tsx"),
  ].find((candidate) => /\.tsx?$/u.test(candidate) && existsSync(candidate));
}
