import {
  BENCH_META,
  BENCH_TOOL_VERSIONS,
  displayBenchmarkFactor,
  displayBenchmarkTime,
  type BenchCorpus,
  type BenchWarm,
} from "~/data/bench";
import { Sign, surface } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { TableScroll } from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import * as kit from "~/components/story/kit.css";
import { decisionHref, docsHref } from "~/data/links";
import { BenchmarkVersion } from "./BenchmarkVersion";

const COMPARISON_HREFS: Readonly<Partial<Record<string, string>>> = {
  Lingui: "/compare/lingui",
  "React Intl": "/compare/react-intl",
  fbtee: "/compare/fbtee",
  "i18next-cli": "/compare/i18next",
};

/*
 * The benchmark is a result ledger rather than a proportional chart. At the
 * realistic ratios a linear bar makes the winner unreadable, while a unit grid
 * adds dozens of marks without adding information. The table keeps exact row
 * relationships, scope, and native semantics while deliberately presenting
 * honest rounded public values. Exact medians remain in the checked source.
 */
export function BenchmarkLedger({ corpus, warm }: { corpus: BenchCorpus; warm?: BenchWarm }) {
  const baseline = corpus.rows.find((row) => row.tool === "Palamedes");
  if (!baseline) {
    throw new Error(`Benchmark corpus ${corpus.id} has no Palamedes baseline`);
  }

  const rows = [...corpus.rows].sort((left, right) => left.order - right.order);

  return (
    <div className={`${surface.clay} ${css.clay}`} data-covers="">
      <div className={css.clayHead}>
        <div>
          <p className={kit.eyebrow}>Checked result ledger · React</p>
          <h3 className={css.clayTitle}>{corpus.title}</h3>
        </div>
        <Sign href={docsHref("benchmark-e2e-workflow")} linkAs={SiteLink}>
          Methodology
        </Sign>
      </div>

      <TableScroll label="Benchmark results; scroll horizontally when needed">
        <table className={css.table} style={{ minWidth: "34rem" }}>
          <caption className={kit.hiddenText}>
            Rounded workflow times and relative factors for {corpus.corpus}. Exact values are
            available in the checked benchmark report.
          </caption>
          <thead>
            <tr>
              <th scope="col">Workflow</th>
              <th scope="col" className="is-number">
                Result
              </th>
              <th scope="col" className="is-number">
                Relative time
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const accent = row.accent;
              const comparisonHref = COMPARISON_HREFS[row.tool];
              return (
                <tr key={row.tool} className={accent ? css.ours : undefined}>
                  <th scope="row">
                    <span className={css.rowName}>
                      {comparisonHref ? (
                        <a href={comparisonHref}>{row.displayName}</a>
                      ) : (
                        row.displayName
                      )}{" "}
                      <BenchmarkVersion version={BENCH_TOOL_VERSIONS[row.tool]} />
                    </span>
                    <span className={css.rowNote}>{row.scope}</span>
                  </th>
                  <td className="is-number">
                    <span className={css.figure}>
                      {accent && warm
                        ? `${displayBenchmarkTime(warm.warmMs).replace(" ms", "")}–${displayBenchmarkTime(row.medianMs)}*`
                        : displayBenchmarkTime(row.medianMs)}
                    </span>
                  </td>
                  <td className="is-number">
                    <span className={css.figureSmall}>
                      {displayBenchmarkFactor(row, baseline.medianMs)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>

      {warm ? (
        <p className={css.clayFoot}>
          * {displayBenchmarkTime(warm.warmMs)} is Palamedes on a cached re-run after{" "}
          {warm.touchedFiles} changed source files; {displayBenchmarkTime(baseline.medianMs)} is the
          cold workflow result. No speedup factor is calculated for the non-comparable cached run.{" "}
          <a href={decisionHref("022-extraction-cache")}>Cache details</a>.
        </p>
      ) : null}

      <p className={css.clayFoot}>
        Times are rounded to display precision and relative factors are rounded down. Exact medians
        remain in the checked report. One run on one machine: {BENCH_META.machine}, Node{" "}
        {BENCH_META.node}, {BENCH_META.generated}, median of {BENCH_META.runs} runs.
      </p>
    </div>
  );
}
