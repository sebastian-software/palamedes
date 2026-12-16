import { Card, Cards, Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { pageMeta } from "~/lib/meta";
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
import contentStats from "~/data/generated/content-stats.json";
import { REPO, decisionHref, docsHref } from "~/data/links";
import { NOT_FOR_YOU } from "~/data/fit";
import { NATIVE_SHIFT, RIVALS } from "~/data/rivals";

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title:
      "Palamedes compared — Lingui, fbtee, i18next, next-intl, React Intl, Paraglide, Intlayer, Tolgee",
    description: `Choose an i18n model that stays coherent as a TypeScript application grows. Compare Palamedes with ${RIVALS.length} alternatives through explicit recommendations, dated research, checked workflow evidence and honest exits.`,
    path: "/compare",
  });
}

function measuredWorkflow(rival: (typeof RIVALS)[number]) {
  return rival.rows.find((row) => row.palamedes.includes("¹"));
}

export default function Compare() {
  return (
    <ChapterPage>
      <Opening
        name="Compare"
        title="Choose the i18n model you can keep."
        lede={`Every i18n library makes a bet: where your text lives, who keeps it in sync, and what runs in the browser. Here is how Palamedes compares with ${RIVALS.length} alternatives — including the cases where another tool is the better choice.`}
        primary={{ label: "Compare the closest model: Lingui", href: "/compare/lingui" }}
        more={[{ label: "Inspect the workflow proof", href: "/proof" }]}
        side={
          <Note label="Decision frame" head={NATIVE_SHIFT.title} level={2}>
            <p>{NATIVE_SHIFT.body}</p>
          </Note>
        }
      >
        <p className={css.fine} style={{ marginTop: 0 }}>
          For teams that want source strings, repository-owned PO catalogs, and one runtime model
          across the ten supported frameworks, Palamedes is the more durable default. That is a
          recommendation, not a claim that every alternative loses: measured results stay separate
          from dated research.
        </p>
      </Opening>
      <Chapters>
        <Pass />
        <Chapter
          id="comparison-ledger"
          number={1}
          name="Comparison ledger"
          title="What we measured, what we researched, and where we made no claim."
          lede={`${RIVALS.length} libraries, ${RIVALS.length} decisions. Start with the recommendation that fits your current architecture, then use this ledger to verify the evidence boundary. An empty measurement is an explicit boundary, not a footnote.`}
        >
          <TableScroll label="Comparison ledger">
            <table className={css.table} style={{ minWidth: "44rem" }}>
              <caption>
                Comparison ledger, separating direct workflow measurements from dated research.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Comparison</th>
                  <th scope="col">Measured</th>
                  <th scope="col">Researched</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {RIVALS.map((rival) => {
                  const measurement = measuredWorkflow(rival);
                  return (
                    <tr key={rival.slug}>
                      <th scope="row" style={{ width: "36%" }}>
                        <span className={css.rowName}>Palamedes vs {rival.name}</span>
                        <span className={css.rowNote}>{rival.card}</span>
                      </th>
                      <td>
                        {measurement ? (
                          <>
                            <strong>{measurement.palamedes}</strong>
                            <span className={css.rowNote}>Scope: {measurement.criterion}</span>
                          </>
                        ) : (
                          <strong>Not measured — no claim implied.</strong>
                        )}
                      </td>
                      <td>
                        Project and package research checked {rival.researched}.
                        <span className={css.rowNote}>Observations, not a performance claim.</span>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <Sign href={`/compare/${rival.slug}`} linkAs={SiteLink}>
                          Read decision
                        </Sign>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
          <Note head="Weighing something not listed here?">
            <p>
              These cover the libraries most teams actually shortlist. If yours is missing, open an
              issue with the comparison you need — every page here is backed by a dated research
              note in the repository, and we would rather write one than guess.
            </p>
            <Signs className={css.signs}>
              <Sign href={`${REPO}/issues`} direction="out">
                Ask on GitHub
              </Sign>
            </Signs>
          </Note>
        </Chapter>
        <Pass />
        <Chapter
          number={2}
          name="Not for you"
          title="When the honest answer is 'use something else'."
          lede="Every tool has edges, and pretending otherwise wastes your afternoon. In these four situations another library is simply the better call — you should not have to read four sections and a benchmark to find that out."
        >
          <Cards className={css.cards2}>
            {NOT_FOR_YOU.map((entry) => (
              <Card key={entry.case} title={entry.case}>
                {entry.answer}
              </Card>
            ))}
          </Cards>
        </Chapter>
        <Pass />
        <Chapter
          number={3}
          name="ICU semantics"
          title="The durable claim is about the pipeline we control."
          lede="ICU support varies across libraries, TMS products, file formats and project settings, and any table claiming otherwise ages badly. Palamedes makes a bounded, executable claim instead: nested ICU selectors stay intact from source through transformation, PO catalogs, compilation and runtime rendering."
        >
          <div>
            <Cards className={css.cards2}>
              <Card title="What we prove">
                One checked fixture exercises nested select and plural branches across extraction,
                transformation, catalog update, compilation, and six executions of the transformed
                runtime function. You can re-run it yourself.
              </Card>
              <Card title="What we only snapshot">
                Statements about other tools on these pages are dated observations from their public
                documentation and repositories — not permanent claims about their internals or where
                they are heading.
              </Card>
            </Cards>
            <Signs className={css.signs}>
              <Sign href={docsHref("icu-semantics-proof")} linkAs={SiteLink}>
                Re-run the proof and inspect the sources
              </Sign>
            </Signs>
          </div>
          <Note
            label="The best argument against us"
            head="Mozilla's Project Fluent thinks ICU is the wrong shape."
            level={3}
          >
            <p>
              Fluent&apos;s case is worth stating properly, because it is the strongest one anybody
              makes. In ICU, the structure of a message is fixed by the source language: if English
              needs no gender agreement, the message has no gender selector, and a translator into a
              language that does need one cannot add it without a developer editing the source.
              Fluent inverts that — a translation may introduce selectors and grammatical machinery
              the original never had. It ships in Firefox, so this is proven at scale, not
              theoretical.
            </p>
            <p>
              We chose ICU anyway, for reasons we will defend: TMS and CAT tools process it
              directly, and it keeps PO catalogs interoperable across a mixed localization
              toolchain. Fluent&apos;s expressiveness is real; its format instead requires
              Fluent-aware tooling. The client architecture also differs: <code>@fluent/react</code>{" "}
              resolves through a React provider and does not supply a server-components path. If
              morphologically rich target languages require translation-authored selectors, read
              Fluent&apos;s technical case rather than ours.
            </p>
          </Note>
        </Chapter>
        <Pass />
        <Chapter
          number={4}
          name="The honest bit"
          statement={
            <>
              Every tool on these pages is good software, built by people who thought hard about the
              problem — and every one of them was designed against a JavaScript toolchain that has
              since been rebuilt underneath them. We started on the other side of that line. If our
              tradeoffs do not match your team, all {contentStats.adrCount} of them are written
              down, so you can find that out today rather than in month four.
            </>
          }
        />
      </Chapters>
      <Close
        title="Start with the comparison that matches the risk you need to remove."
        primary={{ label: "Compare Palamedes with Lingui", href: "/compare/lingui" }}
        secondary={{ label: "Run the guided evaluation setup", href: "/get-started" }}
        onward={RIVALS.filter((rival) => rival.slug !== "lingui").map((rival) => ({
          label: `Palamedes vs ${rival.name}`,
          href: `/compare/${rival.slug}`,
        }))}
        onwardHead="The other comparisons"
      />
    </ChapterPage>
  );
}
