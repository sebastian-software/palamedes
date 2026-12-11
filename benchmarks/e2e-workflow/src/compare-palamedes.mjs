/*
 * Regression check: measures two Palamedes builds next to each other on the
 * same machine in the same run, so the two medians are comparable. Nothing is
 * stored as a series; the output answers "is this build slower than the last
 * release?" for one run and is then thrown away.
 *
 *   git worktree add ../palamedes-previous palamedes-v2.3.0
 *   node benchmarks/e2e-workflow/src/compare-palamedes.mjs \
 *     --baseline ../palamedes-previous --baseline-label 2.3.0
 *
 * Each checkout is built with the release profile. Runs alternate between the
 * builds (A B B A …), reset catalogs and caches before every run, and validate
 * the written catalogs outside the timer.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { CLI_BUILD_ARGS, cliArtifacts } from "./cargo.mjs";
import { DEFAULT_SEED, PROFILE_DEFINITIONS, createWorkflowCorpus } from "./corpus.mjs";
import {
  assessSteadiness,
  describeMachine,
  machineEnvironment,
  trimmedSpreadPercent,
} from "./environment.mjs";
import { runCommand } from "./exec.mjs";
import { resetWorkspace, validateToolResult } from "./run.mjs";

const repoRoot = path.resolve(import.meta.dirname, "../../..");

async function buildCheckout(checkout, label, stateRoot) {
  const root = path.resolve(checkout);
  const built = cliArtifacts((await runCommand("cargo", CLI_BUILD_ARGS, { cwd: root })).stdout);
  const stateDir = path.join(stateRoot, label.replaceAll(/[^\w.-]/gu, "_"));
  await mkdir(stateDir, { recursive: true });
  const env = {
    APP_TRACKING_STATE_DIR: stateDir,
    ...(built.catalogDirectory ? { PALAMEDES_UI_CATALOG_DIR: built.catalogDirectory } : {}),
  };
  const version = (await runCommand(built.binary, ["version"], { cwd: root, env })).stdout
    .split(/\r?\n/u)[0]
    .trim();
  const revision = (await runCommand("git", ["rev-parse", "HEAD"], { cwd: root })).stdout.trim();
  return { label, binary: built.binary, env, version, revision };
}

export function summarizeComparison(baselineSamples, candidateSamples) {
  const median = (samples) =>
    [...samples].sort((left, right) => left - right)[Math.floor(samples.length / 2)];
  const baselineMs = median(baselineSamples);
  const candidateMs = median(candidateSamples);
  const spreadPercent = Math.max(
    trimmedSpreadPercent(baselineSamples),
    trimmedSpreadPercent(candidateSamples),
  );
  const changePercent = (candidateMs / baselineMs - 1) * 100;
  return {
    baselineMs,
    candidateMs,
    changePercent,
    spreadPercent,
    // A difference inside the spread of either build is not a finding.
    verdict:
      Math.abs(changePercent) <= spreadPercent
        ? "within spread"
        : changePercent > 0
          ? "slower"
          : "faster",
  };
}

function renderMarkdown(report) {
  const lines = [
    "# Palamedes release comparison",
    "",
    `Generated: ${report.generatedAt}`,
    `Machine: ${describeMachine(report.environment)}`,
    `Baseline: ${report.baseline.label} (${report.baseline.version}, ${report.baseline.revision})`,
    `Candidate: ${report.candidate.label} (${report.candidate.version}, ${report.candidate.revision})`,
    `Warmup: ${report.warmup}`,
    `Runs: ${report.runs}`,
    "",
    "Cold `pmds extract` on the e2e workflow corpus, both builds alternating in one run. A change smaller than the larger spread of the two builds is reported as within spread.",
    "",
    "| Profile | Baseline | Candidate | Change | Spread | Verdict |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
    ...report.profiles.map(
      (row) =>
        `| ${row.profile} | ${row.baselineMs.toFixed(2)} ms | ${row.candidateMs.toFixed(2)} ms | ${row.changePercent >= 0 ? "+" : ""}${row.changePercent.toFixed(1)} % | ${row.spreadPercent.toFixed(1)} % | ${row.verdict} |`,
    ),
    "",
    report.steadiness.steady
      ? "Every lane of this run is steady."
      : `Not steady: ${report.steadiness.unsteady
          .map((lane) => `${lane.label} (${lane.spreadPercent.toFixed(1)} %)`)
          .join(", ")}. Repeat the comparison, with more runs if needed.`,
  ];
  return `${lines.join("\n")}\n`;
}

async function main() {
  const { values } = parseArgs({
    options: {
      baseline: { type: "string" },
      "baseline-label": { type: "string", default: "baseline" },
      candidate: { type: "string", default: repoRoot },
      "candidate-label": { type: "string", default: "candidate" },
      profile: { type: "string", default: "small,medium,realistic" },
      runs: { type: "string", default: "7" },
      warmup: { type: "string", default: "3" },
      "output-dir": { type: "string" },
      "require-steady": { type: "boolean", default: false },
    },
  });
  if (!values.baseline)
    throw new Error("--baseline <checkout of the previous release> is required");
  const runs = Number(values.runs);
  const warmup = Number(values.warmup);
  if (!Number.isInteger(runs) || runs < 1 || !Number.isInteger(warmup) || warmup < 0)
    throw new Error("runs must be a positive integer; warmup must be a nonnegative integer");
  const profiles = values.profile.split(",").map((profile) => profile.trim());
  for (const profile of profiles)
    if (!PROFILE_DEFINITIONS[profile]) throw new Error(`Unknown profile ${profile}`);

  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "palamedes-release-compare-"));
  try {
    const builds = [
      await buildCheckout(values.baseline, values["baseline-label"], tempRoot),
      await buildCheckout(values.candidate, values["candidate-label"], tempRoot),
    ];
    const rows = [];
    const lanes = [];
    for (const profileName of profiles) {
      const corpus = await createWorkflowCorpus({
        profileName,
        rootDir: tempRoot,
        seed: DEFAULT_SEED,
        tools: ["palamedes"],
      });
      const root = corpus.roots.palamedes;
      const samples = [[], []];
      for (let round = 0; round < warmup + runs; round += 1) {
        // A B, B A, A B … so neither build always runs first.
        for (const index of round % 2 ? [1, 0] : [0, 1]) {
          const build = builds[index];
          await resetWorkspace(root);
          const startedAt = process.hrtime.bigint();
          await runCommand(build.binary, ["extract", "--config", "palamedes.yaml"], {
            cwd: root,
            env: build.env,
          });
          const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
          await validateToolResult("palamedes", corpus);
          if (round >= warmup) samples[index].push(elapsedMs);
        }
      }
      rows.push({
        profile: profileName,
        ...summarizeComparison(samples[0], samples[1]),
        baselineSamplesMs: samples[0],
        candidateSamplesMs: samples[1],
      });
      lanes.push(
        { label: `${profileName} ${builds[0].label}`, samplesMs: samples[0] },
        { label: `${profileName} ${builds[1].label}`, samplesMs: samples[1] },
      );
    }
    const strip = ({ label, version, revision }) => ({ label, version, revision });
    const report = {
      schemaVersion: 1,
      benchmark: "palamedes-release-comparison",
      generatedAt: new Date().toISOString(),
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        ...machineEnvironment(),
      },
      baseline: strip(builds[0]),
      candidate: strip(builds[1]),
      warmup,
      runs,
      steadiness: assessSteadiness(lanes),
      profiles: rows,
    };
    const markdown = renderMarkdown(report);
    console.log(markdown);
    if (values["output-dir"]) {
      const output = path.resolve(values["output-dir"]);
      await mkdir(output, { recursive: true });
      await writeFile(path.join(output, "comparison.json"), `${JSON.stringify(report, null, 2)}\n`);
      await writeFile(path.join(output, "comparison.md"), markdown);
    }
    if (values["require-steady"] && !report.steadiness.steady) process.exitCode = 1;
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
