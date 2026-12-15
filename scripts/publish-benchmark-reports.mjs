/*
 * Publishes the reports of one "Extraction benchmarks" workflow run.
 *
 *   gh run download <run-id> --name benchmarks-<run-id>-<attempt> --dir /tmp/benchmarks
 *   node scripts/publish-benchmark-reports.mjs /tmp/benchmarks
 *
 * The repository keeps exactly one current report per benchmark. This script
 * refuses a run that cannot be vouched for (unsteady samples, a modified
 * checkout, too few runs, or a machine other than the hosted runner), then
 * replaces the checked reports and rewrites the medians the site quotes in
 * site/app/data/bench.ts. Prose quotes rounded factor ranges, which are
 * hand-written and only checked, never rewritten. `--check` only validates; the workflow ends with it.
 */
import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  assessSteadiness,
  describeMachine,
  timedLanes,
} from "../benchmarks/e2e-workflow/src/environment.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");
const RESULTS = "benchmarks/e2e-workflow/results";
const LABELS = {
  palamedes: "Palamedes",
  lingui: "Lingui",
  formatjs: "React Intl",
  fbtee: "fbtee",
  i18nextCli: "i18next-cli",
  gt: "General Translation",
};

export function assertPublishable(report, name) {
  assert.equal(
    report.validateOnly ?? report.options?.validateOnly,
    false,
    `${name}: validation-only run`,
  );
  assert.ok((report.runs ?? report.options?.runs) >= 7, `${name}: needs at least seven timed runs`);
  assert.equal(report.environment.dirty, false, `${name}: measured from a modified checkout`);
  assert.equal(
    report.environment.runner?.provider,
    "github-hosted",
    `${name}: not measured by the hosted benchmark workflow`,
  );
  // Judged from the samples themselves, cold and warm, so that a report written
  // by an older harness is held to the same rule as a new one.
  const lanes = timedLanes(report);
  assert.ok(lanes.length > 0, `${name}: no timed samples`);
  const steadiness = assessSteadiness(lanes);
  assert.ok(
    steadiness.steady,
    `${name}: not steady enough to publish: ${steadiness.unsteady
      .map((lane) => `${lane.label} ${lane.spreadPercent.toFixed(1)} %`)
      .join("; ")}`,
  );
}

/*
 * Prose quotes rounded factor ranges (BENCH_FACTOR_RANGES in bench.ts), because
 * one run's exact factor depends on the machine. A factor is rounded the way
 * the ranges are written: to whole numbers below ten, to tens from ten up.
 */
export function roundedFactor(factor) {
  return factor >= 10 ? Math.round(factor / 10) * 10 : Math.round(factor);
}

/* Returns one line per measured factor that its stated range does not cover. */
export function factorRangeProblems(factors, ranges) {
  return Object.entries(factors).flatMap(([tool, factor]) => {
    const range = ranges[tool];
    if (!range) return [`${tool}: no stated range`];
    const rounded = roundedFactor(factor);
    return rounded >= range.low && rounded <= range.high
      ? []
      : [
          `${tool}: measured ${factor}×, about ${rounded}×, outside the stated ${range.low}× to ${range.high}×`,
        ];
  });
}

const twoDecimals = (value) => String(Number(value.toFixed(2)));

