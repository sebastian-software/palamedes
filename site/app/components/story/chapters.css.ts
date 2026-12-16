import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

import * as kit from "./kit.css";

/*
 * The pages that gather the site's ways in: the hubs, the guides, architecture, the setup,
 * and the proof. One yarn runs down the left rail of the home page's grid; every chapter is a
 * stop on it, the page ends in the green chapter. Tables, notes, and figures share the
 * family's paper, rules, and faces, so a page reads as one of the pages off the home page.
 */

const { color, font, step, surface, weight, caps, layout } = vars;

const narrowPad = `calc(${layout.edge} + ${kit.gap} + 0.2rem)`;

/* ---------------------------------------------------------------- opening */

export const opening = style({
  paddingTop: "clamp(1.8rem, 4.2vw, 3.5556rem)",
  paddingBottom: "1rem",
  vars: { "--title-width": "44cqw" },
  "@media": {
    [media.narrow]: { vars: { "--title-width": `calc(100cqw - ${narrowPad} - ${layout.edge})` } },
  },
});
/** The opening's text: a little wider than a station's, since nothing stands beside it. */
export const openingText = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 5",
  gridRow: 1,
  minWidth: 0,
});
export const openingAlone = style({ gridColumn: "3 / 7", maxWidth: "46rem" });
export const openingSide = style({
  position: "relative",
  zIndex: 1,
  gridColumn: "6 / 8",
  gridRow: 1,
  alignSelf: "end",
  marginRight: "4cqw",
  minWidth: 0,
  "@media": { [media.narrow]: { marginRight: 0, marginTop: "2rem" } },
});
export const openingLede = style([kit.lede, { maxWidth: "34rem" }]);
export const openingRun = style({
  left: "6%",
  top: "0.2rem",
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});
export const openingMore = style({ marginTop: "1.2rem", maxWidth: "34rem" });

/* ---------------------------------------------------------------- chapters */

/** Text that takes the whole width right of the thread, where nothing stands beside it. */
export const textAlone = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 7",
  gridRow: 1,
  maxWidth: "40rem",
  minWidth: 0,
});
/** What follows the chapter's text, in the whole width right of the thread. */
export const full = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 8",
  gridRow: 2,
  marginRight: "4cqw",
  minWidth: 0,
  "@media": { [media.narrow]: { marginRight: 0, marginTop: "1.9rem" } },
});
globalStyle(`${full} > * + *`, { marginTop: "2.2rem" });

/** One statement in place of a headline: the voice face, a size below the headline. */
export const statement = style({
  maxWidth: "40rem",
  fontFamily: font.voice,
  fontSize: `clamp(1.15rem, 1.9cqw, ${step["3"]})`,
  lineHeight: 1.45,
});

export const short = style({ height: "clamp(3rem, 5cqw, 4.4rem)" });

/* ---------------------------------------------------------------- type in chapters */

export const label = style([kit.eyebrow, { display: "block", marginBottom: "0.45rem" }]);
export const subhead = style({
  fontFamily: font.voice,
  fontSize: step["2"],
  lineHeight: 1.25,
});
export const text = style({ marginTop: "0.9rem", maxWidth: "40rem", lineHeight: 1.62 });
export const fine = style([kit.small, { marginTop: "0.9rem", maxWidth: "42rem" }]);
export const signs = style({ marginTop: "1.2rem" });

/* ---------------------------------------------------------------- note */

/** A note on its slip of paper, pinned beside the text: an aside, a boundary, an answer. */
export const note = style([
  kit.note,
  { position: "relative", maxWidth: "36rem", fontSize: step["0"], lineHeight: 1.55 },
]);
globalStyle(`${note} > p + p`, { marginTop: "0.6rem" });
export const noteHead = style({
  marginBottom: "0.35rem",
  font: `400 ${step["1"]}/1.3 ${font.voice}`,
});

export const symptoms = style({});
globalStyle(`${symptoms} > li`, {
  position: "relative",
  paddingLeft: "1rem",
  fontSize: step["-1"],
  lineHeight: 1.5,
});
globalStyle(`${symptoms} > li + li`, { marginTop: "0.45rem" });
globalStyle(`${symptoms} > li::before`, {
  content: '""',
  position: "absolute",
  left: 0,
  top: "0.62em",
  width: "0.4rem",
  height: "0.4rem",
  borderRadius: "50%",
  background: color.clay,
});

