import { Card, Cards, Sign, Signs, surface } from "kerameikos/ui";

import { CopyCommand } from "~/components/CopyCommand";
import { SiteLink } from "~/components/frame/links";
import { pageMeta } from "~/lib/meta";
import { AppTrackingActivity } from "~/components/proof/AppTrackingActivity";
import { BenchmarkLedger } from "~/components/proof/BenchmarkLedger";
import { FrameworkBenchmarks } from "~/components/proof/FrameworkBenchmarks";
import * as proof from "~/components/proof/proof.css";
import { ScreenshotStrip } from "~/components/proof/ScreenshotStrip";
import {
  Chapter,
  ChapterPage,
  Chapters,
  Close,
  Note,
  Opening,
  Pass,
  TableScroll,
} from "~/components/story/chapters";
import * as css from "~/components/story/chapters.css";
import * as kit from "~/components/story/kit.css";
import {
  BENCH_MEDIUM,
  BENCH_MEDIUM_WARM,
  BENCH_META,
  BENCH_REALISTIC,
  BENCH_REALISTIC_WARM,
  BENCH_SMALL,
  BENCH_SMALL_WARM,
  displayBenchmarkTime,
  type BenchCorpus,
  type BenchWarm,
} from "~/data/bench";
import { CATALOG_QA_CARDS } from "~/data/features";
import contentStats from "~/data/generated/content-stats.json";
import decisionLedger from "~/data/generated/decision-ledger.json";
import { decisionHref, docsHref, repoHref } from "~/data/links";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: "Palamedes — benchmarks, verification, and the decision trail",
    description: `Claims you can re-run: checked-in extraction benchmarks, an executable ICU semantics proof, ${contentStats.smokeExampleCount} smoke-verified examples and ${contentStats.browserExampleCount} scheduled browser checks, and ${contentStats.adrCount} decision records.`,
    path: "/proof",
  });
}

const VERIFICATION_STEPS = [
  {
    title: "Build",
    body: `All ${contentStats.smokeExampleCount} example apps build and smoke-test against the workspace packages on relevant PRs and main pushes — no mocked integrations.`,
  },
  {
    title: "Drive",
    body: `${contentStats.browserExampleCount} browser-capable examples run the Playwright flow weekly or on manual dispatch: load, SSR output, locale switch, and localized server actions.`,
  },
  {
    title: "Capture",
    body: "Screenshots are versioned in the repo, so 'works across frameworks' is a diffable artifact, not a slide.",
  },
] satisfies ReadonlyArray<{ title: string; body: string }>;

const CORPORA: { corpus: BenchCorpus; warm: BenchWarm }[] = [
  { corpus: BENCH_SMALL, warm: BENCH_SMALL_WARM },
  { corpus: BENCH_MEDIUM, warm: BENCH_MEDIUM_WARM },
  { corpus: BENCH_REALISTIC, warm: BENCH_REALISTIC_WARM },
];

function sameScopeRange(corpus: BenchCorpus) {
  const baseline = corpus.rows.find((row) => row.tool === "Palamedes");
  if (!baseline) throw new Error(`Benchmark corpus ${corpus.id} has no Palamedes baseline`);
  const factors = corpus.rows
    .filter((row) => row.sameScope)
    .map((row) => Math.floor(row.medianMs / baseline.medianMs));
  return `${Math.min(...factors)}–${Math.max(...factors)}× slower`;
}

