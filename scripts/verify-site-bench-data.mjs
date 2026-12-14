/*
 * Guards site/app/data/bench.ts and prose quoting exact benchmark figures
 * against silent drift from the checked-in benchmark report. Parses the cold
 * median tables, the warm lane, and the speedup tables in
 * benchmarks/e2e-workflow/results/latest.md and fails the site build when the
 * hardcoded values no longer match, so updating the report forces a conscious
 * copy edit on every guarded surface.
 *
 * Speedup ratios come from the cold lane only. Warm numbers describe a
 * capability the compared tools do not have and must never reach a ratio, so
 * they are guarded separately: Palamedes warm against Palamedes cold, never
 * against another tool.
 *
 * The README links to the proof page instead of repeating benchmark figures;
 * its navigation is guarded by check-readme-ia.mjs.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadFrameworkBenchData } from "./framework-bench-data.mjs";
import { assertPublishable, factorRangeProblems } from "./publish-benchmark-reports.mjs";
import { describeMachine } from "../benchmarks/e2e-workflow/src/environment.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
await loadFrameworkBenchData(repoRoot);
const reportPath = join(repoRoot, "benchmarks/e2e-workflow/results/latest.md");
/*
 * The checked reports are the only source of published numbers, so each must
 * be a run that can be vouched for: steady, from an unmodified checkout, and
 * measured by the hosted workflow where every tool shares one machine.
 */
for (const [name, file] of [
  ["React comparison", "benchmarks/e2e-workflow/results/latest.json"],
  ["framework extension", "benchmarks/e2e-workflow/results/frameworks/latest.json"],
]) {
  try {
    assertPublishable(JSON.parse(readFileSync(join(repoRoot, file), "utf8")), name);
  } catch (error) {
    console.error(`verify-site-bench-data: ${file} is not publishable. ${error.message}`);
    process.exit(1);
  }
}
const benchTsPath = join(repoRoot, "site/app/data/bench.ts");
const benchmarkLedgerPath = join(repoRoot, "site/app/components/proof/BenchmarkLedger.tsx");
const fbteeDossierPath = join(repoRoot, "docs/research/competitors/frameworks/fbtee.md");

const report = readFileSync(reportPath, "utf8");
const benchTs = readFileSync(benchTsPath, "utf8");
const benchmarkLedger = readFileSync(benchmarkLedgerPath, "utf8");
const fbteeDossier = readFileSync(fbteeDossierPath, "utf8");
const ratioFields = {
  Lingui: "lingui",
  "React Intl": "formatjs",
  fbtee: "fbtee",
  "i18next-cli": "i18nextCli",
  "General Translation": "gt",
};

function sameValues(left, right) {
  return [...left].sort().join("\n") === [...right].sort().join("\n");
}

