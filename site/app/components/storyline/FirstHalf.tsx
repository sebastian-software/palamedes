import type { CSSProperties } from "ardo/react";
import { Term } from "kerameikos/ui";
import { StoryImage } from "./StoryImage";
import { numberWord, RACE, RUNTIME } from "~/data/home";

export function FirstHalf() {
  return (
    <>
      <div className="journey">
        <div className="bridge" data-to="l">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M60,0 C60,36 6,8 6,54 L6,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>{" "}
          <Term bubble="note-cranes" className="term--cranes" aria-label="Why cranes?">
            {null}
          </Term>{" "}
          <span
            className="cranes cranes--left"
            style={{ left: "70%", top: "10%" }}
            aria-hidden="true"
          >
            <img
              src="/storyline/crane-1-blue.png"
              alt=""
              width="220"
              height="176"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/storyline/crane-2-blue.png"
              alt=""
              width="220"
              height="157"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/storyline/crane-3-blue.png"
              alt=""
              width="220"
              height="120"
              loading="lazy"
              decoding="async"
              className="flip"
            />
          </span>
          <p className="bridge__say">
            This page follows that one sentence, from your editor to a visitor who reads it in
            German. Six stops.
          </p>
        </div>
        {/* I — Written */}
        <section className="station" id="written" aria-labelledby="written-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  I
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 1: "}</span>
                  Written
                </span>
              </span>
            </p>
            <h2 id="written-title">It starts as a sentence, not a key.</h2>
            <p>
              {"Wrap the text people will see in "}
              <code>{"<Trans>"}</code>
              {" and counts in "}
              <code>{"<Plural>"}</code>. The component reads like the interface you are building, so
              whoever reviews the pull request can check the wording right there.
            </p>
            <p>
              <code>{"<Trans>"}</code>
              {" is a "}
              <Term bubble="term-macro">macro</Term>. It looks like a component, but your build
              rewrites it. Into what, you will see at stop four.
            </p>
            <div className="tagline">
              <p className="tag">
                <span className="tag__where">In your component</span>
                <code>
                  {"<Trans>"}
                  <b>Your trip starts tomorrow.</b>
                  {"</Trans>"}
                </code>
              </p>
            </div>
          </div>
          <div className="station__show station__show--written">
            <figure className="wax">
              <figcaption>
                <code>src/TripCard.tsx</code>
                {" — what you write"}
              </figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>import</i>
                  {" { Plural, Trans } "}
                  <i>from</i> <u>"@palamedes/react/macro"</u>
                  {"\n\n"}
                  <i>export function</i>
                  {" TripCard({ seats }: { seats: "}
                  <i>number</i>
                  {" }) {\n  "}
                  <i>return</i>
                  {" (\n    <article>\n      <h3><Trans>"}
                  <mark>Your trip starts tomorrow.</mark>
                  {
                    "</Trans></h3>\n      <p>\n        <Plural\n          value={seats}\n          one="
                  }
                  <u>"# seat left"</u>
                  {"\n          other="}
                  <u>"# seats left"</u>
                  {"\n        />\n      </p>\n    </article>\n  )\n}"}
                </code>
              </pre>
            </figure>
            <aside className="note note--margin" aria-label="For comparison">
              <p className="note__head">What a key-based setup asks for here</p>
              <p>
                {"Invent a name like "}
                <code>
                  <s>checkout.cta_v2</s>
                </code>
                . Open a JSON file. Type the text there. Repeat for every language.
              </p>
              <p className="note__foot">With Palamedes this step does not exist.</p>
            </aside>
          </div>
          <div className="also also--written">
            <div>
              <h3 className="also__head">What a message can say</h3>
              <p>
                More than plain words: values inside the sentence, plurals, selects, and rich text
                with markup in the middle of it. The message language is ICU MessageFormat
                throughout.
              </p>
              <p className="signs">
                <a className="sign" href="/icu-messageformat">
                  ICU MessageFormat in Palamedes
                </a>
              </p>
            </div>
            <div>
              <h3 className="also__head">Where JSX cannot reach</h3>
              <p>
                {"An "}
                <code>alt</code>
                {" text, an "}
                <code>aria-label</code>
                {", a loader or a server function: there the "}
                <code>t</code>
                {" macro does the same job as "}
                <code>{"<Trans>"}</code>.
              </p>
            </div>
            <div>
              <h3 className="also__head">Same words, two meanings</h3>
              <p>
                A message is its text plus its context. Give the same wording a different context
                and it stays two messages, translated apart.
              </p>
              <p className="signs">
                <a className="sign" href="/docs/first-working-translation">
                  Your first working translation
                </a>
              </p>
            </div>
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
            So far the sentence lives in one file. Now it has to leave your editor.
          </p>
        </div>
        {/* II — Collected */}
        <section className="station rail-r" id="collected" aria-labelledby="collected-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  II
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 2: "}</span>
                  Collected
                </span>
              </span>
            </p>
            <h2 id="collected-title">One command finds every sentence.</h2>
            <p>
              {"This step is called "}
              <Term bubble="term-extraction">extraction</Term>
              {". "}
              <code>pmds extract</code>
              {
                " reads all your source files in parallel and writes every message into one catalog per language. New sentences appear, deleted ones are marked obsolete, and nobody copies text by hand."
              }
            </p>
          </div>
          <figure className="station__show photo photo--tools">
            <StoryImage
              decoding="async"
              src="/storyline/tools-1100.jpg"
              width="1100"
              height="733"
              loading="lazy"
              alt="Seen from above on pale limestone: a hinged wax tablet, a single tablet, a bronze stylus, two smoothing tools of bone and bronze, and a coil of cord."
            />
          </figure>
          <div className="checks">
            <h3 className="also__head">The CLI in brief</h3>
            <dl>
              <div>
                <dt>
                  <code>pmds extract</code>
                </dt>
                <dd>collects every message into the catalogs.</dd>
              </div>
              <div>
                <dt>
                  <code>pmds lint</code>
                </dt>
                <dd>checks how messages are written, file by file.</dd>
              </div>
              <div>
                <dt>
                  <code>pmds audit</code>
                </dt>
                <dd>finds missing or stale translations and ICU problems.</dd>
              </div>
              <div>
                <dt>
                  <code>pmds report</code>
                </dt>
                <dd>shows how much of each language is translated.</dd>
              </div>
            </dl>
            <p className="signs">
              <a className="sign" href="/docs/cli">
                The CLI reference
              </a>
            </p>
          </div>
          <div className="station__more">
            <figure className="sheet">
              <figcaption>
                <code>src/locales/de.po</code>
                {" — a new entry, waiting"}
              </figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>#: src/TripCard.tsx</i>
                  {'\nmsgid "'}
                  <mark>Your trip starts tomorrow.</mark>
                  {'"\nmsgstr ""'}
                </code>
              </pre>
            </figure>
            <div className="tagline">
              <p className="tag">
                <span className="tag__where">In the catalog</span>
                <code>
                  msgid "<b>Your trip starts tomorrow.</b>"
                </code>
              </p>
            </div>
          </div>
          <div className="fired fired--time">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <div className="fired__grid">
              <div className="measure-claim">
                <p className="measure-kind">How long that takes</p>
                <p className="pull hang">
                  <b className="num">{RACE.palamedes.value}</b> <span>{RACE.palamedes.unit}</span>
                </p>
                <p>
                  to extract 6,000 messages from 1,500 files and update the catalogs. The{" "}
                  {numberWord(RACE.others.count)} other tools that do the same job on the same
                  project took {RACE.others.factor} as long.
                </p>
                <p className="small">
                  Cold run, extract plus catalog update. Median of {RACE.runs} runs on a{" "}
                  {RACE.machine}, Node {RACE.node}. Report of {RACE.date}.
                </p>
              </div>
              <div
                className="race"
                role="group"
                aria-label="Extraction time per tool, bars drawn to scale"
              >
                <p className="race-scale" aria-hidden="true">
                  {RACE.scale.map((mark) => (
                    <span key={mark.label} style={{ left: mark.left }}>
                      {mark.label}
                    </span>
                  ))}
                </p>
                <ol>
                  {RACE.rows.map((row) => (
                    <li key={row.tool} className={row.accent ? "race-us" : undefined}>
                      <span className="race-tool">{row.tool}</span>
                      <span
                        className="race-bar"
                        style={{ "--w": row.width, "--t": row.duration } as CSSProperties}
                      />
                      <span className="race-val">{row.value}</span>
                    </li>
                  ))}
                </ol>
                <p className="race-more">
                  <Term bubble="note-race" className="race-how">
                    How this was measured
                  </Term>
                </p>
                <p className="race-live" id="race-live" hidden>
                  {"The bars run in real time: each one takes as long as its tool did. "}
                  <button type="button" id="race-again" data-analytics-id="race-again">
                    Run it again
                  </button>
                </p>
              </div>
              <p className="measure-so">
                At that speed it can run on every save and in every CI job. Nobody skips it, so the
                catalogs do not drift away from the code.
              </p>
              <div className="fired__why">
                <p>
                  Bundlers, compilers, linters and formatters went native years ago. Extraction is
                  the same kind of work: read source, understand it, write output. So one Rust core
                  does it here, for every framework.
                </p>
                <p className="signs">
                  <a className="sign" href="/proof">
                    Results and methodology
                  </a>
                  <a className="sign" href="/i18n-performance">
                    Where the time goes in i18n tooling
                  </a>
                </p>
              </div>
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
            The catalog now holds an English sentence with an empty line beneath it. Someone has to
            translate it.
          </p>
        </div>
        {/* III — Translated */}
        <section className="station" id="translated" aria-labelledby="translated-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  III
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 3: "}</span>
                  Translated
                </span>
              </span>
            </p>
            <h2 id="translated-title">
              The translator gets the whole sentence, and where it lives.
            </h2>
            <p>
              {"Each language is a plain "}
              <Term bubble="term-po">
                <code>.po</code>
                {" file"}
              </Term>
              {
                " in your repository. That is the gettext format, in use since the 1990s: the original sentence, its translation, and the file it came from."
              }
            </p>
            <p>
              Translators fill it in by hand, in a gettext editor, or through the import and export
              of the translation tool your team already uses. Either way the change comes back as a
              diff you can read.
            </p>
            <p className="aside">
              The file is yours. There is no vendor format in between and nothing to export before
              you can leave. Who translates is up to you: Palamedes is not a hosted translation
              system and does not machine-translate your text.
            </p>
            <div className="tagline">
              <p className="tag">
                <span className="tag__where">Translated</span>
                <code>
                  msgstr "<b>Deine Reise beginnt morgen.</b>"
                </code>
              </p>
            </div>
          </div>
          <div className="station__show station__show--translated">
            <figure className="photo photo--austausch">
              <StoryImage
                decoding="async"
                src="/storyline/austausch-1100.jpg"
                width="1100"
                height="733"
                loading="lazy"
                alt="The scribe and a young man sit at a wooden table and lean over the same wax tablet; the older man writes, the younger one follows the line."
              />
            </figure>
            <figure className="sheet sheet--diff">
              <figcaption>
                <code>src/locales/de.po</code>
                {" — what the reviewer sees"}
              </figcaption>
              <pre tabIndex={0}>
                <code>
                  <span className="ctx">
                    {"  "}
                    <i>#: src/TripCard.tsx</i>
                  </span>
                  <span className="ctx">{'  msgid "Your trip starts tomorrow."'}</span>
                  <span className="del">
                    <span className="sr">{"removed: "}</span>− msgstr ""
                  </span>
                  <span className="add">
                    <span className="sr">{"added: "}</span>+ msgstr "
                    <mark>Deine Reise beginnt morgen.</mark>"
                  </span>
                </code>
              </pre>
            </figure>
          </div>
          <div className="also also--translated">
            <div>
              <h3 className="also__head">Two ways to store it</h3>
              <p>
                PO is the default: familiar, editable by hand, opened by every gettext tool. FCL is
                the second format, generated and friendlier to merges. Either way the entries are
                sorted, so diffs stay small.
              </p>
              <p className="signs">
                <a className="sign" href="/docs/catalog-formats">
                  Catalog formats
                </a>
              </p>
            </div>
            <div>
              <h3 className="also__head">When two branches meet</h3>
              <p>
                {"Two people touched the same catalog? A Git merge driver, "}
                <code>pmds catalog merge-driver</code>, resolves the conflict by meaning, not by
                line.
              </p>
            </div>
            <div>
              <h3 className="also__head">Before any translation exists</h3>
              <p>
                A pseudo-locale gives you a generated test language for checking layouts. Fallback
                locales decide which language fills a gap.
              </p>
              <p className="signs">
                <a className="sign" href="/docs/pseudo-localization">
                  Pseudo-localization and fallbacks
                </a>
              </p>
            </div>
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
          </span>{" "}
          <span className="cranes" style={{ left: "24%", top: "44%" }} aria-hidden="true">
            <img
              src="/storyline/crane-1-blue.png"
              alt=""
              width="220"
              height="176"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/storyline/crane-2-blue.png"
              alt=""
              width="220"
              height="157"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/storyline/crane-3-blue.png"
              alt=""
              width="220"
              height="120"
              loading="lazy"
              decoding="async"
              className="flip"
            />
          </span>
          <p className="bridge__say">
            A translated file is not yet something a browser should load. It still has to be read,
            understood and checked. Once, before anyone visits.
          </p>
        </div>
        {/* IV — Compiled */}
        <section
          className="station rail-r station--compiled"
          id="compiled"
          aria-labelledby="compiled-title"
        >
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  IV
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 4: "}</span>
                  Compiled
                </span>
              </span>
            </p>
            <h2 id="compiled-title">Your build turns it into a short ID and a tiny function.</h2>
            <p>
              {"A message with a plural is a small language of its own, "}
              <Term bubble="term-icu">ICU MessageFormat</Term>
              {". Something has to understand it before "}
              <span lang="de">“3 Plätze frei”</span>
              {" can appear on a screen."}
            </p>
            <p>
              {
                "Palamedes does that work while you build and ships the finished result. That is what "
              }
              <Term bubble="term-compiled">compiled</Term>
              {" means here: each "}
              <code>{"<Trans>"}</code>
              {
                " becomes a short ID, each translation becomes ready-to-run JavaScript. The browser gets no message parser."
              }
            </p>
            <p>
              The same pass checks the message syntax. A formatter it does not support stops the
              build with an error instead of quietly printing something else.
            </p>
            <p className="signs">
              <a className="sign" href="/architecture">
                The architecture, from source to runtime
              </a>
            </p>
            <div className="tagline">
              <p className="tag">
                <span className="tag__where">After the build</span>
                <code>
                  rPAYxZI1G3I → "<b>Deine Reise beginnt morgen.</b>"
                </code>
              </p>
            </div>
          </div>
          <figure className="station__show photo photo--siegeln">
            <StoryImage
              decoding="async"
              src="/storyline/siegeln-haende-1660.jpg"
              srcSet="/storyline/siegeln-haende-1100.jpg 1100w, /storyline/siegeln-haende-1660.jpg 1660w"
              sizes="(min-width: 960px) 48vw, 100vw"
              width="1660"
              height="1040"
              loading="lazy"
              alt="Two weathered hands tie a cord around a closed wooden writing tablet that lies on a limestone bench; a lump of soft clay and a bronze stylus wait beside it."
            />
          </figure>
          <div className="compiled__wide">
            <figure className="wax wax--after">
              <figcaption>Your component after the build</figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>import</i>
                  {" { getI18n } "}
                  <i>from</i> <u>"@palamedes/runtime"</u>
                  {"\n\n"}
                  <i>export function</i>
                  {" TripCard({ seats }: { seats: "}
                  <i>number</i>
                  {" }) {\n  "}
                  <i>return</i>
                  {' (\n    <article>\n      <h3><Trans id="'}
                  <mark>rPAYxZI1G3I</mark>
                  {'" /></h3>\n      <p>{getI18n()._('}
                  <u>"vqH_FEPt0Hs"</u>
                  {", { seats })}</p>\n    </article>\n  )\n}"}
                </code>
              </pre>
            </figure>
            <figure className="wax wax--catalog">
              <figcaption>
                The German catalog after the build — real compiler output, formatted for reading
              </figcaption>
              <pre tabIndex={0}>
                <code>
                  <i>&#47;&#47; locales/de — compiled while you build</i>
                  {"\n"}
                  <i>const</i>
                  {" one = (v, r, p) => r.join(r.pound(p), "}
                  <u>" Platz frei"</u>
                  {")\n"}
                  <i>const</i>
                  {" other = (v, r, p) => r.join(r.pound(p), "}
                  <u>" Plätze frei"</u>
                  {")\n"}
                  <i>const</i>
                  {" seats = (v, r) => r.plural(v, "}
                  <u>"seats"</u>
                  {", 0, "}
                  <u>"plural"</u>
                  {", { one, other })\n\n"}
                  <i>export const</i>
                  {" messages = defineCompiledCatalog({\n  "}
                  <mark>rPAYxZI1G3I</mark>: "<mark>Deine Reise beginnt morgen.</mark>
                  {'",\n  vqH_FEPt0Hs: seats,\n})'}
                </code>
              </pre>
            </figure>
            <aside className="note note--fail">
              <p className="note__head">If a message is broken</p>
              <p>it fails here, in your build. Not on a visitor’s page.</p>
            </aside>
          </div>
        </section>
        <div className="bridge bridge--handover" data-to="l">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <span className="bridge__draw" aria-hidden="true">
            <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M54,0 C54,36 6,8 6,54 L6,100" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <figure className="photo photo--handover">
            <StoryImage
              decoding="async"
              src="/storyline/uebergabe-1100.jpg"
              width="1100"
              height="733"
              loading="lazy"
              alt="On a stone stair above the reeds an older man in a linen tunic and blue mantle hands a tied writing tablet down to a boatman; a small boat is moored in the channel behind them."
            />
          </figure>
          <p className="bridge__say">
            The sentence is now an eleven-character ID and one German string. It can travel: with
            the screen that needs it, and with no other.
          </p>
        </div>
        {/* V — Shipped */}
        <section className="station station--shipped" id="shipped" aria-labelledby="shipped-title">
          <span className="rail" aria-hidden="true">
            <i />
          </span>
          <div className="station__text">
            <p className="stop">
              <span className="stop__tag">
                <span className="stop__no" aria-hidden="true">
                  V
                </span>
                <span className="stop__name">
                  <span className="sr">{"Stop 5: "}</span>
                  Shipped
                </span>
              </span>
            </p>
            <h2 id="shipped-title">Each screen carries only its own words.</h2>
            <p>
              A real app holds thousands of messages in many languages. A visitor needs one
              language, and only the screens they open. So Palamedes ships each screen’s
              translations together with the code of that screen.
            </p>
            <ol className="trips" aria-label="An example visit">
              <li>
                <span className="trips__do">Open the trip overview</span>
                <span className="trips__get">its code, its German words</span>
              </li>
              <li>
                <span className="trips__do">Open the booking form</span>
                <span className="trips__get">its code, its German words</span>
              </li>
              <li>
                <span className="trips__do">Back to the overview</span>
                <span className="trips__get trips__get--none">already there</span>
              </li>
            </ol>
            <p className="trips__after">
              A module asks for its messages before it runs, and a part of the app that loads later
              brings its own.
            </p>
            <p className="signs">
              <a className="sign" href="/message-splitting">
                How messages are split and loaded
              </a>
            </p>
            <div className="tagline">
              <p className="tag">
                <span className="tag__where">On the wire</span>
                <code>
                  {"rPAYxZI1G3I "}
                  <span className="tag__soft">travels with its screen</span>
                </code>
              </p>
            </div>
          </div>
          <figure className="station__show photo photo--einsatz">
            <StoryImage
              decoding="async"
              src="/storyline/einsatz-2000.jpg"
              srcSet="/storyline/einsatz-1100.jpg 1100w, /storyline/einsatz-2000.jpg 2000w"
              sizes="(min-width: 960px) 48vw, 100vw"
              width="2000"
              height="1333"
              loading="lazy"
              alt="At a small river dock a man checks a wax tablet on a wooden table while a second man loads bales into a rowing boat."
            />
          </figure>
          <div className="fired fired--weight" id="weight">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <div className="fired__grid">
              <div className="measure-claim measure-claim--size">
                <p className="measure-kind">What the browser has to carry</p>
                <p className="size-say">
                  Nothing parses a message in the browser, and nothing interprets one while it runs.
                  A few kilobytes remain all the same, and this is what they do.
                </p>
                <p className="size-also">
                  The core is {RUNTIME.core} gzipped; with the React binding it is {RUNTIME.react}.
                </p>
                <p className="signs">
                  <a className="sign" href="/proof">
                    Results and methodology
                  </a>
                </p>
              </div>
              <figure className="pie" aria-labelledby="pie-cap">
                <figcaption className="sr" id="pie-cap">
                  The core runtime, {RUNTIME.core} gzipped, in five parts: two of about a quarter
                  each and three of about a sixth each. They are listed below.
                </figcaption>
                <svg
                  className="pie__svg"
                  viewBox="0 0 1000 440"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                  focusable="false"
                >
                  <g fill="none" strokeWidth="56">
                    <circle
                      className="pie__seg pie__seg--1"
                      cx="500"
                      cy="220"
                      r="150"
                      pathLength="100"
                      stroke="#fbf5e8"
                      strokeDasharray="23.9 76.1"
                      transform="rotate(-88.92 500 220)"
                    />
                    <circle
                      className="pie__seg pie__seg--2"
                      cx="500"
                      cy="220"
                      r="150"
                      pathLength="100"
                      stroke="#f1e5cb"
                      strokeDasharray="23.9 76.1"
                      transform="rotate(-0.72 500 220)"
                    />
                    <circle
                      className="pie__seg pie__seg--3"
                      cx="500"
                      cy="220"
                      r="150"
                      pathLength="100"
                      stroke="#e7d6b4"
                      strokeDasharray="16.4 83.6"
                      transform="rotate(87.48 500 220)"
                    />
                    <circle
                      className="pie__seg pie__seg--4"
                      cx="500"
                      cy="220"
                      r="150"
                      pathLength="100"
                      stroke="#dcc79f"
                      strokeDasharray="16.4 83.6"
                      transform="rotate(148.68 500 220)"
                    />
                    <circle
                      className="pie__seg pie__seg--5"
                      cx="500"
                      cy="220"
                      r="150"
                      pathLength="100"
                      stroke="#d1b88a"
                      strokeDasharray="16.4 83.6"
                      transform="rotate(209.88 500 220)"
                    />
                  </g>
                  <g className="pie__lead" fill="none">
                    <path d="M629.5,86.4 L690,70 H760" />
                    <path d="M637.6,345.2 L690,370 H760" />
                    <path d="M415.6,385.7 L340,400 H240" />
                    <path d="M314.1,225.8 H240" />
                    <path d="M405.3,59.9 L330,50 H240" />
                  </g>
                  <g className="pie__dots">
                    <circle cx="629.5" cy="86.4" r="3.4" />
                    <circle cx="637.6" cy="345.2" r="3.4" />
                    <circle cx="415.6" cy="385.7" r="3.4" />
                    <circle cx="314.1" cy="225.8" r="3.4" />
                    <circle cx="405.3" cy="59.9" r="3.4" />
                  </g>
                </svg>
                <p className="pie__mid">
                  <b className="num">{RUNTIME.core.replace(" kB", "")}</b> <span>kB</span>
                  <small>core runtime, gzipped</small>
                </p>
                <ol className="pie__parts">
                  <li className="pie__p pie__p--1">
                    <strong>Formatting values</strong>
                    <span className="pie__share">about a quarter</span>
                    <p>Numbers, dates and each language’s plural rules.</p>
                  </li>
                  <li className="pie__p pie__p--2">
                    <strong>Running compiled messages</strong>
                    <span className="pie__share">about a quarter</span>
                    <p>So that plurals and branches work.</p>
                  </li>
                  <li className="pie__p pie__p--3">
                    <strong>Catalogs</strong>
                    <span className="pie__share">about a sixth</span>
                    <p>Loading and activating them, keeping their entries.</p>
                  </li>
                  <li className="pie__p pie__p--4">
                    <strong>The registry</strong>
                    <span className="pie__share">about a sixth</span>
                    <p>One central place, and loading catalogs later.</p>
                  </li>
                  <li className="pie__p pie__p--5">
                    <strong>Formatter caches</strong>
                    <span className="pie__share">about a sixth</span>
                    <p>
                      {"So "}
                      <code>Intl</code>
                      {" formatters are built once."}
                    </p>
                  </li>
                </ol>
              </figure>
              <p className="small size-small">
                Minified production build, measured 8 December 2026. The shares are rounded on
                purpose: they shift a little with every release.
              </p>
            </div>
          </div>
        </section>
        <figure className="crossing">
          <span className="rail" aria-hidden="true">
            <i />
          </span>{" "}
          <StoryImage
            decoding="async"
            src="/storyline/ueberfahrt-2000.jpg"
            srcSet="/storyline/ueberfahrt-1100.jpg 1100w, /storyline/ueberfahrt-2000.jpg 2000w"
            sizes="100vw"
            width="2000"
            height="857"
            loading="lazy"
            alt="A boatman poles a small flat boat with a few bales across calm, pale water. Reeds stand on the near bank, and a line of cranes flies above the far shore."
          />
        </figure>
      </div>
    </>
  );
}