function CorpusLedger() {
  return (
    <div className={`${surface.clay} ${css.clay}`}>
      <div className={css.clayHead}>
        <div>
          <p className={kit.eyebrow}>End-to-end extract + catalog update</p>
          <h3 className={css.clayTitle}>React · Three checked corpora</h3>
        </div>
        <p className={proof.environment}>
          {BENCH_META.generated} · {BENCH_META.machine} · Node {BENCH_META.node} · median of{" "}
          {BENCH_META.runs}
        </p>
      </div>
      <TableScroll label="Cold, warm, and same-scope benchmark summary">
        <table className={`${css.table} ${proof.corpus}`}>
          <thead>
            <tr>
              {[
                "Corpus",
                "Palamedes cold",
                `Palamedes warm · ${BENCH_REALISTIC_WARM.touchedFiles} files touched`,
                "Same-scope tools",
              ].map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CORPORA.map(({ corpus, warm }) => (
              <tr key={corpus.id}>
                <th scope="row">
                  <span className={css.rowName}>{corpus.corpus}</span>
                </th>
                <td>
                  <span className={css.figure}>{displayBenchmarkTime(warm.coldMs)}</span>
                </td>
                <td>
                  <span className={css.figure}>{displayBenchmarkTime(warm.warmMs)}</span>
                </td>
                <td>
                  <span className={css.figureSmall}>{sameScopeRange(corpus)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );
}

const CHECKS = [
  { value: "3", label: "benchmark corpora, from 80 to 1,500 files, with reports in the repo" },
  {
    value: String(contentStats.smokeExampleCount),
    label: "example apps built and smoke-checked on relevant changes",
  },
  {
    value: String(contentStats.browserExampleCount),
    label: "of them driven in a real browser on a weekly schedule",
  },
  { value: String(contentStats.adrCount), label: "decision records, alternatives included" },
] as const;

export default function Proof() {
  return (
    <ChapterPage>
      <Opening
        name="Proof"
        title="Claims you can re-run."
        lede="Every benchmark number on this page comes from a report in the repository — with the fixtures and the command to reproduce it. If a measurement can’t be re-run, it doesn’t go on this page."
        primary={{ label: "Re-run the benchmarks", href: docsHref("benchmark-e2e-workflow") }}
        more={[
          {
            label: "Browse checked-in reports",
            href: repoHref("benchmarks/e2e-workflow/results", "tree"),
          },
          { label: "Try the live fragment demo", href: "/message-splitting" },
        ]}
        side={
          <Note label="What is checked, and how">
            <ul className={proof.checks}>
              {CHECKS.map((check) => (
                <li key={check.label} className={proof.check}>
                  <span className={proof.checkValue}>{check.value}</span>
                  <span className={proof.checkLabel}>{check.label}</span>
                </li>
              ))}
            </ul>
          </Note>
        }
      >
        <CopyCommand command="pnpm bench:e2e" label="Re-run from the repository root" />
      </Opening>
      <Chapters>
        <Pass />
        <Chapter
          number={1}
          name="Benchmarks"
          title="Extraction, measured in the frameworks you use."
          lede="The benchmark times the whole job: scanning source, extracting messages, writing output. Tools that also update catalogs are compared like for like; React Intl only extracts, so it is marked as narrower scope. Every run is checked for the same messages, not just timed. Palamedes’ cached re-run is shown on its own — a capability, not a race."
        >
          <CorpusLedger />
          <BenchmarkLedger corpus={BENCH_REALISTIC} warm={BENCH_REALISTIC_WARM} />
          <Note label="Honest note" data-note="emphasis">
            <p>
              These numbers come from one run on one machine, named in the checked-in report, not a
              marketing average. Your hardware will differ; the ratios are the signal. Commands to
              reproduce: <code>pnpm bench:e2e</code>. For why extraction is slow in the first place,
              see <SiteLink href="/i18n-performance">i18n performance</SiteLink>.
            </p>
          </Note>
          <FrameworkBenchmarks />
        </Chapter>
        <Pass />
        <Chapter
          number={2}
          name="Verification"
          title={`${contentStats.smokeExampleCount} apps built on every relevant change. ${contentStats.browserExampleCount} driven in a real browser every week.`}
          lede="“Works with your framework” is easy to say. Here it means an application that is built and smoke-checked — and, for the browser-verified examples, loaded, switched between languages, and captured as a screenshot you can diff."
        >
          <Cards className={css.cards3}>
            {VERIFICATION_STEPS.map((step) => (
              <Card key={step.title} title={step.title}>
                {step.body}
              </Card>
            ))}
          </Cards>
          <ScreenshotStrip />
        </Chapter>
        <Pass />
        <Chapter
          number={3}
          name="Catalog quality"
          title="Fast would be worthless if the catalogs were wrong."
          lede="Catalog semantics live in one dedicated engine (ferrocat): parsing, merging, structured audits, and ICU authoring diagnostics. The benchmark harness validates every tool run semantically — message inventories are compared, not just timed."
        >
          <Cards className={css.cards3}>
            {CATALOG_QA_CARDS.map((card) => (
              <Card
                key={card.title}
                title={card.title}
                href={card.href}
                linkAs={card.href?.startsWith("/") ? SiteLink : undefined}
              >
                {card.body}
              </Card>
            ))}
          </Cards>
        </Chapter>
        <Pass />
        <Chapter
          number={4}
          name="ICU semantics"
          title="ICU stays ICU from source to runtime."
          lede="A checked-in nested select + plural message runs through extraction, macro transformation, PO catalog update, catalog compilation, and six executions of the transformed runtime function. The proof compares exact messages and selector structure instead of treating ICU as a yes/no feature checkbox."
          side={
            <Note label="Exact boundary" data-note="emphasis">
              <p>
                This proves every stage Palamedes controls. A TMS remains an external boundary, so
                import and export fidelity depends on the selected product, format, and project
                configuration.
              </p>
            </Note>
          }
          intro={
            <Signs className={css.signs}>
              <Sign href="/icu-messageformat" linkAs={SiteLink}>
                What ICU MessageFormat is, and what survives the pipeline
              </Sign>
              <Sign href={docsHref("icu-semantics-proof")} linkAs={SiteLink}>
                Inspect and re-run the ICU proof
              </Sign>
              <Sign href={repoHref("proof/icu-semantics", "tree")} direction="out">
                Browse the fixture
              </Sign>
            </Signs>
          }
        />
        <Pass />
        <Chapter
          number={5}
          name="Decision trail"
          title={`${contentStats.adrCount} decisions, written down before you depend on them.`}
          lede="The ADRs cover message identity, the native boundary, adapter architecture — and, just as deliberately, what Palamedes refuses to own. Reading them is the fastest way to know if our tradeoffs match yours."
        >
          <div className={proof.decisions} role="region" aria-label="Architecture decision ledger">
            <div className={proof.decisionHead}>
              <span>No.</span>
              <span>Decision</span>
              <span className={proof.decisionStatus} style={{ color: "inherit" }}>
                Status
              </span>
            </div>
            <ol>
              {decisionLedger.map((decision) => (
                <li key={decision.number} className={proof.decisionRow}>
                  <span className={proof.decisionNumber}>{decision.number}</span>
                  <a href={decision.href}>{decision.title}</a>
                  <span className={proof.decisionStatus}>{decision.status}</span>
                </li>
              ))}
            </ol>
            <Signs className={css.signs}>
              <Sign href={decisionHref()} linkAs={SiteLink}>
                Open the full decision trail
              </Sign>
              <Sign href={docsHref("stability")} linkAs={SiteLink}>
                Stability &amp; versioning
              </Sign>
            </Signs>
          </div>
        </Chapter>
        <AppTrackingActivity />
      </Chapters>
      <Close
        title="Convinced by the receipts? Start with the guided quickstart."
        primary={{ label: "Get started", href: "/get-started" }}
        secondary={{ label: "Compare with your current tool", href: "/compare" }}
      />
    </ChapterPage>
  );
}
