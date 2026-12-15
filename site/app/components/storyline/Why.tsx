import { StoryImage } from "./StoryImage";

export function Why() {
  return (
    <>
      <section className="why" id="why" aria-labelledby="why-title">
        <div className="why__inner">
          <figure className="why__relief">
            <StoryImage
              decoding="async"
              src="/storyline/history-1100.jpg"
              width="1100"
              height="733"
              loading="lazy"
              alt="A weathered limestone relief: a seated scribe writes on a tablet, three cranes are carved in flight above him, reeds below."
            />
          </figure>
          <div className="why__text">
            <h2 id="why-title">Why Palamedes?</h2>
            <p>
              In Greek legend, Palamedes is the hero credited with inventing letters, numbers and
              counting. A later tradition says he found the letters by watching cranes in flight,
              whose formations draw shapes in the sky; the Roman poet Martial calls the crane “the
              bird of Palamedes”.
            </p>
            <p>
              The emblem shows that moment: he looks up at the cranes and writes the first letters
              on a wax tablet. A tool that carries text from one language into another is named
              after the man who, in the story, gave the Greeks writing in the first place.
            </p>
            <p className="signs">
              <a
                className="sign sign--out"
                href="https://kerameikos.design/marks/palamedes"
                rel="noopener"
              >
                The emblem and how it was drawn
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