/* ---------------------------------------------------------------- table */

/** A table that scrolls sideways on its own when it is wider than the page. */
export const scroll = style({
  overflowX: "auto",
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 3 },
});

export const table = style({
  width: "100%",
  borderCollapse: "collapse",
  fontSize: step["-1"],
  lineHeight: 1.5,
});
globalStyle(`${table} caption`, {
  captionSide: "bottom",
  paddingTop: "0.8rem",
  textAlign: "left",
  fontSize: step["-1"],
  color: surface.inkSoft,
});
globalStyle(`${table} thead th`, {
  padding: "0 1rem 0.6rem 0",
  textAlign: "left",
  verticalAlign: "bottom",
  font: `${weight.medium} ${step["-2"]}/1.3 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  color: surface.label,
  borderBottom: `1.5px solid ${surface.rule}`,
});
globalStyle(`${table} tbody :is(th, td)`, {
  padding: "0.85rem 1rem 0.9rem 0",
  textAlign: "left",
  verticalAlign: "top",
  borderBottom: `1.5px dotted ${surface.rule}`,
});
globalStyle(`${table} tbody th`, { fontWeight: 400 });
globalStyle(`${table} :is(th, td):last-child`, { paddingRight: 0 });
globalStyle(`${table} .is-number`, { textAlign: "right" });
/** The row of the tool the page is about. */
export const ours = style({});
globalStyle(`${table} tr${ours} > *`, { background: "rgba(181, 82, 46, 0.07)" });
globalStyle(`${table} tr${ours} > :first-child`, {
  boxShadow: `inset 3px 0 0 ${surface.line}`,
  paddingLeft: "0.7rem",
});

export const rowName = style({
  display: "block",
  font: `400 ${step["1"]}/1.3 ${font.voice}`,
});
export const rowNote = style({
  display: "block",
  marginTop: "0.2rem",
  fontSize: step["-2"],
  color: surface.inkSoft,
});
/** A figure in a table or a ledger: the voice face, the clay ink for the page's own tool. */
export const figure = style({
  font: `400 clamp(1.35rem, 2.6cqw, ${step["4"]})/1.1 ${font.voice}`,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});
export const figureOurs = style([figure, { color: surface.accent }]);
export const figureSmall = style({
  font: `400 ${step["1"]}/1.2 ${font.voice}`,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});

/* ---------------------------------------------------------------- clay */

/** A tile of fired clay: measurements stand on it, as on the home page and the comparisons. */
export const clay = style({
  padding: "clamp(1.2rem, 2.6cqw, 2rem) clamp(1rem, 2.8cqw, 2.2rem) clamp(1.2rem, 2.4cqw, 1.8rem)",
  borderRadius: vars.radius.plate,
  boxShadow:
    "inset 0 10px 16px -14px rgba(40, 12, 4, 0.55), 0 18px 28px -22px rgba(40, 12, 4, 0.6)",
  "@media": { [media.narrow]: { marginInline: `calc(-1 * ${layout.edge})`, borderRadius: 0 } },
});
export const clayHead = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "end",
  justifyContent: "space-between",
  gap: "0.6rem 2rem",
  marginBottom: "1.2rem",
});
export const clayTitle = style({
  marginTop: "0.3rem",
  font: `400 clamp(1.3rem, 2.4cqw, ${step["3"]})/1.2 ${font.voice}`,
});
export const clayFoot = style([kit.small, { marginTop: "0.9rem", maxWidth: "48rem" }]);
globalStyle(`${clayFoot} + ${clayFoot}`, { marginTop: "0.45rem" });

/* ---------------------------------------------------------------- facts */

/** Figures with what they count, as a row that wraps. */
export const facts = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13rem), 1fr))",
  gap: "1.6rem 2.4rem",
});
export const fact = style({
  paddingTop: "0.8rem",
  borderTop: `1.5px solid ${surface.rule}`,
});
export const factValue = style({
  display: "block",
  font: `400 clamp(1.7rem, 3.4cqw, ${step["5"]})/1.05 ${font.voice}`,
  fontVariantNumeric: "tabular-nums",
  color: surface.accent,
});
export const factLabel = style({
  display: "block",
  marginTop: "0.45rem",
  fontSize: step["-1"],
  lineHeight: 1.45,
});

/* ---------------------------------------------------------------- list */

/** Entries under each other, each with its name on the left and the text beside it. */
export const entries = style({});
export const entry = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 13rem) minmax(0, 1fr)",
  gap: "0.4rem 2rem",
  padding: "1rem 0 1.05rem",
  borderBottom: "1.5px dotted rgba(68, 81, 90, 0.4)",
  "@media": { [media.narrow]: { display: "block" } },
});
globalStyle(`${entry}:first-child`, { borderTop: `1.5px solid ${surface.rule}` });
export const entryName = style({
  font: `400 ${step["1"]}/1.3 ${font.voice}`,
});
export const entryMeta = style({
  display: "block",
  marginTop: "0.25rem",
  font: `400 ${step["-2"]}/1.4 ${font.code}`,
  color: surface.inkSoft,
});
export const entryBody = style({ minWidth: 0, maxWidth: "42rem" });
globalStyle(`${entryBody} > * + *`, { marginTop: "0.55rem" });

/* ---------------------------------------------------------------- chips */

export const chips = style({ display: "flex", flexWrap: "wrap", gap: "0.4rem 0.5rem" });
export const chip = style({
  display: "inline-block",
  padding: "0.12rem 0.5rem 0.16rem",
  border: `1px solid ${surface.rule}`,
  borderRadius: vars.radius.chip,
  font: `${weight.medium} ${step["-2"]}/1.4 ${font.information}`,
  letterSpacing: "0.04em",
  color: surface.ink,
  textDecoration: "none",
  ":hover": { borderColor: surface.line, color: surface.linkHover },
});

/* ---------------------------------------------------------------- close */

export const beforeGreen = style({ position: "relative", height: "8.6rem" });
export const beforeGreenRun = style({
  left: "6%",
  top: 0,
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});

export const close = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 46fr) minmax(0, 30fr)",
  gap: "2.4rem 8cqw",
  alignItems: "start",
  padding: "2.6rem 4% 0 10%",
  "@media": {
    [media.narrow]: { display: "block", padding: `1.6rem ${layout.edge} 0 ${narrowPad}` },
  },
});
export const closeRun = style({
  left: "6%",
  top: 0,
  height: "var(--finish, 8rem)",
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});
export const closeFull = style({ gridColumn: "1 / -1", minWidth: 0 });
globalStyle(`${closeFull} > * + *`, { marginTop: "2rem" });
export const closeLede = style([kit.body, { maxWidth: "34rem" }]);
export const tie = style({
  position: "relative",
  "::before": {
    content: '""',
    position: "absolute",
    left: `calc(-1 * ${kit.gap})`,
    top: "1.45rem",
    width: `calc(${kit.gap} + 0.1rem)`,
    height: 2.4,
    borderRadius: 2,
    background: surface.line,
  },
  "::after": {
    content: '""',
    position: "absolute",
    left: `calc(-1 * ${kit.gap} - 6px)`,
    top: "calc(1.45rem - 5px)",
    width: 12,
    height: 12,
    borderRadius: "50%",
    background: surface.line,
  },
});
export const onward = style({
  "@media": { [media.narrow]: { marginTop: "2.4rem" } },
});
globalStyle(`${onward} li`, { paddingBlock: "0.24rem" });
export const onwardHead = style([kit.eyebrow, { marginBottom: "0.5rem" }]);

/* ---------------------------------------------------------------- cards */

/*
 * The family's slips, three or two across on wide screens. Their texts here run longer than on
 * the home page, so phones up to 40em take them one under the other.
 */
const singleColumn = "screen and (max-width: 39.9375em)";
export const cards3 = style({});
globalStyle(`${cards3} > ul`, {
  "@media": {
    [media.wide]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
    [singleColumn]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
export const cards2 = style({});
globalStyle(`${cards2} > ul`, {
  "@media": {
    [media.wide]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [singleColumn]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
export const cards4 = style({});
globalStyle(`${cards4} > ul`, {
  "@media": { [singleColumn]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