function parseSection(name) {
  const section = report.split(new RegExp(`^## ${name}$`, "m"))[1];
  if (!section) {
    fail(`could not find section "## ${name}" in ${reportPath}`);
  }
  /*
   * Only the cold lane feeds the site. The warm table repeats the same row
   * shape, so without this the last match would win and bench.ts would be
   * validated against warm medians — silently publishing cache-hit numbers as
   * the cross-tool comparison. See ADR-022.
   */
  const profileBody = section.split(/^## /m)[0];
  const coldStart = profileBody.indexOf("### Cold");
  if (coldStart === -1) {
    fail(`could not find a "### Cold" table in section "${name}" of ${reportPath}`);
  }
  const afterCold = profileBody.slice(coldStart + "### Cold".length);
  const warmStart = afterCold.indexOf("### Warm");
  const body = warmStart === -1 ? afterCold : afterCold.slice(0, warmStart);
  const medians = {};
  for (const match of body.matchAll(/^\|\s+([^|]+?)\s+\|\s+([\d.]+) ms\s+\|/gm)) {
    medians[match[1]] = Number(match[2]);
  }
  const speedups = {};
  for (const match of body.matchAll(
    /^\|\s+Palamedes vs ([^|]+?)\s+\|\s+Palamedes\s+\|\s+([\d.]+)x\s+\|/gmu,
  )) {
    speedups[match[1]] = match[2];
  }
  const tools = Object.keys(medians);
  const comparedTools = tools.filter((tool) => tool !== "Palamedes");
  if (!medians.Palamedes || !sameValues(Object.keys(speedups), comparedTools)) {
    fail(`could not parse medians/speedups from section "${name}" of ${reportPath}`);
  }
  return { medians, speedups, tools };
}

/*
 * The warm counterpart of parseSection. Palamedes is the only row read here on
 * purpose: the other tools re-extract in full, so their warm medians repeat
 * their cold ones and quoting them would invite a comparison the lane does not
 * support.
 */
function parseWarmLane(name) {
  const section = report.split(new RegExp(`^## ${name}$`, "m"))[1];
  if (!section) {
    fail(`could not find section "## ${name}" in ${reportPath}`);
  }
  const profileBody = section.split(/^## /m)[0];
  const warmStart = profileBody.indexOf("### Warm");
  if (warmStart === -1) {
    fail(`could not find a "### Warm" table in section "${name}" of ${reportPath}`);
  }
  const body = profileBody.slice(warmStart);
  const median = body.match(/^\|\s+Palamedes\s+\|\s+([\d.]+) ms\s+\|/m);
  const touched = body.match(/after touching (\d+) source files/);
  if (!median || !touched) {
    fail(`could not parse the warm Palamedes median from section "${name}" of ${reportPath}`);
  }
  return { medianMs: Number(median[1]), touchedFiles: Number(touched[1]) };
}

function fail(message) {
  console.error(`verify-site-bench-data: ${message}`);
  console.error(
    "The benchmark report and a guarded publication surface have diverged. " +
      "Update the constants in bench.ts and any prose quoting them to match the report.",
  );
  process.exit(1);
}

function extractAssignedObjectBody(source, label) {
  const assignmentIndex = source.indexOf(label);
  if (assignmentIndex === -1) {
    return null;
  }

  const openIndex = source.indexOf("{", assignmentIndex + label.length);
  if (openIndex === -1) {
    return null;
  }

  let depth = 0;
  let quote = null;
  let inLineComment = false;
  let inBlockComment = false;
  let escaped = false;

  for (let index = openIndex; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (inLineComment) {
      if (char === "\n") inLineComment = false;
      continue;
    }

    if (inBlockComment) {
      if (char === "*" && next === "/") {
        inBlockComment = false;
        index += 1;
      }
      continue;
    }

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === "/" && next === "/") {
      inLineComment = true;
      index += 1;
      continue;
    }

    if (char === "/" && next === "*") {
      inBlockComment = true;
      index += 1;
      continue;
    }

    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }

    if (char === "{") {
      depth += 1;
      continue;
    }

    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openIndex + 1, index);
      }
    }
  }

  return null;
}

function parseBenchSection(name) {
  const body = extractAssignedObjectBody(benchTs, `export const BENCH_${name}: BenchCorpus =`);
  if (!body) {
    fail(`could not find BENCH_${name} in ${benchTsPath}`);
  }
  const medians = {};
  const scopes = {};
  for (const match of body.matchAll(
    /\{[\s\S]*?tool: "([^"]+)"[\s\S]*?medianMs: ([\d.]+)[\s\S]*?scope: "([^"]+)"[\s\S]*?\}/gu,
  )) {
    medians[match[1]] = Number(match[2]);
    scopes[match[1]] = match[3];
  }
  const speedups = {};
  for (const [tool, field] of Object.entries(ratioFields)) {
    const match = body.match(new RegExp(`${field}: "([\\d.]+)×"`));
    if (match) speedups[tool] = match[1];
  }
  const tools = Object.keys(medians);
  const comparedTools = tools.filter((tool) => tool !== "Palamedes");
  if (
    !medians.Palamedes ||
    !sameValues(Object.keys(scopes), tools) ||
    !sameValues(Object.keys(speedups), comparedTools)
  ) {
    fail(`could not parse medians/ratios from BENCH_${name} in ${benchTsPath}`);
  }
  return { medians, speedups, scopes, tools };
}

function parseReportMeta() {
  const value = (label) => report.match(new RegExp(`^${label}: (.+)$`, "mu"))?.[1];
  const generated = value("Generated");
  const node = value("Node");
  const platform = value("Platform");
  const runs = value("Runs");
  // The machine is described from the report's recorded environment, so the
  // site and the publish script agree on one wording.
  const machine = describeMachine(
    JSON.parse(readFileSync(reportPath.replace(/\.md$/u, ".json"), "utf8")).environment,
  );
  if (!generated || !node || !platform || !runs || !machine) {
    fail(`could not parse benchmark metadata from ${reportPath}`);
  }
  return { generated: generated.slice(0, 10), node, platform, machine, runs: Number(runs) };
}

