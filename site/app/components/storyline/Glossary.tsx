import { Bubble } from "kerameikos/ui";
import { RACE, RACE_VERSIONS, RUNTIME } from "~/data/home";
import { popoverTarget } from "./popover";

export function Glossary() {
  return (
    <>
      <aside className="glossary" aria-label="Terms explained">
        <h2 className="glossary__title">Terms used on this page</h2>
        <Bubble id="term-macro" title="Macro">
          <p>
            {"Code that is rewritten while your app is built. "}
            <code>{"<Trans>"}</code>
            {
              " looks like a normal component, but it never ships as written: the build swaps it for something smaller. JSX works the same way. The browser never sees "
            }
            <code>{"<div>"}</code>, only the function calls it compiles to.
          </p>
        </Bubble>
        <Bubble id="term-extraction" title="Extraction">
          <p>
            The way text leaves your code for translation. Instead of someone copying strings into a
            spreadsheet, a tool scans the code and writes down everything that needs translating,
            together with the file each sentence came from.
          </p>
        </Bubble>
        <Bubble id="term-po" title="A .po file">
          <p>
            The gettext catalog format, in use since the 1990s. Each entry holds the original
            sentence, its translation, and where it came from. It is plain text and a long-standing
            standard, so translation tools can open it and Git can diff it.
          </p>
        </Bubble>
        <Bubble id="term-icu" title="ICU MessageFormat">
          <p>
            {"A small language for sentences that change with a number or a choice, such as "}
            <code>{"{seats, plural, one {# seat left} other {# seats left}}"}</code>. It keeps a
            sentence grammatical when the count changes.
          </p>
        </Bubble>
        <Bubble id="term-compiled" title="Compiled">
          <p>
            {"A message written in ICU MessageFormat has to be understood before "}
            <span lang="de">“3 Plätze frei”</span>
            {
              " can appear. Palamedes does that once, at build time, and ships the finished result. The browser only runs plain code."
            }
          </p>
        </Bubble>
        <Bubble id="term-hydration" title="Hydration">
          <p>
            The moment a server-rendered page becomes interactive: the browser attaches your
            components to HTML that is already there. The words have to be the same on both sides.
          </p>
        </Bubble>
        <Bubble id="note-race" title="How this was measured" wide>
          <dl className="measured">
            <div>
              <dt>Palamedes</dt>
              <dd>
                <code>pmds extract</code>
                <span>
                  <code>pmds</code>
                  {` ${RACE_VERSIONS["Palamedes"]}`}
                </span>
              </dd>
            </div>
            <div>
              <dt>React Intl</dt>
              <dd>
                <code>formatjs extract</code>
                <span>
                  <code>@formatjs/cli</code>
                  {` ${RACE_VERSIONS["React Intl"]}`}
                </span>
              </dd>
            </div>
            <div>
              <dt>fbtee</dt>
              <dd>
                <code>fbtee collect</code>
                {" and "}
                <code>fbtee prepare-translations</code>
                <span>
                  <code>fbtee</code>
                  {` ${RACE_VERSIONS.fbtee}, CLI from `}
                  <code>@nkzw/fbtee-compiler</code>
                  {` ${RACE_VERSIONS.fbtee}`}
                </span>
              </dd>
            </div>
            <div>
              <dt>Lingui</dt>
              <dd>
                <code>lingui extract</code>
                <span>
                  <code>@lingui/cli</code>
                  {` ${RACE_VERSIONS["Lingui"]}`}
                </span>
              </dd>
            </div>
            <div>
              <dt>General Translation</dt>
              <dd>
                <code>gtx-cli generate</code>
                <span>
                  <code>gtx-cli</code>
                  {` ${RACE_VERSIONS["General Translation"]}`}
                </span>
              </dd>
            </div>
            <div>
              <dt>i18next</dt>
              <dd>
                <code>i18next-cli extract</code>
                <span>
                  <code>i18next-cli</code>
                  {` ${RACE_VERSIONS["i18next-cli"]}`}
                </span>
              </dd>
            </div>
          </dl>
          <p>
            The command measured for React Intl only extracts messages. Every other row also updates
            the catalogs in the same run. So its bar covers less work than the rows around it.
          </p>
          <p>fbtee’s workflow consists of two commands; they are timed together.</p>
          <p>
            Palamedes was measured in a fresh state, as on a new installation, without usage
            telemetry.
          </p>
          <p>
            {`Cold run, extract plus catalog update. Median of ${RACE.runs} runs after ${RACE.warmup} warm-up runs on a ${RACE.machine}, Node ${RACE.node}. Report of ${RACE.date}. `}
            <a className="sign" href="/proof">
              Results and methodology
            </a>
          </p>
        </Bubble>
        <div
          className="bubble bubble--faq"
          id="faq-1"
          popover="auto"
          role="note"
          aria-labelledby="faq-1-t"
        >
          <p className="bubble__term" id="faq-1-t">
            Is it ready for production use?
          </p>
          <p>
            {
              "Palamedes 2.0 is published on npm. Start with the guide for your framework and its checked example. Which API sits in which support tier is listed in the stability guide. "
            }
            <a className="sign" href="/docs/stability">
              Stability and versioning
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-1", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-2"
          popover="auto"
          role="note"
          aria-labelledby="faq-2-t"
        >
          <p className="bubble__term" id="faq-2-t">
            What can I translate with it?
          </p>
          <p>
            {
              "Frontend interfaces, backend content, Node command-line tools, MDX documentation and, in Preview, Rust applications. "
            }
            <a className="sign sign--back" href="#elsewhere">
              Where else it runs
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-2", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-3"
          popover="auto"
          role="note"
          aria-labelledby="faq-3-t"
        >
          <p className="bubble__term" id="faq-3-t">
            Does it replace a translation management system, or translate with AI?
          </p>
          <p>
            No. Palamedes is not a hosted translation service: it is not a translation management
            system and does not machine-translate your text. It covers the complete local workflow:
            your source messages and the catalogs in your repository.
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-3", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-4"
          popover="auto"
          role="note"
          aria-labelledby="faq-4-t"
        >
          <p className="bubble__term" id="faq-4-t">
            Where do the catalogs live?
          </p>
          <p>
            {"In your repository, as plain files you review like code. "}
            <a className="sign sign--back" href="#translated">
              Stop III, Translated
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-4", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-5"
          popover="auto"
          role="note"
          aria-labelledby="faq-5-t"
        >
          <p className="bubble__term" id="faq-5-t">
            How do translators work with it?
          </p>
          <p>
            {
              "Directly in the PO files, or through the import and export of a translation management system you choose. The fidelity of that round trip depends on that product. "
            }
            <a className="sign" href="/docs/catalog-formats">
              Catalog formats
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-5", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-6"
          popover="auto"
          role="note"
          aria-labelledby="faq-6-t"
        >
          <p className="bubble__term" id="faq-6-t">
            Can we migrate from the library we use now?
          </p>
          <p>
            {
              "From Lingui there is a guide and an agent skill. Other stacks need their own assessment. "
            }
            <a className="sign sign--back" href="#others">
              Coming from something else
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-6", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-7"
          popover="auto"
          role="note"
          aria-labelledby="faq-7-t"
        >
          <p className="bubble__term" id="faq-7-t">
            Does the CLI phone home?
          </p>
          <p>
            {"Not unless you opt in. "}
            <a className="sign sign--back" href="#machine">
              What it does on your machine
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-7", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-8"
          popover="auto"
          role="note"
          aria-labelledby="faq-8-t"
        >
          <p className="bubble__term" id="faq-8-t">
            Which Node.js version does it need?
          </p>
          <p>
            {"Node.js 24.3.0 or newer. "}
            <a className="sign" href="/docs/platform-support">
              Platform support
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-8", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-9"
          popover="auto"
          role="note"
          aria-labelledby="faq-9-t"
        >
          <p className="bubble__term" id="faq-9-t">
            Does it support Angular?
          </p>
          <p>
            {"No. There is no adapter for Angular. "}
            <a className="sign sign--back" href="#others">
              Stop XI, Weighed
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-9", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-10"
          popover="auto"
          role="note"
          aria-labelledby="faq-10-t"
        >
          <p className="bubble__term" id="faq-10-t">
            Does it support React Native?
          </p>
          <p>
            {"No. There is no adapter. fbtee, Lingui and i18next support it today. "}
            <a className="sign sign--back" href="#others">
              Stop XI, Weighed
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-10", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-11"
          popover="auto"
          role="note"
          aria-labelledby="faq-11-t"
        >
          <p className="bubble__term" id="faq-11-t">
            Does it work without i18n JavaScript in the browser?
          </p>
          <p>
            {
              "No. Palamedes uses a small runtime wherever translated components run on the client. "
            }
            <a className="sign sign--back" href="#weight">
              What the {RUNTIME.core} do
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-11", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <div
          className="bubble bubble--faq"
          id="faq-12"
          popover="auto"
          role="note"
          aria-labelledby="faq-12-t"
        >
          <p className="bubble__term" id="faq-12-t">
            Does it take over routing?
          </p>
          <p>
            {
              "No. Palamedes leaves addresses to your router on purpose. If you want the i18n library to own routing, next-intl does. "
            }
            <a className="sign sign--back" href="#demos">
              Stop VII, the weave
            </a>
          </p>
          <button
            type="button"
            className="bubble__close"
            {...popoverTarget("faq-12", "hide")}
            autoFocus
          >
            Close
          </button>
        </div>
        <Bubble id="note-cranes" title="Why cranes?">
          <p>
            {
              "They belong to the name. In one telling, Palamedes found the letters by watching cranes in flight. "
            }
            <a className="sign sign--back" href="#why">
              Why Palamedes?
            </a>
          </p>
        </Bubble>
        <Bubble id="note-rsc" title="And Server Components?">
          <p>
            {
              "Most i18n libraries find the active language through React Context, and Context does not exist in a server component. Palamedes asks the request instead of the component tree: one accessor, "
            }
            <code>getI18n()</code>, on the server and in the browser. That is why it works in Waku
            as well as in Next.js.
          </p>
        </Bubble>
        <Bubble id="note-rust" title="A Rust application, in Preview">
          <p>
            Catalogs are prepared during the Cargo build and loaded from files when the program
            runs. Every language, English included, stays outside the executable, so a compatible
            translation edit ships without a rebuild. Today that covers text, display arguments,
            string selects, and cardinal and ordinal plurals. Localized number, date and time
            formatting, rich text and contexts are rejected.
          </p>
        </Bubble>
        <Bubble id="term-locale" title="Locale">
          <p>
            {"A language, sometimes with a region: "}
            <code>de</code>
            {", "}
            <code>fr-CA</code>
            {", "}
            <code>ja</code>. Your app decides which one a visitor gets, from the address, the
            domain, or a remembered choice.
          </p>
        </Bubble>
      </aside>
    </>
  );
}
