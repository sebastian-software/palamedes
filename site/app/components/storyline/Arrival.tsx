import { Term } from "kerameikos/ui";
import { StoryImage } from "./StoryImage";
import { WEAVE } from "~/data/home";

export function Arrival() {
  return (
    <>
      <section className="arrival" id="read" aria-labelledby="read-title">
        <div className="journey journey--green">
          <div className="bridge" data-to="r">
            <span className="rail" aria-hidden="true">
              <i />
            </span>{" "}
            <span className="bridge__draw" aria-hidden="true">
              <svg className="bridge__line" viewBox="0 -22 100 122" preserveAspectRatio="none">
                <path d="M6,-22 L6,0 C6,36 54,8 54,54 L54,100" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>{" "}
            <span className="cranes" style={{ left: "74%", top: "6%" }} aria-hidden="true">
              <img
                src="/storyline/crane-1-light.png"
                alt=""
                width="220"
                height="176"
                loading="lazy"
                decoding="async"
              />
              <img
                src="/storyline/crane-2-light.png"
                alt=""
                width="220"
                height="157"
                loading="lazy"
                decoding="async"
              />
              <img
                src="/storyline/crane-4-light.png"
                alt=""
                width="220"
                height="150"
                loading="lazy"
                decoding="async"
              />
            </span>
            <p className="bridge__say">
              Everything so far happened on your machine and your server. The last stop is somebody
              else’s screen.
            </p>
          </div>
          <div className="station rail-r station--read">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <div className="station__text">
              <div className="read__head">
                <p className="stop">
                  <span className="stop__tag">
                    <span className="stop__no" aria-hidden="true">
                      VI
                    </span>
                    <span className="stop__name">
                      <span className="sr">{"Stop 6: "}</span>
                      Read
                    </span>
                  </span>
                </p>
                <h2 id="read-title">Someone opens the page, and simply reads.</h2>
                <p>
                  The right words are already in the HTML your server sends. They stay the same when
                  the page becomes interactive, and a form that answers a moment later still answers
                  in German.
                </p>
              </div>
              <div className="tagline tagline--end">
                <article
                  className="screen"
                  id="visitor"
                  aria-label="The component as a visitor sees it"
                >
                  <p className="screen__bar">
                    <span id="visitor-code">de</span>
                    {" on the visitor’s screen"}
                  </p>
                  <h3 className="stack" id="visitor-heading">
                    <span lang="de" data-lang="de" className="is-on">
                      Deine Reise beginnt morgen.
                    </span>
                    <span lang="en" data-lang="en" aria-hidden="true">
                      Your trip starts tomorrow.
                    </span>
                    <span lang="es" data-lang="es" aria-hidden="true">
                      Tu viaje empieza mañana.
                    </span>
                    <span lang="fr" data-lang="fr" aria-hidden="true">
                      Votre voyage commence demain.
                    </span>
                    <span lang="it" data-lang="it" aria-hidden="true">
                      Il tuo viaggio inizia domani.
                    </span>
                    <span lang="el" data-lang="el" aria-hidden="true">
                      Το ταξίδι σου ξεκινά αύριο.
                    </span>
                  </h3>
                  <p className="stack" id="visitor-seats">
                    <span lang="de" data-lang="de" data-seats="1" aria-hidden="true">
                      1 Platz frei
                    </span>
                    <span lang="de" data-lang="de" data-seats="3" className="is-on">
                      3 Plätze frei
                    </span>
                    <span lang="en" data-lang="en" data-seats="1" aria-hidden="true">
                      1 seat left
                    </span>
                    <span lang="en" data-lang="en" data-seats="3" aria-hidden="true">
                      3 seats left
                    </span>
                    <span lang="es" data-lang="es" data-seats="1" aria-hidden="true">
                      1 plaza libre
                    </span>
                    <span lang="es" data-lang="es" data-seats="3" aria-hidden="true">
                      3 plazas libres
                    </span>
                    <span lang="fr" data-lang="fr" data-seats="1" aria-hidden="true">
                      1 place libre
                    </span>
                    <span lang="fr" data-lang="fr" data-seats="3" aria-hidden="true">
                      3 places libres
                    </span>
                    <span lang="it" data-lang="it" data-seats="1" aria-hidden="true">
                      1 posto libero
                    </span>
                    <span lang="it" data-lang="it" data-seats="3" aria-hidden="true">
                      3 posti liberi
                    </span>
                    <span lang="el" data-lang="el" data-seats="1" aria-hidden="true">
                      1 ελεύθερη θέση
                    </span>
                    <span lang="el" data-lang="el" data-seats="3" aria-hidden="true">
                      3 ελεύθερες θέσεις
                    </span>
                  </p>
                </article>
                <p className="sr" id="visitor-live" aria-live="polite" />
                <div className="switch" id="switch" hidden>
                  <div className="switch__row" role="group" aria-label="The visitor’s language">
                    <span className="switch__label" aria-hidden="true">
                      Visitor from
                    </span>{" "}
                    <button
                      type="button"
                      data-lang="de"
                      data-analytics-event="demo_locale"
                      data-analytics-value="de"
                      data-analytics-id="visitor-locale-de"
                      aria-pressed="true"
                      aria-label="German"
                    >
                      de
                    </button>{" "}
                    <button
                      type="button"
                      data-lang="en"
                      data-analytics-event="demo_locale"
                      data-analytics-value="en"
                      data-analytics-id="visitor-locale-en"
                      aria-pressed="false"
                      aria-label="English"
                    >
                      en
                    </button>{" "}
                    <button
                      type="button"
                      data-lang="es"
                      data-analytics-event="demo_locale"
                      data-analytics-value="es"
                      data-analytics-id="visitor-locale-es"
                      aria-pressed="false"
                      aria-label="Spanish"
                    >
                      es
                    </button>{" "}
                    <button
                      type="button"
                      data-lang="fr"
                      data-analytics-event="demo_locale"
                      data-analytics-value="fr"
                      data-analytics-id="visitor-locale-fr"
                      aria-pressed="false"
                      aria-label="French"
                    >
                      fr
                    </button>{" "}
                    <button
                      type="button"
                      data-lang="it"
                      data-analytics-event="demo_locale"
                      data-analytics-value="it"
                      data-analytics-id="visitor-locale-it"
                      aria-pressed="false"
                      aria-label="Italian"
                    >
                      it
                    </button>{" "}
                    <button
                      type="button"
                      data-lang="el"
                      data-analytics-event="demo_locale"
                      data-analytics-value="el"
                      data-analytics-id="visitor-locale-el"
                      aria-pressed="false"
                      aria-label="Greek"
                    >
                      el
                    </button>
                  </div>
                  <div className="switch__row" role="group" aria-label="Seats left">
                    <span className="switch__label" aria-hidden="true">
                      Seats left
                    </span>{" "}
                    <button
                      type="button"
                      data-seats="1"
                      data-analytics-id="visitor-seats-1"
                      aria-pressed="false"
                    >
                      1
                    </button>{" "}
                    <button
                      type="button"
                      data-seats="3"
                      data-analytics-id="visitor-seats-3"
                      aria-pressed="true"
                    >
                      3
                    </button>
                  </div>
                </div>
              </div>
              <p className="after-end">
                Switch the language, and wording and plural rules change together. The component
                never did.
              </p>
            </div>
            <div className="station__show station__show--read">
              <figure className="photo photo--reader">
                <StoryImage
                  decoding="async"
                  src="/storyline/ankunft-2000.jpg"
                  srcSet="/storyline/ankunft-1100.jpg 1100w, /storyline/ankunft-2000.jpg 2000w"
                  sizes="(min-width: 960px) 52vw, 100vw"
                  width="2000"
                  height="1125"
                  loading="lazy"
                  alt="A woman in an ochre dress stands in front of a stone storehouse and reads an open writing tablet she holds in both hands; olive trees, reeds and water lie beyond."
                />
              </figure>
              <article
                className="screen screen--es"
                lang="es"
                aria-label="The same heading for a Spanish visitor"
              >
                <p className="screen__bar" lang="en">
                  <span>es</span>
                </p>
                <h3>Tu viaje empieza mañana.</h3>
              </article>
              <article
                className="screen screen--fr"
                lang="fr"
                aria-label="The same heading for a French visitor"
              >
                <p className="screen__bar" lang="en">
                  <span>fr</span>
                </p>
                <h3>Votre voyage commence demain.</h3>
              </article>
            </div>
          </div>
          <div className="bridge" data-to="l">
            <span className="rail" aria-hidden="true">
              <i />
            </span>{" "}
            <span className="bridge__draw" aria-hidden="true">
              <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M54,0 C54,36 6,8 6,54 L6,100" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
            <p className="bridge__say">What had to be true for that.</p>
          </div>
          <div className="station station--hinge" id="wiring">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <div className="hinge">
              <p className="hinge__line">The hard part isn’t translating. It’s the wiring.</p>
              <div className="hinge__text">
                <p>
                  Modern frameworks run your components in several places: on the server, in the
                  browser, inside server actions. The right messages have to be ready in each of
                  them, for each visitor. Palamedes ships that wiring as a first-party adapter for
                  your framework and tests it as a real app.
                </p>
                <p className="hinge__turn">
                  {
                    "One sentence is a thread. An app is a cloth: the same sentence has to cross every one of those places and hold. "
                  }
                  <span>
                    {"“Text” comes from the Latin "}
                    <i lang="la">texere</i>, to weave.
                  </span>
                </p>
              </div>
              <div className="crossings">
                <ol aria-label="One visit, four moments">
                  <li>
                    <strong>The page is rendered.</strong>
                    {" The adapter knows the visitor’s "}
                    <Term bubble="term-locale">language</Term>
                    {" and loads that catalog once, shared by every request that needs it."}
                  </li>
                  <li>
                    <strong>HTML arrives translated.</strong>
                    {
                      " Visitors and search engines get finished text in the first response. No flash of English."
                    }
                  </li>
                  <li>
                    <strong>The page comes alive.</strong>
                    {" The same words survive "}
                    <Term bubble="term-hydration">hydration</Term>, and screens loaded later bring
                    their own messages.
                  </li>
                  <li>
                    <strong>A server action replies.</strong>
                    {" Code that runs later still answers in the visitor’s language."}
                  </li>
                </ol>
                <p className="crossings__note">
                  {
                    "Every request gets its own instance, with its own language and time zone, while the compiled catalogs are loaded once and shared: in the checked-in test a retained request held about 1.4 kB with eight languages of 2,000 messages loaded (11 September 2026). "
                  }
                  <a className="sign" href="/proof">
                    Results and methodology
                  </a>
                </p>
              </div>
            </div>
          </div>
          {/* VII — Woven in */}
          <section className="station station--woven" id="woven" aria-labelledby="woven-title">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <div className="station__text">
              <p className="stop">
                <span className="stop__tag">
                  <span className="stop__no" aria-hidden="true">
                    VII
                  </span>
                  <span className="stop__name">
                    <span className="sr">{"Stop 7: "}</span>
                    Woven in
                  </span>
                </span>
              </p>
              <h2 id="woven-title">Will it fit the stack I already have?</h2>
              <p className="ask__lead">
                Each warp thread is a framework, with its own guide and a working example. Each weft
                is a way to carry the language in the address. Every knot is a running app.
              </p>
            </div>
            <div className="woven__count">
              <p className="matrix__num">
                <b className="num">40</b>
                {" live demos"}
              </p>
              <p>
                Ten frameworks, the first four address strategies, one running app for each pairing.
                Every knot opens its live demo, in German where the address carries the language.
              </p>
            </div>
          </section>
          <div className="bridge bridge--fan" data-to="l">
            <span className="rail" aria-hidden="true">
              <i />
            </span>{" "}
            <span className="bridge__draw" aria-hidden="true">
              <svg
                className="bridge__line"
                data-stem="0"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <path
                  d="M6,0 C6,62 29.5,30 29.5,100 M6,0 C6,62 36.5,30 36.5,100 M6,0 C6,62 43.5,30 43.5,100 M6,0 C6,62 50.5,30 50.5,100 M6,0 C6,62 57.5,30 57.5,100 M6,0 C6,62 64.5,30 64.5,100 M6,0 C6,62 71.5,30 71.5,100 M6,0 C6,62 78.5,30 78.5,100 M6,0 C6,62 85.5,30 85.5,100 M6,0 C6,62 92.5,30 92.5,100"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </span>
          </div>
          <div className="loom" id="demos">
            <span className="rail loom__rail" aria-hidden="true">
              <i />
            </span>
            <div className="loom__how">
              <h3 className="behind__title">The language in the address</h3>
              <p>
                Your router decides. Palamedes receives the language and works with any of these
                five.
              </p>
              <p className="signs">
                <a className="sign" href="/frameworks">
                  All frameworks and live demos
                </a>
              </p>
            </div>
            <table className="weave">
              <caption className="sr">
                Live demos by framework and address strategy. Every link leaves this page.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="weave__corner">
                    <span className="sr">Framework</span>
                  </th>
                  <th scope="col" className="weft">
                    <span className="weft__name">Cookie</span>
                    <span className="weft__more">
                      <code>example.com/booking</code>
                      <span>
                        One address for every language. The choice is remembered. Good for signed-in
                        apps.
                      </span>
                    </span>
                  </th>
                  <th scope="col" className="weft">
                    <span className="weft__name">Route</span>
                    <span className="weft__more">
                      <code>
                        example.com/
                        <b>de</b>
                        /booking
                      </code>
                      <span>A path per language. Easy to index and to share.</span>
                    </span>
                  </th>
                  <th scope="col" className="weft">
                    <span className="weft__name">Subdomain</span>
                    <span className="weft__more">
                      <code>
                        <b>de</b>
                        .example.com/booking
                      </code>
                      <span>A host per language or market.</span>
                    </span>
                  </th>
                  <th scope="col" className="weft">
                    <span className="weft__name">Domain</span>
                    <span className="weft__more">
                      <code>
                        example.
                        <b>de</b>
                        /booking
                      </code>
                      <span>A country domain per market.</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {WEAVE.map((row) => (
                  <tr key={row.slug}>
                    <th scope="row" className="warp">
                      <a href={row.href}>
                        <span className="logo">
                          {row.logo ? (
                            <img
                              src={row.logo}
                              alt=""
                              width="24"
                              height="24"
                              loading="lazy"
                              decoding="async"
                            />
                          ) : null}
                        </span>
                        <span>{row.name}</span>
                      </a>
                    </th>
                    {row.cells.map((cell) => (
                      <td key={cell.strategy}>
                        {cell.href ? (
                          <a
                            href={cell.href}
                            rel="noopener"
                            aria-label={`${row.name} with ${cell.strategy} strategy, live demo`}
                            data-tip={`${row.name} · ${cell.label} ↗`}
                          >
                            <span className="knot" />
                          </a>
                        ) : (
                          <span
                            role="img"
                            aria-label={`${row.name} with ${cell.strategy} strategy, verified, demo not hosted yet`}
                          >
                            <span className="knot" />
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="addresses" aria-hidden="true">
              <li>
                <b>Cookie</b>
                <code>example.com/booking</code>
                <span>
                  One address for every language. The choice is remembered. Good for signed-in apps.
                </span>
              </li>
              <li>
                <b>Route</b>
                <code>
                  example.com/
                  <b>de</b>
                  /booking
                </code>
                <span>A path per language. Easy to index and to share.</span>
              </li>
              <li>
                <b>Subdomain</b>
                <code>
                  <b>de</b>
                  .example.com/booking
                </code>
                <span>A host per language or market.</span>
              </li>
              <li>
                <b>Domain</b>
                <code>
                  example.
                  <b>de</b>
                  /booking
                </code>
                <span>A country domain per market.</span>
              </li>
            </ul>
            <aside className="fifth" aria-label="A fifth address strategy">
              <h3 className="behind__title">Own names per language</h3>
              <p>
                <code>mein-produkt.de/booking</code>
                {
                  " The fifth strategy: each language mapped to a complete hostname, even when the names differ. Covered by focused core tests, not by a demo."
                }
              </p>
              <p className="signs">
                <a className="sign" href="/locale-routing">
                  Choosing a locale strategy
                </a>
              </p>
            </aside>
          </div>
          <div className="bridge bridge--gather" data-to="l">
            <span className="rail" aria-hidden="true">
              <i />
            </span>{" "}
            <span className="bridge__draw" aria-hidden="true">
              <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path
                  d="M29.5,0 C29.5,30 6,16 6,54 M36.5,0 C36.5,30 6,16 6,54 M43.5,0 C43.5,30 6,16 6,54 M50.5,0 C50.5,30 6,16 6,54 M57.5,0 C57.5,30 6,16 6,54 M64.5,0 C64.5,30 6,16 6,54 M71.5,0 C71.5,30 6,16 6,54 M78.5,0 C78.5,30 6,16 6,54 M85.5,0 C85.5,30 6,16 6,54 M92.5,0 C92.5,30 6,16 6,54 M6,54 L6,100"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </span>
            <div className="gather__notes">
              <div>
                <h3 className="behind__title">And Server Components?</h3>
                <p>
                  {"One accessor, "}
                  <code>getI18n()</code>
                  {", asks the request instead of the component tree. "}
                  <Term bubble="note-rsc">Why that matters</Term>
                </p>
                <p className="signs">
                  <a className="sign" href="/react-server-components-i18n">
                    i18n with React Server Components
                  </a>
                </p>
              </div>
              <div>
                <h3 className="behind__title">Before it goes live</h3>
                <p>
                  A server that renders per language should not trust every host header it is sent.
                  There is a short hardening checklist for that: allowed hosts, cookies, CSP nonces.
                </p>
                <p className="signs">
                  <a className="sign" href="/docs/security">
                    Security and deployment hardening
                  </a>
                </p>
              </div>
            </div>
            <p className="bridge__say">
              You pick one framework, and one thread goes on. The same sentence can be carried
              further than the browser.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
