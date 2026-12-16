import { Sign, Signs } from "kerameikos/ui";

import { CopyCommand } from "~/components/CopyCommand";
import { TableScroll } from "~/components/story/chapters";
import * as chapters from "~/components/story/chapters.css";
import * as kit from "~/components/story/kit.css";
import { displayBenchmarkTime } from "~/data/bench";
import { frameworkBench } from "~/data/framework-bench";
import { repoHref } from "~/data/links";

import { BenchmarkVersion } from "./BenchmarkVersion";
import * as css from "./proof.css";

type Profile = (typeof frameworkBench.profiles)[number];
type Framework = Profile["frameworks"][number];

function FrameworkTable({ profile, framework }: { profile: Profile; framework: Framework }) {
  const files = framework.rows.find((row) => row.files !== undefined)!.files!;
  return (
    <div>
      <TableScroll label={`${framework.label} ${profile.id} benchmark results`}>
        <table className={chapters.table}>
          <caption>
            {framework.label} · {profile.id} · {files.toLocaleString("en-US")} files ·{" "}
            {profile.messages.toLocaleString("en-US")} messages
          </caption>
          <thead>
            <tr>
              <th scope="col">Workflow</th>
              <th scope="col" className="is-number">
                Median
              </th>
            </tr>
          </thead>
          <tbody>
            {framework.rows.map((row) => (
              <tr key={row.tool} className={row.tool === "Palamedes" ? chapters.ours : undefined}>
                <th scope="row">
                  <span className={chapters.rowName}>
                    {row.tool} <BenchmarkVersion version={row.version} />
                  </span>
                  <span className={chapters.rowNote}>{row.scope}</span>
                </th>
                {row.medianMs === undefined ? (
                  <td className="is-number">
                    <span className={chapters.rowNote}>
                      Not timed
                      <br />
                      Catalog checks failed
                    </span>
                  </td>
                ) : (
                  <td data-median-ms={row.medianMs} className={`is-number ${css.median}`}>
                    <span className={chapters.figureSmall}>
                      {displayBenchmarkTime(row.medianMs)}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      {framework.rows
        .filter((row) => row.status === "not-equivalent")
        .map((row) => (
          <p key={row.tool} className={chapters.fine}>
            {row.tool} JSON receipt: {row.written.toLocaleString("en-US")} written entries for{" "}
            {row.expected.toLocaleString("en-US")} current messages;{" "}
            {row.preserved.toLocaleString("en-US")}/{row.expectedPreserved.toLocaleString("en-US")}{" "}
            unchanged German translations retained.
          </p>
        ))}
    </div>
  );
}

export function FrameworkBenchmarks() {
  const realistic = frameworkBench.profiles.find((profile) => profile.id === "realistic")!;
  const meta = frameworkBench.meta;
  return (
    <div id="framework-benchmarks" style={{ scrollMarginTop: "6rem" }}>
      <p className={kit.eyebrow}>Framework workflows</p>
      <h3 className={chapters.subhead} style={{ marginTop: "0.4rem" }}>
        Vue, Svelte, and Solid.
      </h3>
      <p className={chapters.text}>
        Real .vue, .svelte, and .tsx components, with the same logical messages and existing
        English/German catalogs. Each timed sample checks the active message set, unchanged
        translations, and source immutability. This is a separate run from the React report above.
      </p>
      <p className={chapters.fine}>
        Wuchale also transforms components and compiles catalogs, so its command covers more work.
        Times include CLI startup, discovery, parsing, catalog merging, and writes. Local tool state
        is reset for each run; the OS page cache is not flushed. Plain strings and interpolation
        only; no plurals, rich text, runtime rendering, or watch-mode measurements. Solid uses the
        1.9 adapters supported by these tools.
      </p>
      <p className={css.environment} style={{ marginTop: "0.9rem" }}>
        {meta.machine} · Node {meta.node} · {meta.generated}
        <br />
        {meta.warmup} warmups · median of {meta.runs} runs · rounded display values
      </p>

      <div className={css.frameworks} style={{ marginTop: "1.6rem" }}>
        {realistic.frameworks.map((framework) => (
          <section
            key={framework.id}
            aria-labelledby={`benchmark-${framework.id}`}
            className={css.frameworkTile}
            data-covers=""
          >
            <h4 id={`benchmark-${framework.id}`} className={css.frameworkName}>
              {framework.label}
            </h4>
            <FrameworkTable profile={realistic} framework={framework} />
            {frameworkBench.profiles
              .filter((profile) => profile.id !== "realistic")
              .map((profile) => (
                <details key={profile.id} className={css.more}>
                  <summary>
                    {profile.id === "small" ? "Small" : "Medium"} corpus ·{" "}
                    {profile.messages.toLocaleString("en-US")} messages
                  </summary>
                  <FrameworkTable
                    profile={profile}
                    framework={profile.frameworks.find((item) => item.id === framework.id)!}
                  />
                </details>
              ))}
          </section>
        ))}
      </div>

      <details className={css.receipt}>
        <summary>Why Intlayer has a receipt instead of a timing</summary>
        <p className={chapters.text} style={{ marginTop: 0 }}>
          The timed lane uses Intlayer {meta.intlayerVersion} with .content.json dictionaries. It
          retains removed entries and loses unchanged interpolated translations in this fixture. A
          separate untimed smoke check also covers .content.ts: TypeScript preserves those
          translations, while both formats retain removed entries. These findings cover the pinned
          version and configurations.
        </p>
        <TableScroll label="Intlayer dictionary format conformance">
          <table className={chapters.table}>
            <caption className={kit.hiddenText}>
              Untimed smoke check: unchanged German translations retained and removed entries still
              present
            </caption>
            <thead>
              <tr>
                <th scope="col">Framework / format</th>
                <th scope="col" className="is-number">
                  Retained
                </th>
                <th scope="col" className="is-number">
                  Stale entries
                </th>
              </tr>
            </thead>
            <tbody>
              {frameworkBench.diagnostics.map((row) => (
                <tr key={`${row.framework}-${row.format}`}>
                  <th scope="row">
                    {row.framework}
                    <span className={chapters.rowNote}>{row.format}</span>
                  </th>
                  <td className="is-number">
                    {row.preserved}/{row.expectedPreserved}
                  </td>
                  <td className="is-number">{row.extra}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        <Signs>
          <Sign href={repoHref(meta.diagnosticPath)} direction="out">
            Read the format countercheck
          </Sign>
        </Signs>
      </details>
      <div className={css.rerun} style={{ marginTop: "1.8rem" }}>
        <CopyCommand
          command="pnpm benchmark:framework-workflow"
          label="Re-run all three frameworks"
        />
        <Signs>
          <Sign href={repoHref(meta.reportPath)} direction="out">
            Full report, versions, and raw samples
          </Sign>
        </Signs>
      </div>
    </div>
  );
}
