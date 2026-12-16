import type { CSSProperties, ReactNode } from "ardo/react";
import { Sign, Signs, surface } from "kerameikos/ui";

import { frameworkMarkAsset } from "~/components/FrameworkIdentity";
import { SiteLink } from "~/components/frame/links";
import { frameworkPackage } from "~/data/framework-package";
import { StructuredData } from "~/components/StructuredData";
import { Bridge, Commands, prose, Questions, Sheet, Stop, Tablet } from "~/components/story/kit";
import * as kit from "~/components/story/kit.css";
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
 * A framework page takes up the weave of the home page. There, one warp thread per framework
 * hangs from a rod; here this framework's thread holds the tag with what was checked. The page
 * then reads as a still magazine page: the places where the integration does its work, the
 * first translation, the checks, and the four ways to carry the language with their demos.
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
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={css.label}>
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
    <section className={kit.station} aria-labelledby="turn-title">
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
    <article className={kit.screen} aria-label="The message as a visitor sees it">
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
      <figure className={css.photo}>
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

/** The places where the integration does its work, and each place shows its file. */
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
        // The last place shows the visitor; another place without a file is text alone.
        const shows = last || Boolean(stop.show);
        if (!point) return null;
        return (
          <div key={stop.place}>
            <section
              className={right ? `${kit.station} ${kit.stationRight}` : kit.station}
              aria-labelledby={`stop-${index + 1}`}
            >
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
            {index < story.stops.length - 1 ? <Bridge /> : null}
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
    <section className={kit.station} id="setup" aria-labelledby="setup-title">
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
    <section className={`${kit.station} ${kit.stationRight}`} aria-labelledby="checked-title">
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
        <figure className={css.sealed}>
          <StoryImage
            src="/storyline/pruefung-1100.jpg"
            width="1100"
            height="688"
            loading="lazy"
            decoding="async"
            alt="A weaver holds a woven olive-green band with a red thread up against the light; the scribe beside her looks along it."
          />
        </figure>
        <aside className={css.limit} aria-labelledby="limit-title">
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
    <section className={`${surface.forest} ${kit.green}`} aria-labelledby="demos-title" id="demos">
      <div className={kit.measure}>
        <Bridge className={css.short} />
        <div className={kit.station}>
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
        <div className={css.cloth}>
          <ul>
            {STRATEGY_CARDS.map((strategy, index) => {
              const cell = slug ? cellFor(slug, strategy.slug) : undefined;
              const links = cell?.status === "live" ? (cell.demoLinks ?? []) : [];
              return (
                <li key={strategy.slug} className={css.band}>
                  <div className={css.weft}>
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

/** The page's one action, and the other frameworks. */
function Finish({ page }: { page: FrameworkLanding }) {
  const { headline, primary, secondary } = page.finalCta;
  return (
    <div className={css.finish}>
      <div>
        <h2 className={kit.headline}>{headline}</h2>
        <p className={kit.actions}>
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
  const files = codeFiles(page.code, story.mark);
  const after = story.stops.length;
  return (
    <div className={kit.page}>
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
        <Bridge tall>{story.follow}</Bridge>
        <Turn page={page} />
        <Bridge className={css.short} />
        <Walk page={page} story={story} files={files} />
        <Bridge className={css.short} />
        <Setup page={page} story={story} files={files} number={after + 1} />
        <Bridge />
        <Checked page={page} number={after + 2} />
        <Bridge />
        <section className={kit.station} id="faq" aria-labelledby="questions-title">
          <div className={kit.stationWide}>
            <h2 id="questions-title" className={kit.headline}>
              {page.name} i18n questions, answered
            </h2>
            <Questions id="faq" items={page.faq} />
          </div>
        </section>
        <div className={css.beforeGreen} />
      </div>
      <Demos page={page} number={after + 3} />
    </div>
  );
}
