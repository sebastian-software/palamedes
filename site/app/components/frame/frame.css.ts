import { createVar, globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/*
 * The site's header floats: an island of lightened paper over the page, held at the top while
 * the reader scrolls. The family header sits inside it unchanged; this file only sizes it.
 *
 * Every page except the home page shows the compact island from the start. The home page opens
 * with a bolder island, the medallion in it, which shrinks to the same compact island over the
 * first stretch of scrolling and grows back the same way.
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
  // The page scrolls on through the gap above the paper. A blur across the window dissolves it
  // there and lets go behind the paper, so no line of text shows up a second time over the header.
  // It has no color of its own, because the ground beneath changes from band to band.
  "::before": {
    content: '""',
    position: "absolute",
    zIndex: -1,
    top: 0,
    left: "50%",
    width: "100vw",
    height: `calc(${gap} + ${bar})`,
    transform: "translateX(-50%)",
    backdropFilter: "blur(18px)",
    maskImage: `linear-gradient(#000 ${gap}, transparent)`,
  },
  "@media": {
    [media.wide]: { paddingInline: `calc(${vars.layout.inset} - 1.1rem)` },
    "(max-width: 22em)": { paddingInline: "0.5rem" },
    "(prefers-reduced-transparency: reduce)": {
      "::before": { background: "rgb(250, 246, 239)", backdropFilter: "none" },
    },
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

/**
 * The home page opens with a bolder island: taller, with the full medallion. It does not switch
 * between two sizes; `open` follows the scroll position from 1 at the top to 0 a little further
 * down (`SiteHeader.tsx` sets it), and every length below lies between the compact and the bold
 * size by that share. Scrolling back up grows it along the same path, frame by frame.
 */
export const open = createVar();
const boldBar = "5rem";
const boldBarNarrow = "4.2rem";
/** A length `open` of the way from the compact size to the bold one. */
const by = (compact: string, bold: string) => `calc(${compact} + (${bold} - ${compact}) * ${open})`;

/** The family header, made to fit the island. */
export const header = style({});

globalStyle(`${island} ${header}`, {
  flex: "1 1 auto",
  minWidth: 0,
  padding: 0,
  containerType: "normal",
});
globalStyle(`${island} ${header} > div`, {
  height: bar,
  paddingInline: "1.1rem 1rem",
  gap: "0.9rem",
  "@media": { "(max-width: 22em)": { paddingInline: "0.7rem 0.6rem", gap: "0.5rem" } },
});
globalStyle(`${island}[data-home]`, {
  vars: { [open]: "1" },
  paddingTop: by(gap, "1rem"),
});
globalStyle(`${island}[data-home]::before`, {
  height: `calc(${by(gap, "1rem")} + ${by(bar, boldBar)})`,
  maskImage: `linear-gradient(#000 ${by(gap, "1rem")}, transparent)`,
  "@media": {
    [media.narrow]: { height: `calc(${by(gap, "1rem")} + ${by(bar, boldBarNarrow)})` },
  },
});
globalStyle(`${island}[data-home] ${header} > div`, {
  height: by(bar, boldBar),
  paddingInline: `${by("1.1rem", "1.4rem")} ${by("1rem", "1.3rem")}`,
  "@media": {
    [media.narrow]: {
      height: by(bar, boldBarNarrow),
      paddingInline: `${by("1.1rem", "1rem")} ${by("1rem", "0.9rem")}`,
    },
    "(max-width: 22em)": { paddingInline: "0.7rem 0.6rem" },
  },
});

/**
 * The room the home page's bold island needs beyond the compact island's, so the page's
 * opening starts where it did under the full-size header.
 */
export const homeRoom = style({
  height: `calc(7.7056rem - ${HEADER_ROOM})`,
  "@media": { [media.narrow]: { height: "0.8rem" } },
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

/**
 * The lockup inside the island: the small mark and the name at a size the bar holds, or, in the
 * home page's bold island, the medallion and a larger name, by the same share `open`.
 */
export const lockup = style({
  gap: "0.75rem",
  "@media": { [media.narrow]: { gap: "0.6rem" } },
});
globalStyle(`${lockup} > img:first-child`, {
  width: "2.55rem",
  height: "2.55rem",
  "@media": { [media.narrow]: { width: "2.3rem", height: "2.3rem" } },
});
globalStyle(`${lockup} > img:last-child`, {
  height: "0.95rem",
  "@media": { [media.narrow]: { height: "0.8rem" } },
});
globalStyle(`${island}[data-home] ${lockup}`, {
  gap: by("0.75rem", "1rem"),
  "@media": { [media.narrow]: { gap: by("0.6rem", "0.75rem") } },
});
globalStyle(`${island}[data-home] ${lockup} > img:first-child`, {
  width: by("2.55rem", "3.6rem"),
  height: by("2.55rem", "3.6rem"),
  "@media": {
    [media.narrow]: { width: by("2.3rem", "3rem"), height: by("2.3rem", "3rem") },
  },
});
globalStyle(`${island}[data-home] ${lockup} > img:last-child`, {
  height: by("0.95rem", "1.2rem"),
  "@media": { [media.narrow]: { height: by("0.8rem", "0.95rem") } },
});
