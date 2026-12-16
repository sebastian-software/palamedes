import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/*
 * The site's header floats: an island of lightened paper over the page, held at the top while
 * the reader scrolls. The family header sits inside it unchanged; this file only sizes it.
 *
 * Every page except the home page shows the compact island from the start. The home page opens
 * with the family header at full size on the page's ground, and turns into the same island once
 * the reader scrolls.
 */

const { surface } = vars;

/** Where the island floats: below the top edge, as wide as the page's text measure. */
const gap = "0.7rem";
/** The island's own height, from the compact lockup and the header's links. */
const bar = "3.5rem";

/**
 * The room Ardo leaves above every page and every sticky rail: the island and air below it.
 * `app/ardo-theme.ts` sets the same length as Ardo's header height.
 */
export const HEADER_ROOM = "5.3rem";

export const island = style({
  position: "fixed",
  zIndex: 100,
  insetInline: 0,
  top: 0,
  boxSizing: "border-box",
  width: `min(${vars.layout.page}, 100%)`,
  marginInline: "auto",
  paddingInline: vars.layout.edge,
  paddingTop: gap,
  pointerEvents: "none",
  "@media": {
    [media.wide]: { paddingInline: `calc(${vars.layout.inset} - 1.1rem)` },
    "(max-width: 22em)": { paddingInline: "0.5rem" },
  },
});

/* The paper of the island, its blur, and its edge. */
export const sheet = style({
  position: "relative",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  pointerEvents: "auto",
  transition: "padding 200ms ease",
  "::before": {
    content: '""',
    position: "absolute",
    inset: 0,
    zIndex: -1,
    borderRadius: vars.radius.plate,
    background: "rgba(251, 248, 241, 0.7)",
    // One declaration: the build adds the prefix Safari needs.
    backdropFilter: "blur(18px) saturate(1.3)",
    boxShadow: [
      "inset 0 0 0 1px rgba(255, 255, 255, 0.55)",
      "0 0 0 1px rgba(68, 81, 90, 0.12)",
      "0 16px 30px -22px rgba(40, 26, 12, 0.55)",
    ].join(", "),
    transition: "opacity 200ms ease",
  },
  "@media": {
    "(prefers-reduced-transparency: reduce)": {
      "::before": { background: "rgb(250, 246, 239)", backdropFilter: "none" },
    },
    "(prefers-reduced-motion: reduce)": {
      transition: "none",
      "::before": { transition: "none" },
    },
  },
});

/* The home page at its top: no island yet, the family header as the page always had it. */
globalStyle(`${island}[data-docked]`, { width: "100%", padding: 0 });
globalStyle(`${island}[data-docked] ${sheet}::before`, { opacity: 0 });

/** The family header, made to fit the island. */
export const header = style({});

globalStyle(`${island}:not([data-docked]) ${header}`, {
  flex: "1 1 auto",
  minWidth: 0,
  padding: 0,
  containerType: "normal",
});
globalStyle(`${island}:not([data-docked]) ${header} > div`, {
  height: bar,
  paddingInline: "1.1rem 1rem",
  gap: "0.9rem",
  "@media": { "(max-width: 22em)": { paddingInline: "0.7rem 0.6rem", gap: "0.5rem" } },
});
globalStyle(`${island}[data-docked] ${header}`, { flex: "1 1 100%" });
globalStyle(`${island}[data-docked] ${header} > div`, {
  "@media": { "(max-width: 22em)": { gap: "0.5rem" } },
});

/**
 * The room the home page's full-size header needs beyond the island's: the family header's
 * padding and row (1.7rem + 5.5556rem + 0.45rem on wide screens), less what Ardo already leaves.
 */
export const homeRoom = style({
  height: `calc(7.7056rem - ${HEADER_ROOM})`,
  "@media": { [media.narrow]: { height: 0 } },
});

/*
 * On document pages the island also carries Ardo's search and, on narrow screens, the way to
 * the document sidebar that Ardo's own header held.
 */
export const docsTools = style({
  display: "flex",
  alignItems: "center",
  gap: "0.6rem",
  paddingRight: "0.6rem",
  "@media": {
    [media.narrow]: {
      flex: "1 1 100%",
      padding: "0 0.6rem 0.35rem 1.1rem",
      marginTop: "-0.35rem",
    },
  },
});

export const docsMenu = style({
  font: `${vars.weight.medium} ${vars.step["-1"]}/1.2 ${vars.font.information}`,
  color: surface.ink,
});

export const docsMenuTrigger = style({
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45rem",
});

export const docsSearch = style({
  marginLeft: "auto",
  display: "flex",
  alignItems: "center",
});

/* Two rows on narrow document pages: the island is taller, and Ardo keeps more clear. */
globalStyle(`html:has(${docsTools})`, {
  "@media": { [media.narrow]: { vars: { "--ardo-layout-headerHeight": "7.4rem" } } },
});

/** The compact lockup inside the island: the small mark, and the name at a size the bar holds. */
export const compactLockup = style({
  gap: "0.75rem",
  "@media": { [media.narrow]: { gap: "0.6rem" } },
});
globalStyle(`${compactLockup} > img:first-child`, {
  width: "2.55rem",
  height: "2.55rem",
  "@media": { [media.narrow]: { width: "2.3rem", height: "2.3rem" } },
});
globalStyle(`${compactLockup} > img:last-child`, {
  height: "0.95rem",
  "@media": { [media.narrow]: { height: "0.8rem" } },
});
