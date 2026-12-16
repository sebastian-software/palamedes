import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "ardo/react";
import { Sign, Signs, surface } from "kerameikos/ui";

import { frameworkMarkAsset } from "~/components/FrameworkIdentity";
import { SiteLink } from "~/components/frame/links";
import { frameworkPackage } from "~/data/framework-package";
import { StructuredData } from "~/components/StructuredData";
import {
  Bridge,
  Commands,
  curve,
  prose,
  Questions,
  Run,
  Sheet,
  Stop,
  Tablet,
} from "~/components/story/kit";
import * as kit from "~/components/story/kit.css";
import { useStory } from "~/components/story/motion";
import { StoryImage } from "~/components/storyline/StoryImage";
import { STRATEGY_CARDS } from "~/data/features";
import {
  codeFiles,
  frameworkLandingHref,
  SHOW_CATALOG,
  type FrameworkLanding,
  type FrameworkLandingFile,
  type FrameworkStop,
  type FrameworkStory,
} from "~/data/framework-landing";
import { docsHref } from "~/data/links";
import { cellFor, FRAMEWORKS } from "~/data/matrix";
import { frameworkStructuredData } from "~/lib/meta";

import * as css from "./framework-page.css";

/*
 * A framework page continues the weave of the home page. There, one warp thread per framework
 * hangs from a rod; here only this framework's thread runs on. It passes a tag with what was
 * checked, the places where the integration does its work, and the first translation, and it
 * ends where it crosses the four ways to carry the language: four knots, four live demos.
 */

const WARPS = [
  ...FRAMEWORKS.map(({ name, slug }) => ({ name, slug })),
  { name: "Vite", slug: "vite" },
]
  .map((entry) => ({ ...entry, href: frameworkLandingHref(entry.slug) }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

/** The rod spans 45 % to 97 % of the page measure. */
const ROD = { left: 45, width: 52 };

/** A package name may break after its scope, not in the middle of a word. */
function breakable(value: string): ReactNode {
  const [scope, name] = value.startsWith("@") ? value.split("/") : [];
  if (!name) return value;
  return (
    <>
      {scope}/<wbr />
      <span style={{ whiteSpace: "nowrap" }}>{name}</span>
    </>
  );
}

/** Inline values for the style sheet's variables. */
const assign = (values: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name.slice(4, -1), value]),
  ) as CSSProperties;