function parseBenchMeta() {
  const body = extractAssignedObjectBody(benchTs, "export const BENCH_META =");
  if (!body) fail(`could not find BENCH_META in ${benchTsPath}`);
  const stringValue = (field) => body.match(new RegExp(`${field}:\\s*"([^"]+)"`))?.[1];
  const runs = Number(body.match(/runs: (\d+)/u)?.[1]);
  const generated = stringValue("generated");
  const node = stringValue("node");
  const platform = stringValue("platform");
  const machine = stringValue("machine");
  if (!generated || !node || !platform || !machine || !runs) {
    fail(`could not parse BENCH_META in ${benchTsPath}`);
  }
  return { generated, node, platform, machine, runs };
}

function parseBenchWarm(name) {
  const body = extractAssignedObjectBody(benchTs, `export const BENCH_${name}_WARM: BenchWarm =`);
  if (!body) {
    fail(`could not find BENCH_${name}_WARM in ${benchTsPath}`);
  }
  const values = {};
  for (const field of ["touchedFiles", "coldMs", "warmMs"]) {
    const match = body.match(new RegExp(`${field}: ([\\d.]+)`));
    if (!match) {
      fail(`could not parse ${field} from BENCH_${name}_WARM in ${benchTsPath}`);
    }
    values[field] = Number(match[1]);
  }
  return values;
}

function parseFbteeDossierClaim() {
  const text = fbteeDossier.replace(/\s+/gu, " ");
  const match = text.match(
    /seven-run cold median was ([\d,.]+) ms for fbtee and ([\d,.]+) ms for Palamedes/u,
  );
  if (!match) {
    fail(`could not parse the realistic benchmark claim from ${fbteeDossierPath}`);
  }
  return {
    fbteeMedianMs: Number(match[1].replaceAll(",", "")),
    palamedesMedianMs: Number(match[2].replaceAll(",", "")),
  };
}

/* The hand-written rounded ranges that titles, headlines and prose quote. */
function parseFactorRanges() {
  const body = extractAssignedObjectBody(benchTs, "export const BENCH_FACTOR_RANGES =");
  if (!body) fail(`could not find BENCH_FACTOR_RANGES in ${benchTsPath}`);
  const ranges = {};
  for (const match of body.matchAll(/(\w+): \{ low: (\d+), high: (\d+) \}/gu)) {
    ranges[match[1]] = { low: Number(match[2]), high: Number(match[3]) };
  }
  if (!sameValues(Object.keys(ranges), Object.values(ratioFields))) {
    fail(`BENCH_FACTOR_RANGES in ${benchTsPath} must state one range per compared tool`);
  }
  return ranges;
}

function expect(label, condition) {
  if (!condition) {
    fail(`mismatch: ${label}`);
  }
}

const small = parseSection("Small");
const medium = parseSection("Medium");
const realistic = parseSection("Realistic");
const benchSmall = parseBenchSection("SMALL");
const benchMedium = parseBenchSection("MEDIUM");
const benchRealistic = parseBenchSection("REALISTIC");
const tools = benchRealistic.tools;
const comparedTools = tools.filter((tool) => tool !== "Palamedes");

for (const [label, parsed] of [
  ["report small", small],
  ["report medium", medium],
  ["report realistic", realistic],
  ["bench small", benchSmall],
  ["bench medium", benchMedium],
]) {
  expect(`${label} tool set differs from BENCH_REALISTIC`, sameValues(parsed.tools, tools));
}

const reportMeta = parseReportMeta();
const benchMeta = parseBenchMeta();
for (const field of ["generated", "node", "platform", "machine", "runs"]) {
  expect(
    `BENCH_META.${field}: report says ${reportMeta[field]}, bench.ts says ${benchMeta[field]}`,
    reportMeta[field] === benchMeta[field],
  );
}
const fbteeDossierClaim = parseFbteeDossierClaim();

