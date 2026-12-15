import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  assertPublishable,
  factorRangeProblems,
  roundedFactor,
  syncBenchSource,
  syncFbteeDossier,
} from "../../../scripts/publish-benchmark-reports.mjs";
import { cliArtifacts } from "./cargo.mjs";
import { summarizeComparison } from "./compare-palamedes.mjs";
import {
  assessSteadiness,
  describeMachine,
  machineEnvironment,
  trimmedSpreadPercent,
} from "./environment.mjs";
import { parseArgs, toolOrder, writeOutputs } from "./run.mjs";

const root = path.resolve(import.meta.dirname, "../../..");
const checked = JSON.parse(
  await readFile(path.join(root, "benchmarks/e2e-workflow/results/latest.json"), "utf8"),
);

test("uses Cargo's reported executable and UI catalog directory", () => {
  const messages = [
    { reason: "build-script-executed", package_id: "other", out_dir: "/build/other/out" },
    { reason: "build-script-executed", package_id: "cli", out_dir: "/build/cli/out" },
    {
      reason: "compiler-artifact",
      package_id: "cli",
      target: { name: "pmds" },
      executable: "/target/release/pmds",
    },
  ]
    .map((message) => JSON.stringify(message))
    .join("\n");
  assert.deepEqual(cliArtifacts(messages), {
    binary: "/target/release/pmds",
    catalogDirectory: path.join("/build/cli/out", "catalogs"),
  });
  // Palamedes 1 has no catalog build script; a release comparison can still run it.
  assert.equal(cliArtifacts(messages.split("\n").at(-1)).catalogDirectory, null);
  assert.throws(() => cliArtifacts(""), /Cargo must report/u);
});

test("a single slow sample is tolerated, drifting samples are not", () => {
  // Seven samples: the lowest and highest are dropped, the middle five count.
  assert.equal(trimmedSpreadPercent([100, 100, 100, 100, 100, 100, 400]), 0);
  assert.equal(trimmedSpreadPercent([90, 95, 100, 100, 100, 105, 110]), 10);
  const verdict = assessSteadiness([
    { label: "steady", samplesMs: [100, 101, 102, 103, 104, 105, 300] },
    { label: "drifting", samplesMs: [80, 90, 95, 100, 105, 115, 130] },
  ]);
  assert.equal(verdict.steady, false);
  assert.deepEqual(
    verdict.unsteady.map((lane) => lane.label),
    ["drifting"],
  );
});

