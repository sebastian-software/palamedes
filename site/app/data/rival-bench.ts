import {
  BENCH_META,
  BENCH_REALISTIC,
  BENCH_TOOL_VERSIONS,
  displayBenchmarkTime,
  displayFactorRange,
  type BenchFactorKey,
} from "./bench";

/*
 * The measured half of a comparison page, read from the one checked report. Prose quotes the
 * rounded range; the two exact medians stand beside the machine that ran them (ADR-011).
 */
const MEASURED: Partial<Record<string, { tool: string; key: BenchFactorKey }>> = {
  lingui: { tool: "Lingui", key: "lingui" },
  fbtee: { tool: "fbtee", key: "fbtee" },
  i18next: { tool: "i18next-cli", key: "i18nextCli" },
  "react-intl": { tool: "React Intl", key: "formatjs" },
};

export interface RivalBench {
  /** "30× to 100×", true on every machine measured. */
  range: string;
  bars: { name: string; version?: string; time: string; width: string; ours: boolean }[];
  /** Set where the other tool's run does less than extract plus catalog update. */
  narrower?: string;
  corpus: string;
  runs: number;
  machine: string;
  node: string;
  date: string;
}

export function rivalBench(slug: string): RivalBench | undefined {
  const measured = MEASURED[slug];
  if (!measured) return undefined;
  const theirs = BENCH_REALISTIC.rows.find((row) => row.tool === measured.tool);
  const ours = BENCH_REALISTIC.rows.find((row) => row.accent);
  if (!theirs || !ours) throw new Error(`rival-bench.ts: no realistic rows for ${slug}`);
  const longest = Math.max(theirs.medianMs, ours.medianMs);
  return {
    range: displayFactorRange(measured.key),
    bars: [theirs, ours].map((row) => ({
      name: row.displayName,
      version: BENCH_TOOL_VERSIONS[row.tool],
      time: displayBenchmarkTime(row.medianMs),
      width: `${((row.medianMs / longest) * 100).toFixed(2)}%`,
      ours: row === ours,
    })),
    narrower: theirs.sameScope ? undefined : theirs.scope,
    corpus: BENCH_REALISTIC.corpus,
    runs: BENCH_META.runs,
    machine: BENCH_META.machine,
    node: BENCH_META.node,
    date: new Date(`${BENCH_META.generated}T00:00:00Z`).toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
}