/* Rewrites only numbers and metadata; wording and row order stay hand-written. */
export function syncBenchSource(source, report) {
  let next = source;
  const replaceIn = (label, edit) => {
    const start = next.indexOf(label);
    assert.notEqual(start, -1, `bench.ts: missing ${label}`);
    const end = next.indexOf("\n};\n", start);
    next = next.slice(0, start) + edit(next.slice(start, end)) + next.slice(end);
  };
  const replaceOnce = (block, pattern, value, what) => {
    assert.ok(pattern.test(block), `bench.ts: cannot place ${what}`);
    return block.replace(pattern, (_match, prefix) => `${prefix}${value}`);
  };
  for (const profile of report.profiles) {
    const constant = profile.profile.toUpperCase();
    replaceIn(`export const BENCH_${constant}: BenchCorpus`, (block) => {
      for (const result of profile.results)
        block = replaceOnce(
          block,
          new RegExp(`(tool: "${LABELS[result.tool]}",\\n\\s+medianMs: )[\\d.]+`, "u"),
          twoDecimals(result.medianMs),
          `${profile.profile} ${result.tool} median`,
        );
      for (const comparison of report.comparisons.filter((c) => c.profile === profile.profile)) {
        assert.equal(comparison.fasterTool, "palamedes", "bench.ts quotes Palamedes-faster ratios");
        block = replaceOnce(
          block,
          new RegExp(`(\\b${comparison.comparedTool}: ")[\\d.]+×`, "u"),
          `${comparison.speedupFactor.toFixed(2)}×`,
          `${profile.profile} ${comparison.comparedTool} ratio`,
        );
      }
      return block;
    });
    const palamedes = profile.results.find((result) => result.tool === "palamedes");
    replaceIn(`export const BENCH_${constant}_WARM: BenchWarm`, (block) => {
      block = replaceOnce(
        block,
        /(coldMs: )[\d.]+/u,
        twoDecimals(palamedes.medianMs),
        "cold median",
      );
      block = replaceOnce(
        block,
        /(warmMs: )[\d.]+/u,
        twoDecimals(palamedes.warm.medianMs),
        "warm median",
      );
      return replaceOnce(
        block,
        /(touchedFiles: )\d+/u,
        palamedes.warm.touchedFiles,
        "touched files",
      );
    });
  }
  replaceIn("export const BENCH_META =", (block) => {
    const quote = (value) => JSON.stringify(value);
    block = replaceOnce(
      block,
      /(generated: )"[^"]*"/u,
      quote(report.generatedAt.slice(0, 10)),
      "date",
    );
    block = replaceOnce(block, /(node: )"[^"]*"/u, quote(report.environment.nodeVersion), "node");
    block = replaceOnce(
      block,
      /(platform: )"[^"]*"/u,
      quote(`${report.environment.platform}/${report.environment.arch}`),
      "platform",
    );
    block = replaceOnce(
      block,
      /(machine:\s+)"[^"]*"/u,
      quote(describeMachine(report.environment)),
      "machine",
    );
    return replaceOnce(block, /(runs: )\d+/u, report.runs, "runs");
  });
  return next;
}

const realisticComparison = (report, tool) =>
  report.comparisons.find((c) => c.profile === "realistic" && c.comparedTool === tool);

/* The fbtee dossier quotes the realistic medians in one sentence; its factor is rounded prose. */
export function syncFbteeDossier(source, report) {
  const pattern =
    /(seven-run cold median was\s+)[\d,.]+(\s+ms for fbtee and\s+)[\d,.]+(\s+ms for Palamedes)/u;
  assert.ok(pattern.test(source), "fbtee dossier: cannot place the benchmark sentence");
  const comparison = realisticComparison(report, "fbtee");
  const ms = (value) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return source.replace(
    pattern,
    (_match, a, b, c) =>
      `${a}${ms(comparison.comparedMedianMs)}${b}${ms(comparison.palamedesMedianMs)}${c}`,
  );
}

async function main(argv) {
  const check = argv.includes("--check");
  const directory = argv.find((arg) => !arg.startsWith("--"));
  assert.ok(directory, "Pass the directory of a downloaded benchmarks artifact");
  const source = path.resolve(directory);
  const read = async (file) => JSON.parse(await readFile(path.join(source, file), "utf8"));
  const react = await read("e2e-workflow/latest.json");
  const frameworks = await read("frameworks/latest.json");
  assertPublishable(react, "React comparison");
  assertPublishable(frameworks, "framework extension");
  assert.equal(
    react.environment.revision,
    frameworks.environment.revision,
    "both suites must come from one revision",
  );
  assert.equal(
    react.environment.runner.runUrl,
    frameworks.environment.runner.runUrl,
    "both suites must come from one workflow run",
  );
  console.log(
    `Publishable: ${react.environment.runner.runUrl} at ${react.environment.revision}, ${react.runs} runs per lane`,
  );
  if (check) return;

  const copies = [
    ["e2e-workflow/latest.json", `${RESULTS}/latest.json`],
    ["e2e-workflow/latest.md", `${RESULTS}/latest.md`],
    ["frameworks/latest.json", `${RESULTS}/frameworks/latest.json`],
    ["frameworks/latest.md", `${RESULTS}/frameworks/latest.md`],
    ["frameworks/intlayer-roundtrip.json", `${RESULTS}/frameworks/intlayer-roundtrip.json`],
    ["frameworks/intlayer-roundtrip.md", `${RESULTS}/frameworks/intlayer-roundtrip.md`],
  ];
  for (const [from, to] of copies) {
    await mkdir(path.dirname(path.join(repoRoot, to)), { recursive: true });
    await copyFile(path.join(source, from), path.join(repoRoot, to));
  }
  for (const [file, sync] of [
    ["site/app/data/bench.ts", syncBenchSource],
    ["docs/research/competitors/frameworks/fbtee.md", syncFbteeDossier],
  ]) {
    const target = path.join(repoRoot, file);
    await writeFile(target, sync(await readFile(target, "utf8"), react));
  }
  console.log(
    "Replaced the checked reports and the quoted medians (bench.ts, the fbtee dossier). Run pnpm format and node scripts/verify-site-bench-data.mjs: it checks the medians exactly and the rounded factor ranges in BENCH_FACTOR_RANGES against the new report.",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
