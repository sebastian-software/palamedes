import { FilmLink, FilmPhotoPlay } from "./Film";
import { StoryImage } from "./StoryImage";

export function Opening() {
  return (
    <>
      <section className="opening" aria-labelledby="opening-title">
        <div className="opening__text">
          <p className="eyebrow">Open-source i18n for TypeScript and Rust</p>
          <h1 id="opening-title">
            {"Just write "}
            <em>the sentence.</em>
          </h1>
          <p className="lede">
            Palamedes is i18n tooling that starts where your interface text starts: as a plain
            sentence in your component. One local toolchain carries it from there into every
            language your app speaks, and the translations stay in your Git repository.
          </p>
          <p className="actions">
            <a className="btn" href="/frameworks">
              Find your starting point
            </a>{" "}
            <a className="btn btn--quiet" href="#written">
              {"Follow the sentence "}
              <span aria-hidden="true">↓</span>
            </a>
          </p>
          <FilmLink />
          <p className="fineprint">
            Palamedes 2.0 is out. MIT or Apache-2.0. No account, no hosted service.
          </p>
        </div>
        <figure className="opening__photo">
          <StoryImage
            decoding="async"
            src="/storyline/action-2000.jpg"
            srcSet="/storyline/action-1100.jpg 1100w, /storyline/action-2000.jpg 2000w"
            sizes="(min-width: 960px) 56vw, 100vw"
            width="2000"
            height="1333"
            alt="An older scribe in a linen tunic and a faded blue mantle sits on a stone bench and writes into a wax tablet with a bronze stylus. Behind him an olive tree, a wetland, and cranes in the sky."
          />
          <FilmPhotoPlay />
        </figure>
        <div className="slip" id="slip">
          <p className="slip__label">
            <span>One sentence</span>
            <span className="slip__lang" id="slip-lang" aria-hidden="true">
              <span className="is-on">English</span>
              <span>German</span>
              <span>Spanish</span>
              <span>French</span>
              <span>Italian</span>
              <span>Greek</span>
            </span>
          </p>
          <p className="slip__sentence" id="slip-sentence">
            <span className="is-on" lang="en">
              Your trip starts tomorrow.
            </span>
            <span lang="de" aria-hidden="true">
              Deine Reise beginnt morgen.
            </span>
            <span lang="es" aria-hidden="true">
              Tu viaje empieza mañana.
            </span>
            <span lang="fr" aria-hidden="true">
              Votre voyage commence demain.
            </span>
            <span lang="it" aria-hidden="true">
              Il tuo viaggio inizia domani.
            </span>
            <span lang="el" aria-hidden="true">
              Το ταξίδι σου ξεκινά αύριο.
            </span>
          </p>
          <svg
            className="slip__stroke"
            viewBox="0 0 400 14"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M3 8C60 3 120 11 190 6s140 1 207 2" vectorEffect="non-scaling-stroke" />
          </svg>
          <ul className="slip__all" aria-label="The same sentence in five more languages">
            <li>
              <span>de</span> <bdi lang="de">Deine Reise beginnt morgen.</bdi>
            </li>
            <li>
              <span>es</span> <bdi lang="es">Tu viaje empieza mañana.</bdi>
            </li>
            <li>
              <span>fr</span> <bdi lang="fr">Votre voyage commence demain.</bdi>
            </li>
            <li>
              <span>it</span> <bdi lang="it">Il tuo viaggio inizia domani.</bdi>
            </li>
            <li>
              <span>el</span> <bdi lang="el">Το ταξίδι σου ξεκινά αύριο.</bdi>
            </li>
          </ul>
          <button
            className="slip__pause"
            id="slip-pause"
            data-analytics-id="slip-pause"
            type="button"
            hidden
          >
            Pause
          </button>
        </div>
        <div className="opening__drop" aria-hidden="true" />
      </section>
    </>
  );
}