const checks = [];
for (const [profile, reported, hardcoded] of [
  ["small", small, benchSmall],
  ["medium", medium, benchMedium],
  ["realistic", realistic, benchRealistic],
]) {
  for (const tool of tools) {
    checks.push([`${profile} ${tool} median`, reported.medians[tool], hardcoded.medians[tool]]);
  }
}

for (const [label, reported, quoted] of [
  [
    "fbtee dossier Palamedes median",
    realistic.medians.Palamedes,
    fbteeDossierClaim.palamedesMedianMs,
  ],
  ["fbtee dossier fbtee median", realistic.medians.fbtee, fbteeDossierClaim.fbteeMedianMs],
]) {
  expect(`${label}: report says ${reported}, dossier says ${quoted}`, reported === quoted);
}

/*
 * Factors in prose are rounded ranges, not this run's exact values: an exact
 * factor depends on the machine. The check accepts any report whose realistic
 * factors the stated ranges cover, and fails when one falls outside.
 */
const factorRanges = parseFactorRanges();
for (const problem of factorRangeProblems(
  Object.fromEntries(
    Object.entries(ratioFields).map(([tool, field]) => [field, Number(realistic.speedups[tool])]),
  ),
  factorRanges,
)) {
  fail(
    `stated factor range no longer covers the report: ${problem}. Widen BENCH_FACTOR_RANGES in ${benchTsPath} and reread the copy that quotes it.`,
  );
}
// ADR-011: an extraction-only lane stays out of a range that spans workflows.
const sameScopeRanges = Object.entries(ratioFields)
  .filter(([tool]) => !benchRealistic.scopes[tool].startsWith("extraction only"))
  .map(([, field]) => factorRanges[field]);
expect("four catalog-update workflows carry a stated range", sameScopeRanges.length === 4);
const lows = sameScopeRanges.map((range) => range.low);
const highs = sameScopeRanges.map((range) => range.high);
const overallRange = `${Math.min(...lows)}× to ${Math.max(...highs)}×`;
expect(
  `performance topic title must quote the stated range of the catalog-update workflows (${overallRange})`,
  readFileSync(join(repoRoot, "site/app/data/topics.ts"), "utf8").includes(
    `i18n extraction performance — ${overallRange} faster on a checked benchmark`,
  ),
);

for (const [label, reported, hardcoded] of checks) {
  expect(`${label}: report says ${reported}, bench.ts says ${hardcoded}`, reported === hardcoded);
}

for (const [profile, reported, hardcoded] of [
  ["small", small, benchSmall],
  ["medium", medium, benchMedium],
  ["realistic", realistic, benchRealistic],
]) {
  for (const tool of comparedTools) {
    expect(
      `${profile} speedup vs ${tool} (${reported.speedups[tool]}x)`,
      reported.speedups[tool] === hardcoded.speedups[tool],
    );
  }
}

/*
 * Warm lane. Each constant is pinned to both report numbers it quotes: the
 * warm median it advertises and the cold median it is shown against, so a
 * re-record can never leave a warm figure paired with a stale cold one.
 */
for (const [profile, section, constant] of [
  ["small", "Small", "SMALL"],
  ["medium", "Medium", "MEDIUM"],
  ["realistic", "Realistic", "REALISTIC"],
]) {
  const reportedWarm = parseWarmLane(section);
  const reportedCold = parseSection(section).medians.Palamedes;
  const hardcoded = parseBenchWarm(constant);
  expect(
    `${profile} warm median: report says ${reportedWarm.medianMs}, bench.ts says ${hardcoded.warmMs}`,
    reportedWarm.medianMs === hardcoded.warmMs,
  );
  expect(
    `${profile} warm-lane cold reference: report says ${reportedCold}, bench.ts says ${hardcoded.coldMs}`,
    reportedCold === hardcoded.coldMs,
  );
  expect(
    `${profile} touched files: report says ${reportedWarm.touchedFiles}, bench.ts says ${hardcoded.touchedFiles}`,
    reportedWarm.touchedFiles === hardcoded.touchedFiles,
  );
}

expect(
  "BenchmarkLedger derives its public benchmark figures from bench.ts",
  benchmarkLedger.includes("displayBenchmarkTime(row.medianMs)"),
);
expect(
  "BenchmarkLedger renders each row scope from bench.ts",
  benchmarkLedger.includes("row.scope"),
);

console.log("verify-site-bench-data: guarded benchmark surfaces match latest.md");
