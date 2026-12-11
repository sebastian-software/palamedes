/*
 * End-to-end extract + catalog-update benchmark numbers, quoted from the one
 * checked-in report benchmarks/e2e-workflow/results/latest.md. Every page that
 * shows these numbers reads them from here.
 *
 * The numbers and BENCH_META are rewritten by
 * scripts/publish-benchmark-reports.mjs when a new report is published; the
 * wording stays hand-written because page prose quotes it. Drift protection
 * lives in scripts/verify-site-bench-data.mjs, which parses latest.md on every
 * site build and fails when these constants no longer match the report.
 */

import versions from "./generated/benchmark-versions.json";

export const BENCH_TOOL_VERSIONS: Readonly<Record<string, string>> = versions;

export interface BenchRow {
  tool: string;
  medianMs: number;
  accent?: boolean;
  /** Public presentation metadata. Every measured tool must state its scope. */
  displayName: string;
  scope: string;
  sameScope: boolean;
  order: number;
}

export interface BenchCorpus {
  id: "small" | "medium" | "realistic";
  title: string;
  corpus: string;
  rows: BenchRow[];
  /*
   * Speedup ratios. The public ledger derives deliberately rounded factors
   * from the exact medians. These exact ratios are asserted against the
   * checked-in report by scripts/verify-site-bench-data.mjs, so numbers quoted
   * in prose can't silently drift.
   */
  ratios: { lingui: string; formatjs: string; fbtee: string; i18nextCli: string; gt: string };
}

/*
 * The warm lane: what the *next* extract costs after an edit, which is the run
 * a developer triggers dozens of times a day. Palamedes reuses its extraction
 * cache here (ADR-022); the compared tools have no comparable local cache and
 * re-extract in full, so their warm medians equal their cold ones.
 *
 * That is why this shape carries no competitor row and no ratio field: warm is
 * a capability difference, not a like-for-like race, and it must never reach a
 * speedup claim. The only comparison it supports is Palamedes against its own
 * cold run. scripts/verify-site-bench-data.mjs asserts both medians and the
 * touched-file count against the report.
 */
export interface BenchWarm {
  id: "small" | "medium" | "realistic";
  corpus: string;
  /** Source files edited before each warm run, per the report's warm lane. */
  touchedFiles: number;
  coldMs: number;
  warmMs: number;
}

export const BENCH_META = {
  generated: "2026-12-11",
  node: "v24.24.0",
  platform: "darwin/arm64",
  /** Where the report was measured, as the report itself names it. */
  machine: "Apple M1 Ultra, 20 logical CPUs, 64 GB, Darwin 27.2.0",
  runs: 7,
  reportPath: "benchmarks/e2e-workflow/results/latest.md",
};

/*
 * Only BENCH_REALISTIC is charted on the site (home + proof). BENCH_SMALL and
 * BENCH_MEDIUM are kept as the checked-in reference for the smaller corpora:
 * they back the tables in the benchmark docs and are validated against the
 * report by scripts/verify-site-bench-data.mjs. Keep all three in sync with
 * benchmarks/e2e-workflow/results/latest.md (the drift guard enforces it).
 */
export const BENCH_SMALL: BenchCorpus = {
  id: "small",
  title: "Small corpus — 80 files, 640 messages (median of 7 runs)",
  corpus: "80 files, 640 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 15.12,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 563.52,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 91.02,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 142.12,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 320.28,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 473.68,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "37.28×",
    formatjs: "6.02×",
    fbtee: "9.40×",
    i18nextCli: "21.19×",
    gt: "31.34×",
  },
};

export const BENCH_MEDIUM: BenchCorpus = {
  id: "medium",
  title: "Medium corpus — 240 files, 1920 messages (median of 7 runs)",
  corpus: "240 files, 1920 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 21.81,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 640,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 99.91,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 164.19,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 491.36,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 550.49,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "29.35×",
    formatjs: "4.58×",
    fbtee: "7.53×",
    i18nextCli: "22.53×",
    gt: "25.25×",
  },
};

export const BENCH_REALISTIC: BenchCorpus = {
  id: "realistic",
  title: "Realistic corpus — 1,500 files across ~400k lines, 6,000 messages (median of 7 runs)",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 69.69,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 2116.63,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 192.73,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 287.29,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 5553.26,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 3485.59,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "30.37×",
    formatjs: "2.77×",
    fbtee: "4.12×",
    i18nextCli: "79.69×",
    gt: "50.02×",
  },
};

/*
 * Only BENCH_REALISTIC_WARM is rendered — it is passed to BenchmarkLedger on
 * home, proof, and the topic pages, where it becomes a separate capability
 * callout. The two smaller corpora are kept for the same reason as their cold
 * counterparts: they back the doc tables and are guarded against the report.
 */
export const BENCH_SMALL_WARM: BenchWarm = {
  id: "small",
  corpus: "80 files, 640 messages",
  touchedFiles: 5,
  coldMs: 15.12,
  warmMs: 12.51,
};

export const BENCH_MEDIUM_WARM: BenchWarm = {
  id: "medium",
  corpus: "240 files, 1920 messages",
  touchedFiles: 5,
  coldMs: 21.81,
  warmMs: 16.4,
};

export const BENCH_REALISTIC_WARM: BenchWarm = {
  id: "realistic",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  touchedFiles: 5,
  coldMs: 69.69,
  warmMs: 35.62,
};

export function displayBenchmarkTime(ms: number): string {
  const roundedMs = Math.round(ms);
  if (roundedMs < 1000) {
    return `${roundedMs.toLocaleString("en-US")} ms`;
  }
  // Pick the unit from the whole-millisecond public value so 999.5 ms does
  // not surface as "1000 ms". Once in seconds, keep the source precision for
  // the one-decimal display instead of introducing a second rounding step.
  return `${(ms / 1000).toFixed(1)} s`;
}

export function displayBenchmarkFactor(row: BenchRow, baselineMs: number): string {
  return row.accent ? "1×" : `${Math.floor(row.medianMs / baselineMs)}×`;
}
