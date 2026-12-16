import { createVar, globalKeyframes, globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/*
 * The pieces every page off the home page is built from: the running yarn, the stations beside
 * it, wax tablets, paper sheets, notes, and the green chapter with its uneven shore. Colors,
 * type, textures, and shadows are the family's tokens; the grid (rails at 6 % and 54 %) is the
 * home page's, so a reader who comes from there keeps the same lines.
 */

const { color, font, step, surface, texture, shadow, weight, caps, layout } = vars;

/** Distance between the thread and the text beside it. */
export const gap = createVar();
/** Where a station label sits on a thread that does not run down past the text. */
export const dock = createVar();
/** Where the thread of a section runs, from the left edge of the page measure. */
export const rail = createVar();
/** How far the uneven upper edge of the green chapter reaches. */
export const shore = createVar();

const noMotion = "(prefers-reduced-motion: no-preference)";
const scrollLinked =
  "(animation-timeline: view()) and (animation-range: entry-crossing 0% entry-crossing 100%)";

const yarn = (stroke: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='260' viewBox='0 0 14 260'%3E%3Cpath d='M7 0C8.7 44 5.3 86 7 130s-1.700 86 0 130' fill='none' stroke='%23${stroke}' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E")`;

/* ---------------------------------------------------------------- page */

export const page = style({
  position: "relative",
  overflowX: "clip",
  fontFamily: font.information,
  color: surface.ink,
});

globalStyle(`${page} *, ${page} *::before, ${page} *::after`, { boxSizing: "border-box" });
/* Two element selectors: above the reset of the site's framework, below every class. */
globalStyle(`html :where(${page}) :is(h1, h2, h3)`, {
  margin: 0,
  fontWeight: 400,
  textWrap: "balance",
});
globalStyle(`html :where(${page}) p`, { margin: 0, textWrap: "pretty" });
globalStyle(`html :where(${page}) :is(li, dd, td)`, { textWrap: "pretty" });
globalStyle(`html :where(${page}) :is(ul, ol)`, { margin: 0, padding: 0, listStyle: "none" });
globalStyle(`html :where(${page}) :is(dl, dd, figure)`, { margin: 0 });
globalStyle(`:where(${page}) :where(img)`, { display: "block", maxWidth: "100%", height: "auto" });

globalStyle(`:where(${page}) :where(p, li, dd) > a:not([class])`, {
  textDecorationLine: "underline",
});

/** The page measure; sections are laid out in its width. */
export const measure = style({
  position: "relative",
  maxWidth: layout.page,
  marginInline: "auto",
  containerType: "inline-size",
  vars: { [gap]: "4cqw", [rail]: "6%" },
  "@media": { [media.narrow]: { vars: { [gap]: "2.3529rem" } } },
});

export const hiddenText = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

/* ---------------------------------------------------------------- type */

export const eyebrow = style({
  font: `${weight.medium} ${step["-2"]}/1.3 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  color: surface.label,
});

/** The h1: a carved line, then the rest of the sentence in the voice face. */
export const title = style({ marginTop: "1.1rem" });

export const titleCarved = style({
  display: "block",
  fontFamily: font.inscription,
  // The carved part stays on one line: its size follows the number of its letters.
  fontSize: `min(${step["5"]}, calc(var(--title-width, 33rem) / (var(--letters) * 0.79)))`,
  lineHeight: 1.12,
  letterSpacing: caps.inscription,
  textTransform: "uppercase",
});

export const titleVoice = style({
  display: "block",
  marginTop: "0.35rem",
  fontFamily: font.voice,
  fontSize: `clamp(1.45rem, 2.5vw, ${step["4"]})`,
  lineHeight: 1.2,
  color: surface.accent,
});

export const lede = style({
  marginTop: "1.4rem",
  maxWidth: "29rem",
  fontSize: step["1"],
  lineHeight: 1.55,
});

/** Section headline in the voice face. Never more than three lines at the measures used here. */
export const headline = style({
  fontFamily: font.voice,
  fontSize: `clamp(1.32rem, 6cqw, 1.5rem)`,
  lineHeight: 1.18,
  "@media": { [media.wide]: { fontSize: `clamp(1.4rem, 2.6cqw, ${step["4"]})` } },
});

export const body = style({
  marginTop: "1.15rem",
  maxWidth: "31rem",
  lineHeight: 1.62,
});

export const small = style({
  fontSize: step["-1"],
  lineHeight: 1.55,
  color: surface.inkSoft,
});

export const voice = style({
  fontFamily: font.voice,
  fontSize: step["1"],
  lineHeight: 1.45,
});

/** A small head under a short drawn stroke, as beside the stops of the home page. */
export const strokeHead = style([
  eyebrow,
  {
    position: "relative",
    display: "block",
    paddingTop: "0.95rem",
    "::before": {
      content: '""',
      position: "absolute",
      left: 0,
      top: 0,
      width: "2.1rem",
      height: 2,
      borderRadius: 2,
      background: surface.line,
      transform: "rotate(-1.6deg)",
    },
  },
]);

export const inlineCode = style({});
globalStyle(`${page} :where(p, li, dd, td) > code`, {
  padding: "0.1em 0.35em",
  border: "1px solid rgba(47, 38, 32, 0.24)",
  borderRadius: vars.radius.chip,
  background: "rgba(47, 38, 32, 0.075)",
  fontFamily: font.code,
  fontSize: "0.86em",
  overflowWrap: "anywhere",
});

/* ---------------------------------------------------------------- actions */

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.65rem 1.35rem",
  marginTop: "1.7rem",
});

export const button = style({
  display: "inline-block",
  padding: "0.8rem 1.3333rem 0.8444rem",
  font: `${weight.semibold} ${step["0"]}/1.2 ${font.information}`,
  color: "#fff8ef",
  background: texture.clay,
  textDecoration: "none",
  borderRadius: vars.radius.hair,
  ":hover": { background: texture.clayDeep, color: "#fff8ef" },
});

export const quietButton = style({
  display: "inline-block",
  padding: "0.8rem 0.1rem 0.7rem",
  font: `${weight.semibold} ${step["0"]}/1.2 ${font.information}`,
  color: surface.ink,
  textDecoration: "none",
  borderBottom: `2px solid ${surface.line}`,
  ":hover": { color: surface.linkHover },
});

/* ---------------------------------------------------------------- yarn */

globalKeyframes("story-pull", {
  from: { transform: "translateY(-100%)" },
  to: { transform: "translateY(0)" },
});
globalKeyframes("story-hold", {
  from: { transform: "translateY(100%)" },
  to: { transform: "translateY(0)" },
});

/** A straight run of yarn; its place is given by the section. */
export const run = style({ position: "absolute", width: 14, marginLeft: -7, overflow: "clip" });
globalStyle(`${run} > i`, {
  position: "absolute",
  inset: 0,
  background: `${yarn("b5522e")} repeat-y center top`,
});
globalStyle(`${run}[data-yarn="linen"] > i`, { backgroundImage: yarn("8a7658") });
globalStyle(`[data-thread-ground] ${run} > i, ${run}[data-yarn="light"] > i`, {
  backgroundImage: yarn("f3b793"),
});

/** The space between two sections, crossed by a curve. */
export const bridge = style({
  position: "relative",
  height: "clamp(8rem, 13cqw, 10.5rem)",
  "@media": { [media.narrow]: { height: "auto", minHeight: "3.4rem" } },
});
export const bridgeTall = style({ height: "clamp(10.2222rem, 17cqw, 12.8889rem)" });
export const bridgeDraw = style({
  position: "absolute",
  inset: 0,
  overflow: "clip",
  "@media": { [media.narrow]: { display: "none" } },
});
export const bridgeLine = style({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  overflow: "visible",
});
globalStyle(`${bridgeLine} path`, {
  fill: "none",
  stroke: surface.line,
  strokeWidth: 2.2,
  strokeLinecap: "round",
});
globalStyle(`${bridgeLine} path[data-yarn="linen"]`, { stroke: "#8a7658" });
/** On narrow screens the yarn runs down the left margin instead. */
export const bridgeRun = style({
  display: "none",
  "@media": {
    [media.narrow]: {
      display: "block",
      left: `calc(${layout.edge} + 0.6rem)`,
      top: 0,
      bottom: 0,
    },
  },
});
export const bridgeRuns = style({
  display: "none",
  "@media": { [media.narrow]: { display: "contents" } },
});
export const say = style({
  position: "absolute",
  bottom: "0.9rem",
  left: `calc(6% + ${gap})`,
  maxWidth: "27rem",
  font: `italic 400 ${step["1"]}/1.34 ${font.voice}`,
  "@media": {
    [media.narrow]: {
      position: "static",
      padding: `2rem ${layout.edge} 1.8rem calc(${layout.edge} + ${gap} + 0.2rem)`,
    },
  },
});

globalStyle(`html:not(.is-still) ${page} :is(${bridge}, [data-thread-view])`, {
  "@supports": {
    [scrollLinked]: {
      "@media": {
        [`screen and ${noMotion}`]: {
          viewTimeline: "--thread block",
          viewTimelineInset: "0% 42%",
        },
      },
    },
  },
});
globalStyle(
  `html:not(.is-still) ${page} ${run} > i, html:not(.is-still) ${page} ${bridgeDraw}, html:not(.is-still) ${page} ${bridgeDraw} > ${bridgeLine}`,
  {
    "@supports": {
      [scrollLinked]: {
        "@media": {
          [`screen and ${noMotion}`]: {
            animation: "story-pull linear both",
            animationTimeline: "--thread",
            animationRange: "entry-crossing 0% entry-crossing 100%",
          },
        },
      },
    },
  },
);
globalStyle(`html:not(.is-still) ${page} ${bridgeDraw} > ${bridgeLine}`, {
  "@supports": {
    [scrollLinked]: {
      "@media": { [`screen and ${noMotion}`]: { animationName: "story-hold" } },
    },
  },
});

/* The yarn drawn by the shader takes the place of the SVG strokes. */
globalStyle(".faden-canvas", {
  position: "absolute",
  zIndex: 5,
  left: 0,
  top: 0,
  display: "none",
  pointerEvents: "none",
  willChange: "transform",
  "@media": { print: { display: "none" } },
});
globalStyle(
  `html.faden-gl ${page} ${run} > i, html.faden-gl ${page} ${bridgeDraw}, html.faden-gl ${page} ${bridgeDraw} > ${bridgeLine}`,
  { "@media": { screen: { animation: "none" } } },
);
globalStyle(`html.faden-gl ${page} ${run} > i, html.faden-gl ${page} ${bridgeLine}`, {
  "@media": { screen: { visibility: "hidden" } },
});

/* ---------------------------------------------------------------- stations */

export const station = style({
  position: "relative",
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "6% 4% 40% 4% 4% 38% 4%",
  rowGap: "2.4rem",
  paddingBlock: "0.3556rem 2rem",
  vars: { [rail]: "6%" },
  "@media": {
    [media.narrow]: {
      display: "block",
      paddingInline: `calc(${layout.edge} + ${gap} + 0.2rem) ${layout.edge}`,
      paddingBottom: "2.6rem",
    },
  },
});
/** The thread runs right of the middle. */
export const stationRight = style({ vars: { [rail]: "54%" } });
export const stationRun = style({
  left: rail,
  top: 0,
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});
/** Text beside the thread: left half, or the right half where the thread runs there. */
export const stationText = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 4",
  gridRow: 1,
  selectors: { [`${stationRight} > &`]: { gridColumn: "6 / 7" } },
});
export const stationShow = style({
  position: "relative",
  zIndex: 1,
  gridColumn: "5 / 8",
  gridRow: 1,
  marginRight: "4cqw",
  minWidth: 0,
  selectors: {
    [`${stationRight} > &`]: { gridColumn: "2 / 4", marginRight: "1cqw" },
  },
  "@media": { [media.narrow]: { marginRight: 0, marginTop: "1.7rem" } },
});
/** The whole width right of the left-hand thread. */
export const stationWide = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 7",
  minWidth: 0,
  "@media": { [media.narrow]: { marginTop: "1.9rem" } },
});
export const columns2 = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: "1.6rem 8cqw",
  marginTop: "1.5rem",
  "@media": { [media.narrow]: { display: "block" } },
});
globalStyle(`${columns2} > * + *`, { "@media": { [media.narrow]: { marginTop: "1.5rem" } } });

/* ---------------------------------------------------------------- objects */

export const tablet = style({ margin: 0, minWidth: 0 });
export const caption = style({
  marginBottom: "0.5rem",
  fontSize: step["-1"],
  lineHeight: 1.4,
  color: surface.inkSoft,
});
globalStyle(`${caption} code`, { fontFamily: font.code, fontSize: "0.92em" });
export const tabletCode = style({
  margin: 0,
  padding: "1.15rem 1.25rem 1.2rem",
  overflowX: "auto",
  tabSize: 2,
  fontFamily: font.code,
  fontSize: `clamp(max(0.64rem, 11px), 0.94cqw, ${step["-1"]})`,
  lineHeight: 1.75,
  color: color.waxInk,
  background: texture.wax,
  border: "9px solid",
  borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
  borderRadius: vars.radius.chip,
  boxShadow: "inset 0 3px 14px rgba(0, 0, 0, 0.6), 0 16px 26px -20px rgba(40, 26, 12, 0.7)",
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 3 },
  "@media": { [media.narrow]: { borderWidth: 7, padding: "0.9rem 0.95rem" } },
});
globalStyle(`${tabletCode} code`, { fontFamily: "inherit" });
export const tabletWrap = style({ whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
/** Keywords and comments step back, strings stand out, the message is marked. */
export const dim = style({ color: color.waxDim });
export const str = style({ color: "#cdd3a6" });
export const marked = style({
  color: "#f8b995",
  borderBottom: "1.5px solid #cf7049",
  paddingBottom: 1,
});

export const sheet = style({
  margin: 0,
  padding: "0.75rem 1.1rem 0.95rem",
  color: color.ink,
  background: texture.paper,
  boxShadow: shadow.paper,
  minWidth: 0,
});
globalStyle(`${sheet} > figcaption`, {
  marginBottom: "0.5rem",
  paddingBottom: "0.45rem",
  borderBottom: "1.5px dotted rgba(68, 81, 90, 0.45)",
  color: color.ink2,
});
export const sheetCode = style({
  margin: "0 -1.1rem",
  paddingInline: "1.1rem",
  overflowX: "auto",
  fontFamily: font.code,
  fontSize: step["-2"],
  lineHeight: 1.8,
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 3 },
});
globalStyle(`${sheetCode} code`, { fontFamily: "inherit" });
export const added = style({
  display: "block",
  marginInline: "-1.1rem",
  padding: "0.05rem 1.1rem",
  background: color.sage,
  color: "#283521",
});

export const note = style({
  padding: "0.95rem 1.15rem 1rem",
  color: color.ink,
  background: texture.note,
  boxShadow: shadow.paper,
  fontSize: step["-1"],
  lineHeight: 1.5,
});

/** A browser's view of the message, as on the home page. */
export const screen = style({
  position: "relative",
  width: "min(21rem, 100%)",
  padding: "0.8rem 1.15rem 1.05rem",
  color: color.ink,
  background: "#fdfbf5",
  borderRadius: 12,
  boxShadow: "0 22px 34px -22px rgba(30, 18, 8, 0.6)",
});
export const screenBar = style({
  marginBottom: "0.55rem",
  font: `400 ${step["-2"]} ${font.code}`,
  color: color.ink2,
});
export const screenLanguage = style({
  display: "inline-block",
  marginRight: "0.45rem",
  padding: "0.05rem 0.36rem",
  borderRadius: 4,
  background: color.green,
  color: "#fff",
});
export const screenLine = style({
  font: `${weight.semibold} ${step["2"]}/1.2 ${font.information}`,
  letterSpacing: "-0.01em",
});

/* ---------------------------------------------------------------- grounds */

const wave =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 70V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v50Z'/%3E%3C/svg%3E\")";
const shoreMask = `${wave} top center / 100% ${shore} no-repeat, linear-gradient(#000, #000) 0 calc(${shore} - 1px) / 100% calc(100% - ${shore} + 1px) no-repeat`;

/** The green chapter that ends a page, with the uneven edge of the home page's cloth. */
export const green = style({
  position: "relative",
  zIndex: 3,
  marginTop: `calc(-1 * ${shore})`,
  paddingTop: shore,
  paddingBottom: "clamp(3.4rem, 7vw, 5.4rem)",
  WebkitMask: shoreMask,
  mask: shoreMask,
  vars: { [shore]: "3.5556rem" },
});
globalStyle(`${green} :where(p, li, dd) > code`, {
  background: "rgba(10, 18, 8, 0.36)",
  borderColor: "rgba(200, 212, 162, 0.42)",
});

/** The yarn between the uneven edge and the first section of the chapter. */
export const shoreRun = style({
  left: "6%",
  top: `calc(-1 * ${shore})`,
  height: `calc(${shore} + 1px)`,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});

/* ---------------------------------------------------------------- questions */

export const questions = style({ marginTop: "0.9rem", maxWidth: "39rem" });
globalStyle(`${questions} > li`, { borderBottom: "1.5px dotted rgba(68, 81, 90, 0.4)" });
export const question = style({
  selectors: {
    "&&": {
      display: "block",
      width: "100%",
      padding: "0.62rem 0 0.66rem",
      textDecoration: "none",
      font: `400 ${step["0"]}/1.36 ${font.voice}`,
    },
    "&&:hover": { color: color.clayDeep },
  },
});

/* ---------------------------------------------------------------- arrival */

globalStyle(`html.has-motion ${page} .mv`, {
  opacity: 0,
  translate: "var(--mx, 0px) var(--my, 18px)",
  transition: `opacity ${vars.motion.arrive} ease-out, translate 0.55s ${vars.motion.easeArrive}`,
  transitionDelay: "var(--md, 0ms)",
});
globalStyle(`html.has-motion ${page} .mv.is-in`, { opacity: 1, translate: "0px 0px" });
