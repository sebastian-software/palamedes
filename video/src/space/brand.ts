/*
 * The launch film's palette and type: the Kerameikos family values the home page
 * uses (kerameikos 0.3.0, `palette`), as concrete values because CSS variables
 * from the site do not exist inside a render. The older films keep src/brand.ts,
 * so their archived cuts stay reproducible.
 *
 * The site's voice face, Elena, is licensed for the web and is not used here.
 */
export const C = {
  stone: "#f3eee3",
  /** Cards, catalogs, and file slips. */
  slip: "#faf6ee",
  /** The product's own page and the company plates. */
  plate: "#ffffff",
  ink: "#16242f",
  inkSoft: "#44515a",
  clay: "#a94b29",
  clayLine: "#b5522e",
  clayLight: "#f3b793",
  green: "#5f6d3a",
  greenDeep: "#2c3a25",
  wax: "#2f2620",
  waxInk: "#f0e4d0",
  wood: "#8a6a47",
  /** Hairlines and the empty tracks of the stopwatch, mixed from stone and wood. */
  hair: "#d9ccb6",
  track: "#e2d7c3",
};

export const FONT = {
  /** Inscriptions only, always in capitals. */
  display: '"Cinzel Hellenic", "Times New Roman", serif',
  sans: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  mono: 'Menlo, "SF Mono", ui-monospace, monospace',
};

/** Letter-spacing of capitals, as in the family's `caps` tokens. */
export const CAPS = { inscription: "0.045em", wordmark: "0.16em" };

/** A warm shadow in the page's tone; `y` and `blur` in pixels. */
export const shadow = (y: number, blur: number, alpha = 0.16) =>
  `0 ${y}px ${blur}px rgba(60, 40, 20, ${alpha})`;