function Opening({ page, story }: { page: FrameworkLanding; story: FrameworkStory }) {
  const here = WARPS.findIndex((warp) => warp.href === page.path);
  const npm = frameworkPackage(page.path);
  // The carved words open the headline, or stand before it where the headline starts otherwise.
  const rest = page.headline.startsWith(story.carved)
    ? page.headline.slice(story.carved.length).trim()
    : page.headline;
  return (
    <section
      className={css.opening}
      aria-labelledby="page-title"
      style={assign({
        [css.at]: `${threadAt(page)}%`,
        [css.atNumber]: String(threadAt(page)),
        [css.hereNumber]: String((here + 0.5) / WARPS.length),
      })}
    >
      <div className={css.openingText}>
        <p className={kit.eyebrow}>{page.eyebrow}</p>
        <h1 id="page-title" className={kit.title}>
          <span
            className={kit.titleCarved}
            style={{ "--letters": Math.max(10, story.carved.length) } as CSSProperties}
          >
            {story.carved}
          </span>{" "}
          <span className={kit.titleVoice}>{rest}</span>
        </h1>
        <p className={kit.lede}>{page.lede}</p>
        <p className={kit.actions}>
          <a className={kit.button} href={page.primary.href}>
            {page.primary.label}
          </a>
          <a className={kit.quietButton} href={page.secondary.href}>
            {page.secondary.label}
          </a>
        </p>
        <p className={kit.small} style={{ marginTop: "1.2rem" }}>
          Palamedes 2.0 is out. <a href={docsHref("release-notes-v2")}>Read the release notes</a>.
        </p>
      </div>
      <nav className={css.warps} aria-label="Guides for other frameworks">
        <ul className={css.warpList}>
          {WARPS.map((warp, index) => {
            const asset = frameworkMarkAsset(warp.slug);
            return (
              <li
                key={warp.slug}
                className={index === here ? `${css.warp} ${css.warpHere}` : css.warp}
              >
                <a
                  className={css.warpLink}
                  href={warp.href}
                  title={warp.name}
                  aria-current={index === here ? "page" : undefined}
                >
                  <span className={css.plate}>
                    {asset ? (
                      <img src={`/framework-logos/${asset}`} alt="" width="24" height="24" />
                    ) : null}
                  </span>
                  <span className={css.warpName}>{warp.name}</span>
                </a>
                {index === here ? <Run className={css.dropIn} start /> : null}
              </li>
            );
          })}
        </ul>
      </nav>
      <Run className={css.dropOut} />
      <div className={css.label} data-covers="">
        <span className={css.eyelet} aria-hidden="true" />
        <dl className={css.labelGrid}>
          {page.facts.map((fact) => (
            <div key={fact.label}>
              <dt className={css.labelKind}>{fact.label}</dt>
              <dd className={css.labelValue}>{breakable(fact.value)}</dd>
              <dd className={css.labelNote}>{fact.note}</dd>
            </div>
          ))}
        </dl>
        {npm ? (
          <p className={css.labelFoot}>
            <a href={npm.href} aria-label={`${npm.name} on npm`}>
              {page.facts.some((fact) => fact.value === npm.name) ? "npm" : npm.name}
            </a>
            <span>
              {npm.version ?? (npm.pending ? "first release pending" : "npm version unavailable")}
            </span>
            {npm.downloads && !npm.pending ? <span>{npm.downloads} downloads a month</span> : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Where the rod hangs this page's thread, in percent of the page measure. */
function threadAt(page: FrameworkLanding): number {
  const here = WARPS.findIndex((warp) => warp.href === page.path);
  return ROD.left + ((here + 0.5) / WARPS.length) * ROD.width;
}

function Turn({ page }: { page: FrameworkLanding }) {
  return (
    <section className={kit.station} data-thread-view="" aria-labelledby="turn-title">
      <Run className={kit.stationRun} />
      <div className={css.turn}>
        <h2 id="turn-title" className={css.turnHead}>
          {page.problem.title}
        </h2>
        <div className={kit.columns2}>
          <p>{page.problem.lede}</p>
          <div>
            <p className={kit.voice}>{page.approach.title}</p>
            <p className={kit.small} style={{ marginTop: "0.7rem" }}>
              {prose(page.approach.lede)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Holds({ children }: { children: ReactNode }) {
  return (
    <div className={css.holds}>
      <p className={kit.strokeHead}>What has to hold</p>
      <p className={css.holdsText}>{children}</p>
    </div>
  );
}

function Visitor({ story }: { story: FrameworkStory }) {
  return (
    <article className={kit.screen} data-covers="" aria-label="The message as a visitor sees it">
      <p className={kit.screenBar}>
        <span className={kit.screenLanguage}>{story.visitor.lang}</span>
        {story.visitor.about}
      </p>
      <p className={kit.screenLine} lang={story.visitor.lang}>
        {story.visitor.line}
      </p>
    </article>
  );
}

function StopShow({
  stop,
  story,
  files,
}: {
  stop: Partial<FrameworkStop>;
  story: FrameworkStory;
  files: FrameworkLandingFile[];
}) {
  if (stop.show === SHOW_CATALOG) return <Sheet file={story.catalog} />;
  const file = files.find((candidate) => candidate.name === stop.show);
  if (file) return <Tablet file={file} />;
  return (
    <div className={css.visitorShow}>
      <figure className={css.photo} data-covers-image="" data-arrive="side">
        <StoryImage
          src="/storyline/faden-1100.jpg"
          width="1100"
          height="733"
          loading="lazy"
          decoding="async"
          alt="At a warp-weighted loom on the terrace, the scribe runs his fingers down the one terracotta-red thread among the undyed warps, a closed wax tablet under his other arm."
        />
      </figure>
      <div className={css.visitorCard}>
        <Visitor story={story} />
      </div>
    </div>
  );
}

/** The thread walks from place to place, and each place shows its file. */
function Walk({
  page,
  story,
  files,
}: {
  page: FrameworkLanding;
  story: FrameworkStory;
  files: FrameworkLandingFile[];
}) {
  return (
    <>
      {story.stops.map((stop, index) => {
        const point = page.approach.points[stop.point];
        const right = index % 2 === 1;
        const last = index === story.stops.length - 1;
        // The last place shows the visitor; another place without a file is text beside the thread.
        const shows = last || Boolean(stop.show);
        if (!point) return null;
        return (
          <div key={stop.place}>
            <section
              className={right ? `${kit.station} ${kit.stationRight}` : kit.station}
              data-thread-view=""
              aria-labelledby={`stop-${index + 1}`}
            >
              <Run className={kit.stationRun} />
              <div className={shows ? kit.stationText : css.textOnly}>
                <Stop number={index + 1} name={stop.place} />
                <h2 id={`stop-${index + 1}`} className={kit.headline}>
                  {point.title}
                </h2>
                <p className={kit.body}>{prose(point.body)}</p>
                {page.problem.points[stop.holds] ? (
                  <Holds>{prose(page.problem.points[stop.holds] ?? "")}</Holds>
                ) : null}
              </div>
              {shows ? (
                <div className={kit.stationShow}>
                  <StopShow stop={last ? {} : stop} story={story} files={files} />
                </div>
              ) : null}
            </section>
            {index < story.stops.length - 1 ? (
              <Bridge curves={[{ d: right ? curve(54, 6) : curve(6, 54) }]} />
            ) : null}
          </div>
        );
      })}
    </>
  );
}

function Numbered({ n, children }: { n: number; children: ReactNode }) {
  return (
    <>
      <span className={css.number} aria-hidden="true">
        {n}
      </span>
      {children}
    </>
  );
}

const EXTRACT = ["pnpm exec pmds extract"];

function Setup({
  page,
  story,
  files,
  number,
}: {
  page: FrameworkLanding;
  story: FrameworkStory;
  files: FrameworkLandingFile[];
  number: number;
}) {
  const shown = new Set(story.stops.map((stop) => stop.show));
  // Files that no stop has shown yet belong on the bench.
  const left = files.filter((file) => !shown.has(file.name));
  let n = 0;
  const next = () => {
    n += 1;
    return n;
  };
  return (
    <section className={kit.station} data-thread-view="" id="setup" aria-labelledby="setup-title">
      <Run className={kit.stationRun} />
      <div className={kit.stationText}>
        <Stop number={number} name="First translation" />
        <h2 id="setup-title" className={kit.headline}>
          {page.code.caption}
        </h2>
      </div>
      <div className={css.setupSide}>
        <p className={kit.small}>{prose(page.code.note)}</p>
        <Signs>
          <Sign href={story.guide.href} linkAs={SiteLink}>
            {story.guide.label}
          </Sign>
        </Signs>
      </div>
      <div className={`${kit.stationWide} ${css.bench}`}>
        <Commands lines={story.install} caption={<Numbered n={next()}>Install</Numbered>} />
        <Sheet
          className={css.benchEven}
          file={story.config}
          caption={
            <Numbered n={next()}>
              <code>{story.config.name}</code> — {story.config.about}
            </Numbered>
          }
        />
        {left.map((file) => (
          <Tablet key={file.name} file={file}>
            <Numbered n={next()}>
              <code>{file.name}</code>
              {file.about ? ` — ${file.about}` : null}
            </Numbered>
          </Tablet>
        ))}
        <Commands
          lines={EXTRACT}
          caption={<Numbered n={next()}>Collect every message into the catalogs</Numbered>}
        />
        {shown.has(SHOW_CATALOG) ? null : (
          <Sheet
            className={css.benchEven}
            file={story.catalog}
            caption={
              <Numbered n={next()}>
                <code>{story.catalog.name}</code> — {story.catalog.about}
              </Numbered>
            }
          />
        )}
      </div>
    </section>
  );
}

function Checked({ page, number }: { page: FrameworkLanding; number: number }) {
  return (
    <section
      className={`${kit.station} ${kit.stationRight}`}
      data-thread-view=""
      aria-labelledby="checked-title"
    >
      <Run className={kit.stationRun} />
      <div className={kit.stationText}>
        <Stop number={number} name="Checked" />
        <h2 id="checked-title" className={kit.headline}>
          {page.proof.title}
        </h2>
        <p className={kit.body}>{prose(page.proof.lede)}</p>
        <dl className={css.checks}>
          {page.proof.facts.map((fact) => (
            <div key={fact.label} className={css.check}>
              <dt className={css.checkName}>{fact.label}</dt>
              <dd className={css.checkValue}>{fact.value}</dd>
              <dd className={css.checkNote}>{prose(fact.note)}</dd>
            </div>
          ))}
        </dl>
        <Signs>
          <Sign href={docsHref("framework-example-notes")} linkAs={SiteLink}>
            Framework verification notes
          </Sign>
        </Signs>
      </div>
      <div className={kit.stationShow}>
        <figure className={css.sealed} data-covers-image="" data-arrive="side">
          <StoryImage
            src="/storyline/pruefung-1100.jpg"
            width="1100"
            height="688"
            loading="lazy"
            decoding="async"
            alt="A weaver holds a woven olive-green band with a red thread up against the light; the scribe beside her looks along it."
          />
        </figure>
        <aside className={css.limit} data-covers="" data-arrive="" aria-labelledby="limit-title">
          <p className={css.labelKind}>Where it stops today</p>
          <h3 id="limit-title" className={css.limitTitle}>
            {page.boundary.title}
          </h3>
          <p>{prose(page.boundary.body)}</p>
          {page.boundary.link ? (
            <Signs>
              <Sign href={page.boundary.link.href} linkAs={SiteLink}>
                {page.boundary.link.label}
              </Sign>
            </Signs>
          ) : null}
        </aside>
      </div>
    </section>
  );
}

const ADDRESS: Record<string, ReactNode> = {
  cookie: "example.com/booking",
  route: (
    <>
      example.com/<b>de</b>/booking
    </>
  ),
  subdomain: (
    <>
      <b>de</b>.example.com/booking
    </>
  ),
  tld: (
    <>
      example.<b>de</b>/booking
    </>
  ),
};
const LANGUAGE: Record<string, string> = {
  en: "English",
  de: "German",
  es: "Spanish",
  fr: "French",
};

function Demos({ page, number }: { page: FrameworkLanding; number: number }) {
  const slug = page.strategies.matrixSlug;
  return (
    <section
      className={`${surface.forest} ${kit.green}`}
      data-thread-ground=""
      data-thread-shore=""
      aria-labelledby="demos-title"
      id="demos"
    >
      <div className={kit.measure}>
        <Run className={kit.shoreRun} yarn="light" />
        <Bridge curves={[{ d: curve(6, 6) }]} className={css.short} />
        <div className={kit.station} data-thread-view="">
          <Run className={kit.stationRun} yarn="light" />
          <div className={kit.stationText}>
            <Stop number={number} name="Woven in" tone="light" />
            <h2 id="demos-title" className={kit.headline}>
              Choose the URL model that fits your {page.name} product.
            </h2>
          </div>
          <div className={css.setupSide}>
            <p>{page.strategies.lede}</p>
            <Signs>
              <Sign href="/locale-routing" linkAs={SiteLink}>
                Compare locale strategies
              </Sign>
            </Signs>
          </div>
        </div>
        <div className={css.cloth} data-thread-view="">
          <Run className={css.clothRun} yarn="light" />
          <ul>
            {STRATEGY_CARDS.map((strategy, index) => {
              const cell = slug ? cellFor(slug, strategy.slug) : undefined;
              const links = cell?.status === "live" ? (cell.demoLinks ?? []) : [];
              return (
                <li key={strategy.slug} className={css.band}>
                  <div className={css.weft} data-covers="">
                    {index % 2 === 0 ? <span className={css.over} aria-hidden="true" /> : null}
                    <span className={css.knot} aria-hidden="true" />
                    <h3 className={css.weftName}>{strategy.title}</h3>
                    <span className={css.address}>{ADDRESS[strategy.slug]}</span>
                    {links.length > 0 ? (
                      <span className={css.languages}>
                        {links.map((link) => (
                          <a
                            key={link.href}
                            className={css.demoLink}
                            href={link.href}
                            rel="noopener"
                            aria-label={`${page.name}, ${strategy.title}: live demo${
                              LANGUAGE[link.label] ? ` in ${LANGUAGE[link.label]}` : ""
                            }`}
                          >
                            {LANGUAGE[link.label] ?? "Open the demo"} ↗
                          </a>
                        ))}
                      </span>
                    ) : null}
                  </div>
                  <div className={css.weftText}>
                    <p>{prose(strategy.body)}</p>
                    {cell ? (
                      <p>
                        <Sign href={cell.sourceHref} direction="out">
                          Source
                        </Sign>
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <Finish page={page} />
      </div>
    </section>
  );
}

/** The thread ends in the page's one action. Its last run is as long as the headline is high. */
function Finish({ page }: { page: FrameworkLanding }) {
  const box = useRef<HTMLDivElement>(null);
  const tie = useRef<HTMLParagraphElement>(null);
  const [end, setEnd] = useState<number>();
  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current || !tie.current) return;
      const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      setEnd(
        tie.current.getBoundingClientRect().top -
          box.current.getBoundingClientRect().top +
          1.45 * root,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const { headline, primary, secondary } = page.finalCta;
  return (
    <div
      ref={box}
      className={css.finish}
      data-thread-view=""
      style={end ? ({ "--finish": `${end}px` } as CSSProperties) : undefined}
    >
      <Run className={css.finishRun} yarn="light" />
      <div>
        <h2 className={kit.headline}>{headline}</h2>
        <p ref={tie} className={`${kit.actions} ${css.finishTie}`}>
          <a className={kit.button} href={primary.href}>
            {primary.label}
          </a>
          <a className={kit.quietButton} href={secondary.href}>
            {secondary.label}
          </a>
        </p>
      </div>
      <nav className={css.neighbours} aria-label="Related frameworks">
        <p className={css.neighboursHead}>The same model on another thread</p>
        <ul>
          {page.related.map((link) => (
            <li key={link.href}>
              <Sign href={link.href} linkAs={SiteLink}>
                {link.label}
              </Sign>
            </li>
          ))}
          <li>
            <Sign href="/frameworks" linkAs={SiteLink}>
              All frameworks and live demos
            </Sign>
          </li>
        </ul>
      </nav>
    </div>
  );
}

export function FrameworkPage({ page, story }: { page: FrameworkLanding; story: FrameworkStory }) {
  const root = useRef<HTMLDivElement>(null);
  useStory(root);
  const start = threadAt(page);
  const files = codeFiles(page.code, story.mark);
  const after = story.stops.length;
  return (
    <div ref={root} className={kit.page}>
      <StructuredData
        data={frameworkStructuredData({
          title: page.metaTitle,
          description: page.metaDescription,
          path: page.path,
          framework: page.name,
          faq: page.faq,
        })}
      />
      <Opening page={page} story={story} />
      <div className={kit.measure}>
        <Bridge curves={[{ d: curve(start, 6) }]} tall>
          {story.follow}
        </Bridge>
        <Turn page={page} />
        <Bridge curves={[{ d: curve(6, 6) }]} className={css.short} />
        <Walk page={page} story={story} files={files} />
        <Bridge curves={[{ d: curve(6, 6) }]} className={css.short} />
        <Setup page={page} story={story} files={files} number={after + 1} />
        <Bridge curves={[{ d: curve(6, 54) }]} />
        <Checked page={page} number={after + 2} />
        <Bridge curves={[{ d: curve(54, 6) }]} />
        <section
          className={kit.station}
          data-thread-view=""
          id="faq"
          aria-labelledby="questions-title"
        >
          <Run className={kit.stationRun} />
          <div className={kit.stationWide}>
            <h2 id="questions-title" className={kit.headline}>
              {page.name} i18n questions, answered
            </h2>
            <Questions id="faq" items={page.faq} />
          </div>
        </section>
        <div className={css.beforeGreen} data-thread-view="">
          <Run className={css.beforeGreenRun} />
        </div>
      </div>
      <Demos page={page} number={after + 3} />
    </div>
  );
}
