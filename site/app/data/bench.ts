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
   * Speedup ratios of this run, asserted against the checked-in report by
   * scripts/verify-site-bench-data.mjs. They are table data: prose quotes the
   * rounded BENCH_FACTOR_RANGES below instead.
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
  generated: "2026-12-12",
  node: "v24.22.3",
  platform: "linux/x64",
  /** Where the report was measured, as the report itself names it. */
  machine: "GitHub-hosted ubuntu-24.04 runner (AMD EPYC 7763, 4 logical CPUs, 16 GB)",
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
      medianMs: 10.41,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 1011.72,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 97.09,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 105.28,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 445.49,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 775.91,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "97.22×",
    formatjs: "9.33×",
    fbtee: "10.12×",
    i18nextCli: "42.81×",
    gt: "74.56×",
  },
};

export const BENCH_MEDIUM: BenchCorpus = {
  id: "medium",
  title: "Medium corpus — 240 files, 1920 messages (median of 7 runs)",
  corpus: "240 files, 1920 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 21.21,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 1358.6,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 127.58,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 143.08,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 748.22,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 882.87,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "64.04×",
    formatjs: "6.01×",
    fbtee: "6.74×",
    i18nextCli: "35.27×",
    gt: "41.62×",
  },
};

export const BENCH_REALISTIC: BenchCorpus = {
  id: "realistic",
  title: "Realistic corpus — 1,500 files across ~400k lines, 6,000 messages (median of 7 runs)",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  rows: [
    {
      tool: "Palamedes",
      medianMs: 92.18,
      accent: true,
      displayName: "Palamedes",
      scope: "extract + catalog update",
      sameScope: false,
      order: 0,
    },
    {
      tool: "Lingui",
      medianMs: 8566.8,
      displayName: "Lingui",
      scope: "extract + catalog update",
      sameScope: true,
      order: 2,
    },
    {
      tool: "React Intl",
      medianMs: 372.94,
      displayName: "React Intl",
      scope: "extraction only · narrower scope",
      sameScope: false,
      order: 1,
    },
    {
      tool: "fbtee",
      medianMs: 347.32,
      displayName: "fbtee",
      scope: "collect + two-catalog update · two CLI commands",
      sameScope: true,
      order: 3,
    },
    {
      tool: "i18next-cli",
      medianMs: 8192.51,
      displayName: "i18next-cli",
      scope: "extract + catalog update",
      sameScope: true,
      order: 5,
    },
    {
      tool: "General Translation",
      medianMs: 6165.4,
      displayName: "General Translation",
      scope: "extract + catalog update",
      sameScope: true,
      order: 4,
    },
  ],
  ratios: {
    lingui: "92.94×",
    formatjs: "4.05×",
    fbtee: "3.77×",
    i18nextCli: "88.88×",
    gt: "66.89×",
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
  coldMs: 10.41,
  warmMs: 9.64,
};

export const BENCH_MEDIUM_WARM: BenchWarm = {
  id: "medium",
  corpus: "240 files, 1920 messages",
  touchedFiles: 5,
  coldMs: 21.21,
  warmMs: 18.46,
};

export const BENCH_REALISTIC_WARM: BenchWarm = {
  id: "realistic",
  corpus: "1,500 files (750 with i18n), ~400k lines, 6,000 messages",
  touchedFiles: 5,
  coldMs: 92.18,
  warmMs: 52.77,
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

/*
 * Rounded factors for titles, headlines, descriptions and prose. A single
 * factor depends on the machine: Lingui was 30× slower than Palamedes on a
 * 20-core Mac and 93× slower on the four-CPU hosted runner, with the same tool
 * versions. So copy outside the table states a range that holds on both.
 *
 * Each range covers the realistic-corpus factor of the Mac report from
 * sebastian-software/palamedes#1588 and of the four hosted runs behind
 * sebastian-software/palamedes#1593:
 *
 *   Lingui               30.4× on the Mac, 92.9× to 103.9× hosted
 *   React Intl            2.8× on the Mac,  3.4× to   4.1× hosted
 *   fbtee                 4.1× on the Mac,  3.8× to   4.3× hosted
 *   i18next-cli          79.7× on the Mac, 88.9× to  97.7× hosted
 *   General Translation  50.0× on the Mac, 66.9× to  78.3× hosted
 *
 * The ranges are hand-written. scripts/verify-site-bench-data.mjs fails the
 * build when the checked report's factor, rounded the same way, falls outside
 * its range; widen the range here then, and reread the copy that quotes it.
 */
export const BENCH_FACTOR_RANGES = {
  lingui: { low: 30, high: 100 },
  formatjs: { low: 3, high: 4 },
  fbtee: { low: 4, high: 4 },
  i18nextCli: { low: 80, high: 100 },
  gt: { low: 50, high: 80 },
} as const;

export type BenchFactorKey = keyof typeof BENCH_FACTOR_RANGES;

/*
 * The catalog-update workflows, which do the same work as Palamedes: fbtee
 * ships a native executable, the other three run as JavaScript. React Intl's
 * lane only extracts, so it stays out of ranges that span these workflows.
 */
export const JAVASCRIPT_CLI_KEYS = [
  "lingui",
  "i18nextCli",
  "gt",
] as const satisfies readonly BenchFactorKey[];
export const CATALOG_UPDATE_KEYS = [
  "fbtee",
  ...JAVASCRIPT_CLI_KEYS,
] as const satisfies readonly BenchFactorKey[];

/** "about 4×" for one rounded value, "30× to 100×" for a range across the given tools. */
export function displayFactorRange(...keys: BenchFactorKey[]): string {
  const low = Math.min(...keys.map((key) => BENCH_FACTOR_RANGES[key].low));
  const high = Math.max(...keys.map((key) => BENCH_FACTOR_RANGES[key].high));
  return low === high ? `about ${low}×` : `${low}× to ${high}×`;
}
