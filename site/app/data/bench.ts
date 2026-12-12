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
  node: "v24.22.3",
  platform: "linux/x64",
  /** Where the report was measured, as the report itself names it. */
  machine: "GitHub-hosted ubuntu-24.04 runner (Intel Xeon Platinum 8370C, 4 logical CPUs, 16 GB)",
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
      medianMs: 8.19,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 928.57,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 89.19,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 93.82,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 398.71,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 690.97,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "113.36×",
    formatjs: "10.89×",
    fbtee: "11.45×",
    i18nextCli: "48.67×",
    gt: "84.35×",
  },
};

export const BENCH_MEDIUM: BenchCorpus = {
  id: "medium",
  title: "Medium corpus — 240 files, 1920 messages (median of 7 runs)",
  corpus: "240 files, 1920 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 16.38,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 1240.71,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 111.76,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 132.71,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 708.09,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 793.7,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "75.74×",
    formatjs: "6.82×",
    fbtee: "8.10×",
    i18nextCli: "43.23×",
    gt: "48.45×",
  },
};

export const BENCH_REALISTIC: BenchCorpus = {
  id: "realistic",
  title: "Realistic corpus — 1,500 files across ~400k lines, 6,000 messages (median of 7 runs)",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 83.18,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 7978.94,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 331.72,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 320.5,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 7850.36,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 6032.02,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "95.93×",
    formatjs: "3.99×",
    fbtee: "3.85×",
    i18nextCli: "94.38×",
    gt: "72.52×",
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
  coldMs: 8.19,
  warmMs: 7.78,
};

export const BENCH_MEDIUM_WARM: BenchWarm = {
  id: "medium",
  corpus: "240 files, 1920 messages",
  touchedFiles: 5,
  coldMs: 16.38,
  warmMs: 14.87,
};

export const BENCH_REALISTIC_WARM: BenchWarm = {
  id: "realistic",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  touchedFiles: 5,
  coldMs: 83.18,
  warmMs: 46.1,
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