test("a report names the hosted runner and its workflow run, or the local machine", () => {
  const hosted = machineEnvironment({
    GITHUB_ACTIONS: "true",
    BENCHMARK_RUNNER_LABEL: "ubuntu-24.04",
    GITHUB_SERVER_URL: "https://github.com",
    GITHUB_REPOSITORY: "sebastian-software/palamedes",
    GITHUB_RUN_ID: "42",
    GITHUB_RUN_ATTEMPT: "2",
    GITHUB_SHA: "abc",
  });
  assert.equal(
    hosted.runner.runUrl,
    "https://github.com/sebastian-software/palamedes/actions/runs/42/attempts/2",
  );
  assert.match(describeMachine(hosted), /^GitHub-hosted ubuntu-24\.04 runner \(/u);
  assert.match(
    describeMachine({ ...hosted, cpu: "AMD EPYC 7763 64-Core Processor" }),
    /\(AMD EPYC 7763, \d+ logical CPUs, /u,
  );
  const local = machineEnvironment({});
  assert.equal(local.runner, null);
  assert.ok(!describeMachine(local).includes("GitHub-hosted"));
});

test("a full run replaces the one current report and writes nothing dated", async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), "palamedes-report-test-"));
  try {
    const paths = await writeOutputs(structuredClone(checked), output);
    assert.equal(paths.primaryJson, path.join(output, "latest.json"));
    assert.deepEqual((await readdir(output)).sort(), ["latest.json", "latest.md"]);
    assert.deepEqual(JSON.parse(await readFile(paths.primaryJson, "utf8")), checked);
    const validation = await writeOutputs(
      { ...structuredClone(checked), validateOnly: true },
      output,
    );
    assert.equal(validation.primaryJson, null);
    assert.deepEqual((await readdir(output)).sort(), ["latest.json", "latest.md"]);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test("published numbers do not depend on the operator's reporting consent", () => {
  assert.equal(parseArgs([]).palamedesState, "fresh");
  assert.equal(parseArgs(["--palamedes-state", "operator"]).palamedesState, "operator");
  assert.throws(() => parseArgs(["--palamedes-state", "ci"]), /Invalid --palamedes-state/u);
  assert.equal(parseArgs(["--require-steady"]).requireSteady, true);
  assert.equal(toolOrder(2)[0], "formatjs");
  assert.equal(new Set(toolOrder(2)).size, 6);
});

test("a release comparison only reports a change that exceeds the spread", () => {
  const steady = summarizeComparison(
    [100, 100, 101, 101, 102, 102, 103],
    [120, 120, 121, 121, 122, 122, 123],
  );
  assert.equal(steady.verdict, "slower");
  assert.ok(Math.abs(steady.changePercent - 19.8) < 0.1);
  assert.equal(
    summarizeComparison([90, 95, 100, 100, 100, 105, 110], [93, 98, 103, 103, 103, 108, 113])
      .verdict,
    "within spread",
  );
  assert.equal(
    summarizeComparison([100, 100, 100, 100, 100, 100, 100], [80, 80, 80, 80, 80, 80, 80]).verdict,
    "faster",
  );
});

test("only a steady, clean, hosted run with seven samples is publishable", () => {
  const good = structuredClone(checked);
  good.environment.dirty = false;
  good.environment.runner = { provider: "github-hosted", runUrl: "https://example.invalid/run" };
  assertPublishable(good, "report");
  for (const [mutate, expected] of [
    [
      (report) => {
        report.environment.dirty = true;
      },
      /modified checkout/u,
    ],
    [
      (report) => {
        report.environment.runner = null;
      },
      /hosted benchmark workflow/u,
    ],
    [
      (report) => {
        report.runs = 3;
      },
      /seven timed runs/u,
    ],
    [
      (report) => {
        // A warm lane that drifts fails the report even when every cold lane agrees.
        report.profiles[0].results[0].warm.samplesMs = [100, 100, 100, 100, 114.2, 114.2, 114.2];
      },
      /warm 14\.2 %/u,
    ],
    [
      (report) => {
        for (const profile of report.profiles) profile.results = [];
      },
      /no timed samples/u,
    ],
  ]) {
    const report = structuredClone(good);
    mutate(report);
    assert.throws(() => assertPublishable(report, "report"), expected);
  }
});

test("publishing rewrites every guarded number in bench.ts and nothing else", async () => {
  const source = await readFile(path.join(root, "site/app/data/bench.ts"), "utf8");
  const report = structuredClone(checked);
  report.generatedAt = "2031-02-03T04:05:06.000Z";
  report.environment.nodeVersion = "v99.1.2";
  report.environment.cpu = "Test(R) Processor CPU @ 2.80GHz";
  for (const result of report.results) result.medianMs += 1000;
  for (const profile of report.profiles)
    for (const result of profile.results) {
      result.medianMs += 1000;
      result.warm.medianMs += 1000;
    }
  for (const comparison of report.comparisons) comparison.speedupFactor = 3.14159;
  const next = syncBenchSource(source, report);
  assert.ok(next.includes('generated: "2031-02-03"'));
  assert.ok(next.includes('node: "v99.1.2"'));
  assert.ok(next.includes("(Test Processor, "));
  assert.equal(next.match(/"3\.14×"/gu).length, 15);
  const palamedes = report.profiles[2].results.find((result) => result.tool === "palamedes");
  assert.ok(next.includes(`coldMs: ${Number(palamedes.medianMs.toFixed(2))}`));
  // Wording, scopes and row order are hand-written and must survive.
  const strip = (text) => text.replaceAll(/[\d.]+×|[\d.]+|"[^"]*"/gu, "");
  assert.equal(strip(next), strip(source));
  assert.equal(syncBenchSource(next, report), next);
});

test("publishing updates the medians the fbtee dossier quotes", () => {
  const report = {
    comparisons: [
      { profile: "small", comparedTool: "lingui", speedupFactor: 9 },
      { profile: "realistic", comparedTool: "lingui", speedupFactor: 41.97 },
      {
        profile: "realistic",
        comparedTool: "fbtee",
        speedupFactor: 12.345,
        comparedMedianMs: 1234.5,
        palamedesMedianMs: 100,
      },
    ],
  };
  assert.equal(
    syncFbteeDossier(
      "the seven-run cold median was\n287.29 ms for fbtee and 69.69 ms for Palamedes on the runner, about four times as long.",
      report,
    ),
    "the seven-run cold median was\n1,234.50 ms for fbtee and 100.00 ms for Palamedes on the runner, about four times as long.",
  );
  assert.throws(() => syncFbteeDossier("no sentence here", report), /cannot place/u);
});

test("prose factor ranges cover every machine measured, and a factor outside its range fails", () => {
  // The Mac report from #1588 and the extremes of the four hosted runs.
  const ranges = {
    lingui: { low: 30, high: 100 },
    formatjs: { low: 3, high: 4 },
    fbtee: { low: 4, high: 4 },
    i18nextCli: { low: 80, high: 100 },
    gt: { low: 50, high: 80 },
  };
  for (const factors of [
    { lingui: 30.37, formatjs: 2.77, fbtee: 4.12, i18nextCli: 79.68, gt: 50.02 },
    { lingui: 92.94, formatjs: 3.43, fbtee: 3.77, i18nextCli: 88.88, gt: 66.89 },
    { lingui: 103.87, formatjs: 4.05, fbtee: 4.29, i18nextCli: 97.65, gt: 78.27 },
  ])
    assert.deepEqual(factorRangeProblems(factors, ranges), []);
  assert.equal(roundedFactor(4.49), 4);
  assert.equal(roundedFactor(94.9), 90);
  assert.match(
    factorRangeProblems({ lingui: 24.9 }, ranges)[0],
    /about 20×, outside the stated 30× to 100×/u,
  );
  assert.match(factorRangeProblems({ fbtee: 4.6 }, ranges)[0], /about 5×/u);
  assert.match(factorRangeProblems({ other: 2 }, ranges)[0], /no stated range/u);
});
