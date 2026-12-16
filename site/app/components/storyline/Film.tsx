import { createContext, useCallback, useContext, useEffect, useRef, useState } from "ardo/react";
import type { MouseEvent, ReactNode } from "ardo/react";

import { FILM, FILM_CREDITS, FILM_TRANSCRIPT } from "~/data/film";
import { trackEvent } from "~/lib/analytics";
import { enableAnalytics } from "~/lib/analytics-bootstrap";
import { observeBunnyPlayer, VideoCoverage } from "~/lib/video-analytics";

import "./film.css";

/** Opens the film's dialog; false when the browser cannot, so the link is followed instead. */
const OpenFilm = createContext<() => boolean>(() => false);

/*
 * The launch film. The page shows three ways in: the opening photograph, a play link under the
 * opening's actions, and a still at stop XII. The dialog and, in it, the Bunny player exist for
 * someone who asked for the film, and closing the dialog removes the player. Without JavaScript
 * every link leads to the hosted player page, and the transcript stays readable.
 */
export function FilmProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const coverage = useRef<VideoCoverage | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || !frame.current || !enableAnalytics()) return;
    // One coverage per page visit, so closing and reopening the film never counts twice.
    coverage.current ??= new VideoCoverage((name, properties) =>
      trackEvent(name, {
        ...properties,
        video_id: FILM.id,
        video_version: FILM.version,
        placement: "homepage-film",
      }),
    );
    return observeBunnyPlayer(frame.current, coverage.current);
  }, [playing]);

  const open = useCallback(() => {
    const element = dialog.current;
    if (typeof element?.showModal !== "function") return false;
    setPlaying(true);
    element.showModal();
    return true;
  }, []);

  return (
    <OpenFilm.Provider value={open}>
      {children}
      {/* The native close event fires for the button and for Escape alike. */}
      <dialog
        ref={dialog}
        className="filmbox"
        aria-label={FILM.title}
        onClose={() => setPlaying(false)}
      >
        <p className="filmbox__bar">
          <button
            type="button"
            data-analytics-id="homepage-film-close"
            onClick={() => dialog.current?.close()}
          >
            Close the film
          </button>
        </p>
        <div className="film__frame filmbox__frame">
          {playing ? (
            // Bunny's player needs its own origin and scripts; a sandbox allowing
            // both would be no sandbox at all, so the trusted player runs without one.
            // oxlint-disable-next-line react/iframe-missing-sandbox
            <iframe
              ref={frame}
              src={FILM.embed}
              title={FILM.title}
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : null}
        </div>
        <FilmNotes id="film-dialog" />
      </dialog>
    </OpenFilm.Provider>
  );
}

function useFilmLink(id: string) {
  const open = useContext(OpenFilm);
  return {
    href: FILM.page,
    "data-analytics-id": id,
    "data-analytics-event": "film_open",
    onClick(event: MouseEvent) {
      // A modified click asks for the player page in its own tab.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (open()) event.preventDefault();
    },
  };
}

/** What is said in the film, and the credits it has to carry. */
function FilmNotes({ id }: { id: string }) {
  return (
    <details className="film__notes">
      <summary data-analytics-id={`${id}-transcript`}>Transcript and credits</summary>
      <div className="film__said">
        {FILM_TRANSCRIPT.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p className="film__credits">{FILM_CREDITS}</p>
      </div>
    </details>
  );
}

/** The way in under the opening's actions: a play mark, the film's length, and what it has. */
export function FilmLink() {
  return (
    <p className="filmlink">
      <a {...useFilmLink("homepage-film-open-top")}>
        <span className="filmlink__disc" aria-hidden="true" />
        <span className="filmlink__say">
          Watch the film <span className="filmlink__time">{FILM.duration}</span>
        </span>
      </a>
      <span className="filmlink__note">Palamedes in 70 seconds, with sound and captions.</span>
    </p>
  );
}

/**
 * The opening photograph is the film's first picture, so it doubles as its poster: one click on
 * the scribe plays the film. The link lies over the photo; the label says what it does.
 */
export function FilmPhotoPlay() {
  return (
    <a className="photoplay" {...useFilmLink("homepage-film-open-photo")}>
      <span className="photoplay__label">
        <span className="photoplay__disc" aria-hidden="true" />
        Play the film, {FILM.duration}
      </span>
    </a>
  );
}

/** The film at stop XII: it tells what this stop says, an agent handed a page to translate. */
export function FilmStill() {
  return (
    <figure className="film">
      <a className="film__frame film__still" {...useFilmLink("homepage-film-open")}>
        <img
          src={FILM.poster}
          alt="A still from the film: a slip that reads “Translate the booking page into German.” lies over a photograph of the scribe writing on a wax tablet."
          width={1600}
          height={900}
          loading="lazy"
          decoding="async"
        />
        <span className="film__play">Watch the film, {FILM.duration}</span>
      </a>
      <figcaption className="film__text">
        <p className="film__say">One booking page, handed to an agent.</p>
        <p>
          The same question as a short film: what an agent writes without Palamedes, and what is
          left to write with it. With sound and English captions.
        </p>
        <FilmNotes id="film" />
      </figcaption>
    </figure>
  );
}
