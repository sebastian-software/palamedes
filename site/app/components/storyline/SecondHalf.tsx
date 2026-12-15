import { Term } from "kerameikos/ui";
import { FilmStill } from "./Film";
import { StoryImage } from "./StoryImage";
import { compareHref, isTimed } from "~/data/home";
import { popoverTarget } from "./popover";

/** The draft's card copy; the link and the timing mark come from the comparison and benchmark data. */
const COMPARED: { slug: string; name: string; text: string }[] = [
  {
    slug: "lingui",
    name: "Lingui",
    text: "The closest relative: macros in components, source strings as identity, native PO catalogs. Also React Native and a published Vue adapter.",
  },
  {
    slug: "i18next",
    name: "i18next",
    text: "A modular core and plugins for a wide range of runtimes, backends and detectors. Angular and jQuery too.",
  },
  {
    slug: "next-intl",
    name: "next-intl",
    text: "Deep App Router and Server Components integration. Treats localized routing as part of the product.",
  },
  {
    slug: "react-intl",
    name: "React Intl",
    text: "The reference implementation of ICU MessageFormat in JavaScript, with Intl polyfills.",
  },
  {
    slug: "fbtee",
    name: "fbtee",
    text: "A grammar-first message model: plurals, gendered pronouns, enums, lists. Documents a path for Expo.",
  },
  {
    slug: "paraglide",
    name: "Paraglide",
    text: "No runtime at all: messages become plain functions and unused ones are tree-shaken. Wins on bundle size by construction.",
  },
  {
    slug: "tolgee",
    name: "Tolgee JS SDK",
    text: "A framework-independent core with React, Vue, Angular and Svelte bindings. Explicit keys, data configured at runtime.",
  },
  {
    slug: "intlayer",
    name: "Intlayer",
    text: "No extraction step at all, and a wide matrix of adapters.",
  },
];

