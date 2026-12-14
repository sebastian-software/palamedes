/*
 * The figures the home page quotes, in one place and derived from the site's checked data,
 * so the page cannot drift from the reports behind it. The race reads `bench.ts`, the one
 * benchmark report every page shows; scripts/verify-site-bench-data.mjs checks it against
 * the report on every site build.
 */
import {
  BENCH_META,
  BENCH_REALISTIC,
  BENCH_TOOL_VERSIONS,
  CATALOG_UPDATE_KEYS,
  displayBenchmarkTime,
  displayFactorRange,
} from "./bench";
import { frameworkMarkAsset } from "../components/FrameworkIdentity";
import { browserRuntime, formatRuntimeKB } from "./browser-runtime";
import { frameworkLandingHref } from "./framework-landing";
import { cellFor, FRAMEWORKS } from "./matrix";
import { rivalBySlug } from "./rivals";

/** "2026-12-11" as "11 December 2026", the draft's way of writing a report date. */
function reportDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const rows = [...BENCH_REALISTIC.rows].sort((a, b) => a.medianMs - b.medianMs);
const slowest = Math.max(...rows.map((row) => row.medianMs));
const palamedes = rows.find((row) => row.accent);
if (!palamedes) throw new Error("The realistic benchmark has no Palamedes row");
const sameJob = rows.filter((row) => row.sameScope);

function scaleMarks(slowestMs: number) {
  const seconds = Math.floor(slowestMs / 1000);
  const step = Math.ceil((seconds + 1) / 6);
  return Array.from({ length: Math.floor(seconds / step) + 1 }, (_, i) => ({
    label: i ? `${i * step} s` : "0",
    left: `${((i * step * 1000 * 100) / slowestMs).toFixed(2)}%`,
  }));
}

/** The extraction race at stop II: one bar per tool, drawn to scale. */
export const RACE = {
  palamedes: {
    value: Math.round(palamedes.medianMs).toLocaleString("en-US"),
    unit: "ms",
  },
  /**
   * The tools that do the same job (extract plus catalog update) on the same corpus. Prose
   * states how much longer they take as the rounded range that holds on every machine
   * measured (ADR-011); the exact medians stay in the race, beside the machine that ran them.
   */
  others: {
    count: sameJob.length,
    factor: displayFactorRange(...CATALOG_UPDATE_KEYS),
  },
  rows: rows.map((row) => ({
    tool: row.displayName,
    accent: Boolean(row.accent),
    sameScope: row.sameScope || Boolean(row.accent),
    version: BENCH_TOOL_VERSIONS[row.tool],
    value: displayBenchmarkTime(row.medianMs),
    /** Bar length relative to the slowest tool. */
    width: `${((row.medianMs / slowest) * 100).toFixed(2)}%`,
    /** The bars run in real time: each takes as long as its tool did. */
    duration: `${(row.medianMs / 1000).toFixed(2)}s`,
  })),
  /**
   * The scale under the bars: marks at whole seconds, placed where that time ends a bar. The
   * draft has room for six marks, so a longer race marks every second or third second.
   */
  scale: scaleMarks(slowest),
  corpus: BENCH_REALISTIC.corpus,
  runs: BENCH_META.runs,
  /** The report's "Warmup:" line; `bench.ts` does not carry it, home.test.ts checks it. */
  warmup: 3,
  /** The machine the report names, which the page has to name beside the figures. */
  machine: BENCH_META.machine,
  node: BENCH_META.node,
  date: reportDate(BENCH_META.generated),
};

/** The version each tool was measured at, as the report records it. */
export const RACE_VERSIONS = {
  Palamedes: BENCH_TOOL_VERSIONS.Palamedes,
  "React Intl": BENCH_TOOL_VERSIONS["React Intl"],
  fbtee: BENCH_TOOL_VERSIONS.fbtee,
  Lingui: BENCH_TOOL_VERSIONS.Lingui,
  "General Translation": BENCH_TOOL_VERSIONS["General Translation"],
  "i18next-cli": BENCH_TOOL_VERSIONS["i18next-cli"],
};

/** One tool's median as the race shows it. */
const core = browserRuntime.profiles.find((profile) => profile.id === "core");
const react = browserRuntime.profiles.find((profile) => profile.id === "react");
if (!core || !react) throw new Error("The browser runtime report lacks the core or React profile");

/** What the browser carries, at stop V. */
export const RUNTIME = {
  core: formatRuntimeKB(core.bytes.gzip),
  react: formatRuntimeKB(react.bytes.gzip),
  measuredAt: browserRuntime.measuredAt,
};

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** Small counts in words, as the page's prose writes them. */
export function numberWord(n: number): string {
  return WORDS[n] ?? n.toLocaleString("en-US");
}

/** The weave at the arrival: every framework against every way of choosing the language. */
const WEAVE_STRATEGIES = [
  { slug: "cookie", strategy: "cookie", label: "Cookie" },
  { slug: "route", strategy: "route", label: "Route" },
  { slug: "subdomain", strategy: "subdomain", label: "Subdomain" },
  { slug: "tld", strategy: "domain", label: "Domain" },
] as const;

export const WEAVE = [...FRAMEWORKS]
  .sort((a, b) => a.name.localeCompare(b.name, "en"))
  .map((framework) => {
    const asset = frameworkMarkAsset(framework.slug);
    return {
      slug: framework.slug,
      name: framework.name,
      href: frameworkLandingHref(framework.slug),
      logo: asset ? `/framework-logos/${asset}` : undefined,
      cells: WEAVE_STRATEGIES.map(({ slug, strategy, label }) => {
        const cell = cellFor(framework.slug, slug);
        const links = cell.status === "live" ? (cell.demoLinks ?? []) : [];
        // The draft opens the German version wherever the address names the language.
        const link = links.find((candidate) => candidate.label === "de") ?? links[0];
        return { strategy, label, href: link?.href };
      }),
    };
  });

/** The benchmark row behind each comparison, where the checked harness measured that tool. */
const BENCH_TOOL_FOR_RIVAL: Partial<Record<string, string>> = {
  lingui: "Lingui",
  i18next: "i18next-cli",
  "react-intl": "React Intl",
  fbtee: "fbtee",
};

/** The comparison page for a tool; throws when the site has none, so the card cannot dangle. */
export function compareHref(slug: string): string {
  return `/compare/${rivalBySlug(slug).slug}`;
}

/** Whether the tool appears in the race at stop II. */
export function isTimed(slug: string): boolean {
  const tool = BENCH_TOOL_FOR_RIVAL[slug];
  return Boolean(tool && BENCH_REALISTIC.rows.some((row) => row.tool === tool));
}
