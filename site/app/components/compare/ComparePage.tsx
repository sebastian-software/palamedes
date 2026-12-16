import { useRef, type CSSProperties, type ReactNode } from "ardo/react";
import { Sign, Signs, surface } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { StructuredData } from "~/components/StructuredData";
import { Bridge, curve, prose, Questions, Run, Stop, Tablet } from "~/components/story/kit";
import * as kit from "~/components/story/kit.css";
import { useStory } from "~/components/story/motion";
import { StoryImage } from "~/components/storyline/StoryImage";
import { rivalBench, type RivalBench } from "~/data/rival-bench";
import { RIVALS, type Rival, type RivalRow } from "~/data/rivals";
import { faqStructuredData } from "~/lib/meta";

import * as css from "./compare-page.css";

/*
 * A comparison page continues the stop "Weighed" of the home page: what the other tool does
 * well, where the two part, what was measured, and plainly when to stay.
 *
 * Two yarns, the other tool's undyed and ours clay red, run together while the page speaks of
 * what both agree on, part at the code, and carry every later pair of facts in their own
 * column, down to the two ends the reader can choose.
 */

/** A headline in two parts: "The same idea," and "on an engine …". */
function halves(headline: string): [string, string?] {
  const at = headline.search(/[,.] /u);
  return at < 0 ? [headline] : [headline.slice(0, at + 1), headline.slice(at + 2)];
}

/** The timed row is the clay panel where a run was measured; it is not repeated in the table. */
const untimed = (rival: Rival, bench?: RivalBench) =>
  bench ? rival.rows.filter((row) => !row.palamedes.includes("¹")) : rival.rows;

function Title({ rival }: { rival: Rival }) {
  const [first, second] = halves(rival.headline);
  const lengths = [first.length, second?.length ?? 0].filter(Boolean);
  // The shorter half on one line, the longer one on at most two.
  const fit = Math.min(1 / Math.min(...lengths), 2 / Math.max(...lengths));
  return (
    <h1 id="page-title" className={css.title} style={{ "--fit": fit } as CSSProperties}>
      <span>{first}</span>
      {second ? <> </> : null}
      {second ? <span>{second}</span> : null}
    </h1>
  );
}