export function SecondHalf() {
  return (
    <>
      <div className="journey journey--after">
        {/* VIII — Carried further */}
        <section
          className="station station--carried"
          id="elsewhere"
          aria-labelledby="elsewhere-title"
        >
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  VIII
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 8: "}</span>
                  Carried further
                </span>
              </span>
            </p>
            <h2 id="elsewhere-title">Does it only live in the browser?</h2>
            <p className="ask__lead">
              No. The same sentence, from the same catalogs, can be spoken wherever your code runs.
              Only the last stop changes.
            </p>
          </div>
          <div className="carried__entry">
            <p className="tag tag--loose">
              <span className="tag__where">In all of them, the same catalog entry</span>
              <code>
                msgid "<b>Your trip starts tomorrow.</b>"
              </code>
            </p>
          </div>
          <div className="carriers">
            <figure className="carriers__photo">
              <StoryImage
                decoding="async"
                src="/storyline/traeger-2000.jpg"
                srcSet="/storyline/traeger-1100.jpg 1100w, /storyline/traeger-2000.jpg 2000w"
                sizes="(min-width: 960px) 88vw, 100vw"
                width="2000"
                height="1333"
                loading="lazy"
                alt="Seen from above on pale limestone: a wax tablet, a sheet of papyrus, a potsherd and a strip of lead, each carrying the same five Greek capital letters; a bronze stylus and a reed pen lie below."
              />{" "}
              <span className="pin pin--1" aria-hidden="true">
                1
              </span>
              <span className="pin pin--2" aria-hidden="true">
                2
              </span>
              <span className="pin pin--3" aria-hidden="true">
                3
              </span>
              <span className="pin pin--4" aria-hidden="true">
                4
              </span>
            </figure>
            <svg
              className="carriers__lines"
              viewBox="0 0 100 36"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <g fill="none">
                <path d="M19,9 C21.5,9 23,12.9 26.2,12.9" vectorEffect="non-scaling-stroke" />
                <path d="M42,30.5 C42,24 50,25 50,17.9" vectorEffect="non-scaling-stroke" />
                <path d="M64,32.5 C64,25 60.1,24 60.1,16.8" vectorEffect="non-scaling-stroke" />
                <path d="M81,8 C78.5,8 78,13.2 74.6,13.2" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>{" "}
            <span className="dot dot--1" aria-hidden="true" />
            <span className="dot dot--2" aria-hidden="true" />
            <span className="dot dot--3" aria-hidden="true" />
            <span className="dot dot--4" aria-hidden="true" />
            <ol className="carriers__tags">
              <li className="carrier carrier--1">
                <span className="dt-logos" aria-hidden="true">
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/hono.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/express-icon.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/nodejs.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </span>
                <h3 className="carrier__name">A backend server</h3>
                <p>
                  Hono, Express or your own Node server get a request-local i18n from the same
                  catalogs. For emails, for HTML an API renders, for small services next to the
                  frontend.
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/backend-servers">
                    Palamedes in backend servers
                  </a>
                  <a
                    className="sign sign--out"
                    href="https://github.com/sebastian-software/palamedes/tree/main/examples/node-backend"
                    rel="noopener"
                  >
                    The Node backend example, as source
                  </a>
                </p>
              </li>
              <li className="carrier carrier--2">
                <span className="dt-logos" aria-hidden="true">
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/mdx.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/vite-icon.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </span>
                <h3 className="carrier__name">MDX documentation</h3>
                <p>
                  <code>.mdx</code>
                  {
                    " is a first-class source format. The extractor and the Vite compiler read the same syntax tree, so the message that is extracted is the message that is rendered. For React and Solid."
                  }
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/mdx">
                    MDX messages
                  </a>
                  <a
                    className="sign sign--out"
                    href="https://vite-mdx.examples.palamedes.dev"
                    rel="noopener"
                  >
                    The Vite MDX demo
                  </a>
                  <a className="sign" href="/frameworks/vite">
                    Vite, which has its own guide
                  </a>
                </p>
              </li>
              <li className="carrier carrier--3">
                <span className="dt-logos" aria-hidden="true">
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/nodejs.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </span>
                <h3 className="carrier__name">A command-line tool</h3>
                <p>
                  Node command-line tools use that same backend runtime. The guide for servers
                  covers them.
                </p>
              </li>
              <li className="carrier carrier--4">
                <span className="dt-logos" aria-hidden="true">
                  <span className="logo logo--s">
                    <img
                      src="/framework-logos/rust.svg"
                      alt=""
                      width="24"
                      height="24"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </span>
                <span className="preview preview--ink carrier__mark">Preview</span>
                <h3 className="carrier__name">A Rust application</h3>
                <p>
                  {
                    "Catalogs are prepared during the Cargo build and loaded from files when the program runs. "
                  }
                  <Term bubble="note-rust">What it covers today</Term>
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/rust-applications">
                    Rust applications
                  </a>
                </p>
              </li>
            </ol>
          </div>
        </section>
        <div className="bridge" data-to="r">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M6,0 C6,36 54,8 54,54 L54,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <p className="bridge__say">
            It runs in more places than you need today. A foundation has to hold on the day you do
            need them.
          </p>
        </div>
        {/* IX — Kept */}
        <section className="station rail-r station--kept" id="later" aria-labelledby="later-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  IX
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 9: "}</span>
                  Kept
                </span>
              </span>
            </p>
            <h2 id="later-title">And in two years?</h2>
            <p className="later__lead">
              i18n should be a foundation, not a migration you repeat. That is the goal Palamedes is
              built toward. It is a goal, not a guarantee. So look at two shelves: what stays yours
              whatever happens, and what you can check today.
            </p>
          </div>
          <div className="kept__side">
            <figure className="photo photo--shelf">
              <StoryImage
                decoding="async"
                src="/storyline/ablage-760.jpg"
                width="760"
                height="724"
                loading="lazy"
                alt="A niche in a stone wall with three wooden shelves; tied writing tablets with small tags stand on them in rows, a basket of rolls below."
              />
            </figure>
          </div>
          <div className="kept__cols">
            <div className="kept__col">
              <section className="shelf" aria-labelledby="shelf-yours">
                <h3 className="shelf__label" id="shelf-yours">
                  What stays yours
                </h3>
                <ul className="shelf__row">
                  <li>
                    <p className="shelf__key" aria-hidden="true">
                      PO
                    </p>
                    <p className="shelf__name">Your catalogs</p>
                    <p>
                      {"Plain "}
                      <code>.po</code>
                      {
                        " files in your Git repository. Any gettext tool reads them, and every change is reviewable in a pull request."
                      }
                    </p>
                    <p className="signs">
                      <a className="sign" href="/docs/catalog-formats">
                        Catalog formats
                      </a>
                    </p>
                  </li>
                  <li>
                    <p className="shelf__key" aria-hidden="true">
                      Open
                    </p>
                    <p className="shelf__name">The source</p>
                    <p>Built in the open by Sebastian Software GmbH, under MIT or Apache-2.0.</p>
                    <p className="signs">
                      <a
                        className="sign sign--out"
                        href="https://github.com/sebastian-software/palamedes"
                        rel="noopener"
                      >
                        The repository
                      </a>
                    </p>
                  </li>
                </ul>
              </section>
              <div className="origin__text">
                <p>
                  Palamedes is the third generation of i18n tooling from Sebastian Werner, after
                  qooxdoo’s gettext-style tooling and an enterprise migration of thousands of
                  hardcoded strings to Lingui. Each round taught the same lesson: a shortcut that
                  feels good on the first screen becomes a migration two years later.
                </p>
              </div>
            </div>
            <div className="kept__col">
              <section className="shelf" aria-labelledby="shelf-check">
                <h3 className="shelf__label" id="shelf-check">
                  What you can check today
                </h3>
                <ul className="shelf__row shelf__row--3">
                  <li>
                    <p className="shelf__fact shelf__fact--rev">
                      <span className="shelf__name">Version</span>{" "}
                      <span className="shelf__key num">2.0</span>
                    </p>
                    <p>
                      The public surface your app touches is SemVer-stable and has been since 1.0.
                      All packages are released together. What is still moving is labelled Preview,
                      on this page too.
                    </p>
                    <p className="signs">
                      <a className="sign" href="/docs/stability">
                        Stability and versioning
                      </a>
                      <a className="sign" href="/docs/release-notes-v2">
                        The 2.0 release notes
                      </a>
                    </p>
                  </li>
                  <li>
                    <p className="shelf__fact">
                      <span className="shelf__key num">31</span>{" "}
                      <span className="shelf__name">written decisions</span>
                    </p>
                    <p>
                      Every architecture decision is written down, with the alternatives that were
                      rejected.
                    </p>
                    <p className="signs">
                      <a className="sign" href="/decisions">
                        Read the decisions
                      </a>
                    </p>
                  </li>
                  <li>
                    <p className="shelf__fact">
                      <span className="shelf__key num">40</span>{" "}
                      <span className="shelf__name">live demos</span>
                    </p>
                    <p>
                      Ten frameworks, each as a running app with four address strategies. All of
                      them are online.
                    </p>
                    <p className="signs">
                      <a className="sign sign--back" href="#demos">
                        The demo matrix
                      </a>
                    </p>
                  </li>
                </ul>
              </section>
              <figure className="quote">
                <blockquote>
                  <p>“If the model feels boring in the right way, Palamedes is doing its job.”</p>
                </blockquote>
                <figcaption>
                  <a
                    className="quote__link"
                    href="https://sebastian-consulting.com/werner"
                    rel="noopener"
                  >
                    <StoryImage
                      className="quote__face"
                      src="/storyline/sebastian-werner-448.jpg"
                      alt=""
                      width="448"
                      height="448"
                      loading="lazy"
                      decoding="async"
                    />{" "}
                    <span className="quote__who">
                      <b>Sebastian Werner</b>
                      <span>Maintainer of Palamedes</span>
                    </span>
                  </a>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
        <div className="bridge" data-to="l">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M54,0 C54,36 6,8 6,54 L6,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <p className="bridge__say">
            Before a tool becomes a foundation, it runs on your laptop and in your CI. Fair to ask
            what it does there.
          </p>
        </div>
        {/* X — Guarded */}
        <section className="station station--guarded" id="machine" aria-labelledby="machine-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  X
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 10: "}</span>
                  Guarded
                </span>
              </span>
            </p>
            <h2 id="machine-title">What does it do on my machine?</h2>
            <p className="ask__lead">
              Three house rules, and the commands to check the first one yourself.
            </p>
          </div>
          <div className="guard">
            <ol className="plaque" aria-label="Three house rules">
              <li>
                <h3 className="plaque__rule">Off until you say so</h3>
                <p>
                  The CLI can send optional usage reports. That is off until you opt in. The npm
                  launcher, the framework and build plugins, the APIs and the runtimes inside your
                  app do not report.
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/telemetry">
                    Optional CLI usage reporting
                  </a>
                </p>
              </li>
              <li>
                <h3 className="plaque__rule">Local from start to end</h3>
                <p>
                  Extracting, checking and compiling happen on your machine and in your CI. There is
                  no account and no hosted service in the workflow.
                </p>
              </li>
              <li>
                <h3 className="plaque__rule">Yours to review</h3>
                <p>
                  {"Compiled catalogs run as modules in your app. So treat "}
                  <code>.po</code>
                  {" and "}
                  <code>.fcl</code>
                  {" files like code: review what changes in them, and let "}
                  <code>pmds audit</code>
                  {" run on translation changes."}
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/security">
                    Security and deployment hardening
                  </a>
                </p>
              </li>
            </ol>
            <figure className="wax wax--cmd guard__cmds">
              <figcaption>Check the first rule yourself</figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>$</i>
                  {" pmds telemetry status   "}
                  <i># answers locally, without a request</i>
                  {"\n"}
                  <i>$</i>
                  {" pmds telemetry preview  "}
                  <i># shows what would be sent, and sends nothing</i>
                  {"\n"}
                  <i>$</i>
                  {" pmds telemetry enable   "}
                  <i># is where opting in starts</i>
                </code>
              </pre>
            </figure>
            <figure className="photo photo--evening">
              <StoryImage
                decoding="async"
                src="/storyline/feierabend-800.jpg"
                width="800"
                height="600"
                loading="lazy"
                alt="A wooden table on a stone terrace in evening light, nobody there: closed writing tablets, a clay cup and a roll lie on it, the bench is pushed back, the wetland behind the wall."
              />
            </figure>
          </div>
        </section>
        <div className="bridge" data-to="r">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M6,0 C6,36 54,8 54,54 L54,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <p className="bridge__say">So much for a fresh start. Most teams do not have one.</p>
        </div>
        {/* XI — Weighed */}
        <section
          className="station rail-r station--weighed"
          id="others"
          aria-labelledby="others-title"
        >
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <figure className="weighed__band">
            <StoryImage
              decoding="async"
              src="/storyline/anderswo-2000.jpg"
              srcSet="/storyline/anderswo-1100.jpg 1100w, /storyline/anderswo-2000.jpg 2000w"
              sizes="(min-width: 960px) 60vw, 100vw"
              width="2000"
              height="857"
              loading="lazy"
              alt="At a ferry landing a trader in a rust-brown tunic leans over a rough market table with scales and writes in a wax tablet; a boat is moored behind him and the wetland stretches out."
            />
          </figure>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  XI
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 11: "}</span>
                  Weighed
                </span>
              </span>
            </p>
            <h2 id="others-title">We already use something else.</h2>
            <p className="ask__lead">
              Then start with what your current tool does well. Each card says it plainly and leads
              to the full comparison, which also says when you should stay where you are.
            </p>
          </div>
          <div className="samples">
            <ul className="cards">
              {COMPARED.map((card) => {
                const timed = isTimed(card.slug);
                return (
                  <li key={card.slug} className={timed ? "card card--timed" : "card"}>
                    <h3 className="card__name">
                      <a href={compareHref(card.slug)}>{card.name}</a>
                    </h3>
                    <p>{card.text}</p>
                    {timed ? (
                      <p className="card__timed">
                        <a href="#collected">timed at stop II</a>
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="others__measured">
            {
              "Extraction speed was measured for four of these: Lingui, React Intl, fbtee and i18next, with its CLI. The numbers are at "
            }
            <a href="#collected">stop II</a>. The other four were not measured.
          </p>
          <div className="moving">
            <h3 className="also__head">Moving over</h3>
            <p>
              Coming from Lingui, a migration guide and the agent skill carry your existing PO
              translations with you. Catalogs that already use the source text as identity are often
              reusable after one extraction pass. Setups with explicit IDs need cleanup. From any
              other stack, plan your own assessment.
            </p>
            <p className="signs">
              <a className="sign" href="/docs/migrate-from-lingui">
                Migrating from Lingui
              </a>
              <a className="sign" href="/compare">
                All comparisons
              </a>
            </p>
          </div>
        </section>
        <div className="bridge" data-to="l">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M54,0 C54,36 6,8 6,54 L6,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <p className="bridge__say">If you do move, the next question is who does the setup.</p>
        </div>
        {/* XII — Handed on */}
        <section className="station station--handed" id="agent" aria-labelledby="agent-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  XII
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 12: "}</span>
                  Handed on
                </span>
              </span>
            </p>
            <h2 id="agent-title">Can my coding agent set this up?</h2>
            <p className="ask__lead">
              Yes. The repository ships a portable skill for coding agents. It knows three jobs:
              setting up Next.js 16 with the App Router, setting up Vite with React, and migrating
              from Lingui into either.
            </p>
            <p>
              {
                "The skill reads what your project already uses, keeps existing catalogs, and checks the rendered result. For the loop afterwards, the lint runs on just the changed files and answers in JSON. And "
              }
              <code>llms.txt</code>
              {" and "}
              <code>llms-full.txt</code>
              {" in the repository give an assistant the context in one file."}
            </p>
            <p className="signs">
              <a className="sign" href="/docs/agent-skill">
                Set up or migrate with the agent skill
              </a>
            </p>
          </div>
          <div className="handed">
            <figure className="photo photo--apprentice">
              <StoryImage
                decoding="async"
                src="/storyline/lehrling-1100.jpg"
                width="1100"
                height="733"
                loading="lazy"
                alt="A young man writes in a wax tablet at a wooden table on the terrace; the older scribe stands behind his shoulder and looks on. Cranes fly over the wetland."
              />
            </figure>
            <figure className="wax wax--cmd handed__cmds">
              <figcaption>Install the skill, then what an agent runs after each change</figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>$</i>
                  {" npx skills add sebastian-software/palamedes --skill palamedes\n"}
                  <i>$</i>
                  {" pmds lint <files> --json --fail-on warning"}
                </code>
              </pre>
            </figure>
          </div>
          <FilmStill />
        </section>
        <div className="bridge bridge--straight" data-to="l">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M6,0 L6,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <p className="bridge__say">What is left are the short ones.</p>
        </div>
        {/* The short questions */}
        <section className="station station--faq" id="questions" aria-labelledby="questions-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="faqwrap">
            <h2 id="questions-title">Questions teams ask first</h2>
            <ul className="askqs">
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-1")}
                  data-analytics-id="question-faq-1"
                >
                  Is it ready for production use?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-2")}
                  data-analytics-id="question-faq-2"
                >
                  What can I translate with it?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-3")}
                  data-analytics-id="question-faq-3"
                >
                  Does it replace a translation management system, or translate with AI?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-4")}
                  data-analytics-id="question-faq-4"
                >
                  Where do the catalogs live?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-5")}
                  data-analytics-id="question-faq-5"
                >
                  How do translators work with it?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-6")}
                  data-analytics-id="question-faq-6"
                >
                  Can we migrate from the library we use now?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-7")}
                  data-analytics-id="question-faq-7"
                >
                  Does the CLI phone home?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-8")}
                  data-analytics-id="question-faq-8"
                >
                  Which Node.js version does it need?
                </button>
              </li>
            </ul>
            <h3 className="askqs__no" id="questions-no">
              And where the answer is no.
            </h3>
            <ul className="askqs askqs--no" aria-labelledby="questions-no">
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-9")}
                  data-analytics-id="question-faq-9"
                >
                  Does it support Angular?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-10")}
                  data-analytics-id="question-faq-10"
                >
                  Does it support React Native?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-11")}
                  data-analytics-id="question-faq-11"
                >
                  Does it work without i18n JavaScript in the browser?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="askq term"
                  {...popoverTarget("faq-12")}
                  data-analytics-id="question-faq-12"
                >
                  Does it take over routing?
                </button>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