function Label({ rival }: { rival: Rival }) {
  return (
    <div className={css.label} data-covers="">
      <p className={css.labelName}>{rival.name}</p>
      <dl className={css.facts}>
        {rival.facts.map((fact) => (
          <div key={fact.label}>
            <dt className={css.factKind}>{fact.label}</dt>
            <dd className={css.factValue}>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <p className={css.dated}>
        {rival.subject}, researched {rival.researched}. Projects move; re-check before you decide.
      </p>
    </div>
  );
}

function Actions({ rival }: { rival: Rival }) {
  return (
    <p className={kit.actions}>
      <a className={kit.button} href={rival.evaluation.href}>
        {rival.evaluation.label}
      </a>
      <a className={kit.quietButton} href="#decide">
        See the decision summary
      </a>
    </p>
  );
}

function Earned({ rival, number }: { rival: Rival; number: number }) {
  return (
    <>
      <div className={kit.stationText}>
        <Stop number={number} name="Earned" />
        <h2 id="earned-title" className={kit.headline}>
          {rival.respectTitle}
        </h2>
        <ul className={css.points}>
          {rival.respect.map((item) => (
            <li key={item}>{prose(item)}</li>
          ))}
        </ul>
      </div>
      <div className={kit.stationShow}>
        <aside className={css.cost} data-covers="" data-arrive="">
          <h3 className={css.costTitle}>{rival.flipsideTitle}</h3>
          <ul>
            {rival.flipside.map((item) => (
              <li key={item}>{prose(item)}</li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}

function CodePair({ rival, tied }: { rival: Rival; tied?: boolean }) {
  const { code } = rival;
  return (
    <>
      <div className={`${css.theirs} ${tied ? `${css.tie} ${css.tieLinen}` : ""}`}>
        <p className={`${css.tied} ${css.tiedLinen}`} data-covers="">
          {code.rivalLabel}
        </p>
        <Tablet file={{ name: code.rivalLabel, code: code.rivalCode }} bare />
      </div>
      <div className={`${css.ours} ${tied ? css.tie : ""}`}>
        <p className={css.tied} data-covers="">
          {code.palamedesLabel}
        </p>
        <Tablet file={{ name: code.palamedesLabel, code: code.palamedesCode }} bare />
      </div>
      {code.note ? <p className={css.codeNote}>{prose(code.note)}</p> : null}
    </>
  );
}

function DailyWork({ rival }: { rival: Rival }) {
  return (
    <>
      <div
        className={`${css.work} ${rival.differences.length % 2 === 0 ? css.workFour : css.workThree}`}
      >
        {rival.differences.map((difference) => (
          <div key={difference.title}>
            <span className={kit.strokeHead} aria-hidden="true" />
            <h3 className={css.workTitle}>{difference.title}</h3>
            <p>{prose(difference.body)}</p>
          </div>
        ))}
      </div>
      <div className={kit.stationWide}>
        <Signs>
          <Sign href={rival.outcomeProof.href} linkAs={SiteLink}>
            {rival.outcomeProof.label}
          </Sign>
        </Signs>
      </div>
    </>
  );
}

function Bars({ bench }: { bench: RivalBench }) {
  return (
    <ul className={css.bars}>
      {bench.bars.map((bar) => (
        <li key={bar.name} className={css.bar}>
          <span>
            {bar.ours ? <strong>{bar.name}</strong> : bar.name}
            {bar.version ? <small> {bar.version}</small> : null}
          </span>
          <span>
            <span
              className={bar.ours ? `${css.barLine} ${css.barOurs}` : css.barLine}
              style={{ width: bar.width }}
            />
          </span>
          <span>{bar.time}</span>
        </li>
      ))}
    </ul>
  );
}

function Measured({ rival, bench }: { rival: Rival; bench: RivalBench }) {
  return (
    <section
      className={`${surface.clay} ${css.fired}`}
      data-thread-ground=""
      data-thread-view=""
      aria-labelledby="measured-title"
      id="measured"
    >
      <div className={`${kit.measure} ${css.pair}`} data-thread-view="">
        <Run className={`${css.runLeft} ${css.firedRun}`} yarn="light" />
        <Run className={`${css.runRight} ${css.firedRun}`} yarn="light" />
        <div className={css.theirs}>
          <p className={kit.eyebrow}>Timed on the same project</p>
          <Bars bench={bench} />
          <p className={kit.small} style={{ marginTop: "0.9rem" }}>
            Median of {bench.runs} cold runs on {bench.corpus}. One run on one machine: a{" "}
            {bench.machine}, Node {bench.node}, {bench.date}.
            {bench.narrower ? ` ${rival.name}: ${bench.narrower}.` : null}
          </p>
        </div>
        <div className={css.ours}>
          <h2 id="measured-title">
            <span className={css.big}>{bench.range}</span>{" "}
            <span className={css.bigUnit}>faster</span>
          </h2>
          <p style={{ marginTop: "1.1rem", maxWidth: "27rem" }}>
            {bench.narrower
              ? "That is the rounded range that held on every machine we measured, although the other run only extracts."
              : "Extract plus catalog update, the same job for both. The range is rounded and held on every machine we measured."}
          </p>
          <Signs>
            <Sign href="/proof" linkAs={SiteLink}>
              Results and methodology
            </Sign>
          </Signs>
        </div>
      </div>
    </section>
  );
}

function YarnLedger({ rival, rows }: { rival: Rival; rows: RivalRow[] }) {
  return (
    <table className={css.ledger}>
      <caption className={kit.hiddenText}>
        {rival.name} and Palamedes, criterion by criterion
      </caption>
      <thead>
        <tr>
          <th scope="col">Criterion</th>
          <th scope="col">{rival.name}</th>
          <th scope="col">Palamedes</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.criterion} className={css.ledgerRow}>
            <th scope="row" className={css.criterion}>
              {row.criterion}
            </th>
            <td className={css.valueTheirs}>
              <span className={`${css.whose} ${css.whoseTheirs}`} aria-hidden="true">
                {rival.name}
              </span>
              {prose(row.rival)}
            </td>
            <td className={css.valueOurs}>
              <span className={css.whose} aria-hidden="true">
                Palamedes
              </span>
              {prose(row.palamedes)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Picks({ items }: { items: string[] }) {
  return (
    <ul className={css.picks}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Close({ rival }: { rival: Rival }) {
  return (
    <section
      className={`${surface.forest} ${kit.green}`}
      data-thread-ground=""
      data-thread-shore=""
      aria-labelledby="close-title"
    >
      <div className={kit.measure}>
        <div className={css.close}>
          <div>
            <h2 id="close-title" className={kit.headline}>
              {rival.evaluation.title}
            </h2>
            <p className={kit.body}>{rival.evaluation.body}</p>
            <p className={kit.actions}>
              <a className={kit.button} href={rival.evaluation.href}>
                {rival.evaluation.label}
              </a>
              <a className={kit.quietButton} href={rival.outcomeProof.href}>
                {rival.outcomeProof.label}
              </a>
            </p>
          </div>
          <nav className={css.others} aria-label="Other comparisons">
            <p className={kit.eyebrow}>Weighed the same way</p>
            <Signs>
              {RIVALS.filter((other) => other.slug !== rival.slug).map((other) => (
                <Sign key={other.slug} href={`/compare/${other.slug}`} linkAs={SiteLink}>
                  {other.name}
                </Sign>
              ))}
              <Sign href="/compare" linkAs={SiteLink}>
                Compare another model
              </Sign>
            </Signs>
          </nav>
        </div>
      </div>
    </section>
  );
}

function Asked({ rival, children }: { rival: Rival; children?: ReactNode }) {
  return (
    <section
      className={kit.station}
      data-thread-view=""
      id="faq"
      aria-labelledby="questions-title"
      style={{ paddingBottom: "8.4rem" }}
    >
      {children}
      <div className={kit.stationWide}>
        <h2 id="questions-title" className={kit.headline}>
          Questions teams ask before leaving {rival.name}.
        </h2>
        <Questions id="faq" items={rival.faq} />
      </div>
    </section>
  );
}

function Migration({ rival }: { rival: Rival }) {
  if (!rival.migration) return null;
  return (
    <div style={{ marginTop: "1.4rem" }}>
      <p className={kit.strokeHead}>Coming from {rival.name}?</p>
      <p className={kit.small} style={{ marginTop: "0.35rem" }}>
        {prose(rival.migration.body)}
      </p>
      <Signs>
        <Sign href={rival.migration.href} linkAs={SiteLink}>
          {rival.migration.label}
        </Sign>
      </Signs>
    </div>
  );
}

const LEFT = 6;
const RIGHT = 54;
/** Two strands side by side: the yarns before they part. */
const PLY = 0.55;
/** Where they leave the label in the opening. */
const OUT = 62;

function Yarns({ rival, bench }: { rival: Rival; bench?: RivalBench }) {
  const rows = untimed(rival, bench);
  const plied = (
    <>
      <Run className={css.plyLeft} yarn="linen" />
      <Run className={css.plyRight} />
    </>
  );
  const both = (
    <>
      <Run className={css.runLeft} yarn="linen" />
      <Run className={css.runRight} />
    </>
  );
  return (
    <>
      <section className={css.opening} aria-labelledby="page-title" data-thread-view="">
        <div className={css.openingText}>
          <p className={kit.eyebrow}>{rival.eyebrow}</p>
          <Title rival={rival} />
          <p className={kit.lede}>{rival.lede}</p>
          <Actions rival={rival} />
        </div>
        <figure className={css.photo} data-covers-image="">
          <StoryImage
            src="/storyline/waage-2000.jpg"
            srcSet="/storyline/waage-1100.jpg 1100w, /storyline/waage-2000.jpg 2000w"
            sizes="(min-width: 960px) 50vw, 100vw"
            width="2000"
            height="1125"
            decoding="async"
            alt="At the ferry landing the trader in the rust-brown tunic holds a bronze balance on the market table: a skein of undyed linen yarn in one pan, a skein of terracotta-red wool in the other."
          />
        </figure>
        <Run className={css.outLinen} yarn="linen" start />
        <Run className={css.outClay} />
        <Label rival={rival} />
      </section>
      <div className={kit.measure}>
        <Bridge
          curves={[
            {
              d: `M${OUT},0 C${OUT},42 ${LEFT - PLY / 2},10 ${LEFT - PLY / 2},62 L${LEFT - PLY / 2},100`,
              yarn: "linen",
            },
            {
              d: `M${OUT + PLY},0 C${OUT + PLY},50 ${LEFT + PLY / 2},16 ${LEFT + PLY / 2},68 L${LEFT + PLY / 2},100`,
            },
          ]}
          runs={plied}
          className={css.leaving}
        >
          For {rival.audience}
        </Bridge>
        <section className={kit.station} data-thread-view="" aria-labelledby="earned-title">
          {plied}
          <Earned rival={rival} number={1} />
        </section>
        <div className={css.spacer} data-thread-view="">
          {plied}
        </div>
        <section className={kit.station} data-thread-view="" aria-labelledby="parted-title">
          {plied}
          <div className={css.partHeadWide}>
            <Stop number={2} name="Parted" />
            <h2 id="parted-title" className={kit.headline}>
              {rival.code.caption}
            </h2>
            <p className={css.thesis}>{rival.thesis}</p>
          </div>
        </section>
        <Bridge
          curves={[
            { d: `M${LEFT - PLY / 2},0 L${LEFT},100`, yarn: "linen" },
            { d: curve(LEFT + PLY / 2, RIGHT) },
          ]}
          className={css.parting}
          runs={plied}
        />
        <section className={css.pair} data-thread-view="" aria-label="The same string in both">
          {both}
          <CodePair rival={rival} tied />
        </section>
        <div className={css.spacer} data-thread-view="">
          {both}
        </div>
        <section className={css.ledgerWrap} data-thread-view="" aria-label="Side by side">
          {both}
          <YarnLedger rival={rival} rows={rows} />
        </section>
        <div className={css.spacer} data-thread-view="">
          {both}
        </div>
      </div>
      {bench ? <Measured rival={rival} bench={bench} /> : null}
      <div className={kit.measure}>
        <section
          className={`${css.pair} ${bench ? css.airy : ""}`}
          data-thread-view=""
          aria-labelledby="work-title"
        >
          {both}
          <div className={css.theirs}>
            <Stop number={3} name="Daily work" />
            <h2 id="work-title" className={kit.headline}>
              What changes after the choice is made.
            </h2>
            <Signs>
              <Sign href={rival.outcomeProof.href} linkAs={SiteLink}>
                {rival.outcomeProof.label}
              </Sign>
            </Signs>
            <figure className={css.still} data-covers-image="" data-arrive="side">
              <StoryImage
                src="/storyline/zwei-spindeln-1100.jpg"
                width="1100"
                height="733"
                loading="lazy"
                decoding="async"
                alt="Two people on a stone bench by the water spin with drop spindles side by side, one undyed linen, one terracotta-red wool."
              />
            </figure>
          </div>
          <ul className={`${css.ours} ${css.workList}`}>
            {rival.differences.map((difference) => (
              <li key={difference.title}>
                <h3 className={css.workTitle}>{difference.title}</h3>
                <p>{prose(difference.body)}</p>
              </li>
            ))}
          </ul>
        </section>
        <div className={css.spacer} data-thread-view="">
          {both}
        </div>
        <section
          className={css.pair}
          data-thread-view=""
          id="decide"
          aria-labelledby="decide-title"
        >
          {both}
          <div className={css.partHead}>
            <Stop number={4} name="Weighed" />
            <h2 id="decide-title" className={kit.headline}>
              Choose the model that leaves you with less recurring work.
            </h2>
          </div>
        </section>
        <section className={css.pair} data-thread-view="" aria-label="Stay or move">
          <Run className={css.endLeft} yarn="linen" />
          <Run className={css.endRight} />
          <div className={`${css.theirs} ${css.tie} ${css.tieLinen}`}>
            <Run className={css.endRightNarrow} />
            <p className={`${css.tied} ${css.tiedLinen}`}>Stay</p>
            <h3 className={css.pickHead}>Pick {rival.name} when…</h3>
            <Picks items={rival.pickRival} />
            <p className={css.honest}>{rival.honest}</p>
          </div>
          <div className={`${css.ours} ${css.tie}`}>
            <p className={css.tied}>Move</p>
            <h3 className={css.pickHead}>Pick Palamedes when…</h3>
            <Picks items={rival.pickPalamedes} />
            <Migration rival={rival} />
          </div>
        </section>
        <div className={css.spacer} />
        <Asked rival={rival} />
      </div>
    </>
  );
}

export function ComparePage({ rival }: { rival: Rival }) {
  const root = useRef<HTMLDivElement>(null);
  useStory(root);
  const bench = rivalBench(rival.slug);
  return (
    <div ref={root} className={kit.page}>
      <StructuredData data={faqStructuredData(rival.faq)} />
      <Yarns rival={rival} bench={bench} />
      <Close rival={rival} />
    </div>
  );
}
