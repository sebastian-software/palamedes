import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

import * as kit from "../story/kit.css";

const { color, font, step, surface, texture, shadow, weight, layout } = vars;
/** The other tool's yarn, undyed, and its text color on stone (5.6:1). */
const linenText = "#6a5736";

/* ---------------------------------------------------------------- opening */

export const opening = style({
  position: "relative",
  maxWidth: layout.page,
  marginInline: "auto",
  containerType: "inline-size",
  minHeight: "calc(clamp(3rem, 6.9vw, 6.2rem) + clamp(20rem, 34vw, 27rem) + 15.5rem)",
  paddingBottom: "3rem",
  "@media": { [media.narrow]: { minHeight: 0, paddingBottom: "2rem" } },
});
export const openingText = style({
  position: "relative",
  zIndex: 2,
  width: "42%",
  marginLeft: "6%",
  paddingTop: "clamp(1.8rem, 4.2vw, 3.5556rem)",
  "@media": {
    [media.narrow]: { width: "auto", margin: 0, padding: `1.5rem ${layout.edge} 0` },
  },
});
/*
 * The inscription stays within three lines: the shorter half of the headline fits one line, the
 * longer half two. `--fit` comes from the page (1 / letters of the halves), `--measure` is the
 * width of the text column.
 */
export const title = style({
  marginTop: "1.1rem",
  fontFamily: font.inscription,
  fontSize: `min(${step["5"]}, 3.4cqw, calc(var(--measure) * var(--fit) / 0.86))`,
  vars: { "--measure": "42cqw" },
  lineHeight: 1.14,
  letterSpacing: vars.caps.inscription,
  textTransform: "uppercase",
  "@media": {
    [media.narrow]: {
      fontSize: "min(1.95rem, 7.4cqw, calc(var(--measure) * var(--fit) / 0.86))",
      vars: { "--measure": `calc(100cqw - 2 * ${layout.edge})` },
    },
  },
});
globalStyle(`${title} > span`, { display: "block" });
globalStyle(`${title} > span:nth-child(2)`, { color: surface.accent });

export const photo = style({
  position: "absolute",
  zIndex: 1,
  top: "clamp(3rem, 6.9vw, 6.2rem)",
  left: "52%",
  right: "calc((100% - 100vw) / 2)",
  height: "clamp(20rem, 34vw, 27rem)",
  "@media": {
    "(max-width: 87.5em)": { right: 0 },
    [media.narrow]: {
      position: "relative",
      top: "auto",
      left: "auto",
      height: "auto",
      marginTop: "2.2rem",
    },
  },
});
globalStyle(`${photo} img`, {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  objectPosition: "40% 50%",
});
globalStyle(`${photo} img`, { "@media": { [media.narrow]: { aspectRatio: "4 / 3" } } });

/** The tag on the goods: what was compared, and when. */
export const label = style({
  position: "absolute",
  zIndex: 3,
  left: "47%",
  top: "calc(clamp(3rem, 6.9vw, 6.2rem) + clamp(20rem, 34vw, 27rem) - 2.2rem)",
  width: "40%",
  padding: "1.25rem 1.5rem 1.15rem",
  color: color.ink,
  background: texture.paper,
  boxShadow: shadow.card,
  transform: "rotate(-0.9deg)",
  "@media": {
    [media.narrow]: {
      position: "relative",
      left: "auto",
      top: "auto",
      width: "auto",
      margin: `-2.4rem ${layout.edge} 0 calc(${layout.edge} + 1.3rem)`,
    },
  },
});
export const labelName = style({
  font: `${weight.semibold} ${step["1"]}/1.25 ${font.information}`,
});
export const facts = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0.75rem 1.4rem",
  marginTop: "0.8rem",
  "@media": { "(max-width: 24em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
export const factKind = style([kit.eyebrow, { color: color.clayDeep }]);
export const factValue = style({
  marginTop: "0.15rem",
  font: `${weight.medium} ${step["-1"]}/1.4 ${font.information}`,
});
export const dated = style({
  marginTop: "0.9rem",
  paddingTop: "0.6rem",
  borderTop: "1.5px dotted rgba(68, 81, 90, 0.45)",
  fontSize: step["-2"],
  lineHeight: 1.5,
  color: color.ink2,
});
/* The two yarns leave the goods behind the label. */
const out = (left: string) =>
  style({
    left,
    top: "calc(clamp(3rem, 6.9vw, 6.2rem) + clamp(20rem, 34vw, 27rem))",
    bottom: 0,
    "@media": { [media.narrow]: { display: "none" } },
  });
export const outLinen = out("62%");
export const outClay = out("62.55%");

/* ---------------------------------------------------------------- the two yarns */

export const pair = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "6% 4% 40% 4% 4% 38% 4%",
  rowGap: "0.2rem",
  alignItems: "start",
  vars: { [kit.rail]: "6%" },
  "@media": {
    [media.narrow]: {
      display: "flow-root",
      paddingInline: `calc(${layout.edge} + ${kit.gap} + 0.2rem) ${layout.edge}`,
    },
  },
});
export const runLeft = style({
  left: "6%",
  top: 0,
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.2rem)` } },
});
export const runRight = style({
  left: "54%",
  top: 0,
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 1.15rem)` } },
});
export const theirs = style({ gridColumn: "3 / 4", minWidth: 0 });
export const ours = style({
  gridColumn: "6 / 7",
  minWidth: 0,
  "@media": { [media.narrow]: { marginTop: "1.6rem" } },
});
/** A name tied to its yarn. */
export const tied = style({
  position: "relative",
  zIndex: 6,
  display: "table",
  marginBottom: "1.1rem",
  padding: "0.5rem 1.15rem 0.52rem 1.9rem",
  color: "#fff5e8",
  background: texture.clay,
  clipPath: "polygon(0.8rem 0, 100% 0, 100% 100%, 0.8rem 100%, 0 50%)",
  font: `${weight.semibold} ${step["0"]}/1.2 ${font.information}`,
  "::before": {
    content: '""',
    position: "absolute",
    left: "0.95rem",
    top: "calc(50% - 4px)",
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: color.stone,
  },
});
export const tiedLinen = style({ background: `linear-gradient(#7a6440, #6d5836)` });
export const tie = style({
  position: "relative",
  "::before": {
    content: '""',
    position: "absolute",
    left: `calc(-1 * ${kit.gap})`,
    top: "1.15rem",
    width: `calc(${kit.gap} + 2px)`,
    height: 2.2,
    borderRadius: 2,
    background: surface.line,
    transform: "rotate(-1deg)",
    transformOrigin: "left center",
  },
  "@media": {
    [media.narrow]: {
      "::before": { left: `calc(0.95rem - ${kit.gap})`, width: `calc(${kit.gap} - 0.85rem)` },
    },
  },
});
export const tieLinen = style({
  "::before": { background: "#8a7658" },
  "@media": {
    [media.narrow]: {
      "::before": { left: `calc(-1 * ${kit.gap})`, width: `calc(${kit.gap} + 0.1rem)` },
    },
  },
});

/* Where the second yarn runs beside it, a head keeps to its own column: no yarn crosses text. */
export const partHead = style({ gridColumn: "3 / 4", marginBottom: "1.9rem" });
export const partHeadWide = style({ gridColumn: "3 / 7", maxWidth: "52rem" });
/* Room for the two curves above a hand-over of three lines. */
export const leaving = style({
  "@media": { [media.wide]: { height: "clamp(13.5rem, 19cqw, 15rem)" } },
});
export const parting = style({
  height: "clamp(6rem, 9cqw, 7.6rem)",
  "@media": { [media.narrow]: { height: "auto", minHeight: "1.6rem" } },
});
export const still = style({
  marginTop: "2rem",
  "@media": { [media.narrow]: { marginTop: "1.4rem" } },
});
globalStyle(`${still} img`, { width: "100%", aspectRatio: "3 / 2", objectFit: "cover" });
export const workList = style({});
globalStyle(`${workList} > li + li`, {
  marginTop: "1.3rem",
  paddingTop: "1.2rem",
  borderTop: "1.5px dotted rgba(68, 81, 90, 0.4)",
});
export const thesis = style([kit.voice, { marginTop: "1.2rem", maxWidth: "48rem" }]);
export const codeNote = style({
  gridColumn: "3 / 4",
  marginTop: "1.4rem",
  fontSize: step["-1"],
  lineHeight: 1.55,
});

/* ---------------------------------------------------------------- side by side */

/* A table, laid out as two columns on their yarns with the criterion over each pair. */
export const ledger = style({ width: "100%", borderCollapse: "collapse" });
globalStyle(`${ledger}, ${ledger} tbody`, { display: "block" });
globalStyle(`${ledger} thead`, {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
});
export const ledgerRow = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "6% 4% 40% 4% 4% 38% 4%",
  padding: "0.95rem 0 1rem",
  "::before": {
    content: '""',
    position: "absolute",
    left: "10%",
    right: "4%",
    top: 0,
    borderTop: "1.5px dotted rgba(68, 81, 90, 0.4)",
  },
  "@media": {
    [media.narrow]: {
      display: "block",
      padding: `1rem ${layout.edge} 1.05rem calc(${layout.edge} + ${kit.gap} + 0.2rem)`,
      "::before": { left: `calc(${layout.edge} + ${kit.gap} + 0.2rem)`, right: layout.edge },
    },
  },
});
globalStyle(`${ledgerRow} > *`, { display: "block", padding: 0, textAlign: "left" });
export const criterion = style([kit.eyebrow, { gridColumn: "3 / 7", marginBottom: "0.3rem" }]);
export const value = style({ fontSize: step["0"], lineHeight: 1.5 });
export const valueTheirs = style([value, { gridColumn: "3 / 4", color: surface.inkSoft }]);
export const valueOurs = style([
  value,
  {
    gridColumn: "6 / 7",
    fontWeight: weight.medium,
    "@media": { [media.narrow]: { marginTop: "0.35rem" } },
  },
]);
/** On narrow screens the columns stack, so each value names its tool. */
export const whose = style({
  display: "none",
  "@media": {
    [media.narrow]: {
      display: "block",
      fontSize: step["-2"],
      fontWeight: weight.semibold,
      color: color.clayDeep,
    },
  },
});
export const whoseTheirs = style({
  "@media": { [media.narrow]: { color: linenText } },
});

/* ---------------------------------------------------------------- what the other tool earned */

export const points = style({ marginTop: "1.3rem", maxWidth: "31rem" });
globalStyle(`${points} > li`, { position: "relative", lineHeight: 1.58 });
globalStyle(`${points} > li + li`, {
  marginTop: "0.85rem",
  paddingTop: "0.85rem",
  borderTop: "1.5px dotted rgba(68, 81, 90, 0.35)",
});
export const cost = style([
  kit.note,
  {
    padding: "1.3rem 1.5rem 1.4rem",
    transform: "rotate(0.6deg)",
    marginTop: "2.9rem",
    "@media": { [media.narrow]: { marginTop: "1.9rem" } },
  },
]);
export const costTitle = style({
  fontFamily: font.voice,
  fontSize: step["2"],
  lineHeight: 1.22,
});
globalStyle(`${cost} li`, { marginTop: "0.75rem" });

export const work = style({
  gridColumn: "3 / 7",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(17rem, 100%), 1fr))",
  gap: "1.9rem 3.2cqw",
});
export const workFour = style({
  "@media": { [media.wide]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } },
});
export const workThree = style({
  "@media": { [media.wide]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" } },
});
export const workTitle = style({
  marginTop: "0.15rem",
  fontFamily: font.voice,
  fontSize: step["2"],
  lineHeight: 1.22,
});
globalStyle(`${workTitle} + p`, {
  marginTop: "0.6rem",
  fontSize: step["-1"],
  lineHeight: 1.58,
});

/* ---------------------------------------------------------------- measured */

export const fired = style({
  position: "relative",
  zIndex: 1,
  padding: "clamp(3.1rem, 6vw, 4.8rem) 0",
  boxShadow:
    "inset 0 14px 18px -16px rgba(40, 12, 4, 0.55), inset 0 -14px 18px -16px rgba(40, 12, 4, 0.45)",
});
/* The runs of the panel reach its edges, so the yarn changes color where the ground does. */
export const firedRun = style({
  top: "calc(-1 * clamp(3.1rem, 6vw, 4.8rem))",
  bottom: "calc(-1 * clamp(3.1rem, 6vw, 4.8rem))",
});
export const big = style({
  fontFamily: font.inscription,
  fontSize: `clamp(2.1rem, 4.6cqw, ${step["7"]})`,
  lineHeight: 1,
  letterSpacing: 0,
  whiteSpace: "nowrap",
});
export const bigUnit = style({
  marginLeft: "0.25rem",
  font: `italic 400 ${step["2"]}/1 ${font.voice}`,
  letterSpacing: 0,
  textTransform: "none",
});
export const bars = style({ marginTop: "0.5rem" });
export const bar = style({
  display: "grid",
  gridTemplateColumns: "8.2rem minmax(0, 1fr) 4.2rem",
  alignItems: "center",
  gap: "0.8rem",
  padding: "0.5rem 0",
  fontSize: step["-1"],
  "@media": {
    [media.narrow]: { gridTemplateColumns: "5.2rem minmax(0, 1fr) 3rem", gap: "0.6rem" },
  },
});
globalStyle(`${bar} > span:last-child`, { fontFamily: font.code, textAlign: "right" });
export const barLine = style({
  display: "block",
  height: "1rem",
  minWidth: 5,
  background: "#e2a988",
  transformOrigin: "left",
});
export const barOurs = style({ background: "#f7f0e1", height: "1.35rem" });

/* ---------------------------------------------------------------- the two ends */

export const picks = style({ marginTop: "0.3rem" });
globalStyle(`${picks} > li`, { padding: "0.62rem 0", lineHeight: 1.5 });
globalStyle(`${picks} > li + li`, { borderTop: "1.5px dotted rgba(68, 81, 90, 0.4)" });
export const pickHead = style({
  fontFamily: font.voice,
  fontSize: `clamp(1.4rem, 2.2cqw, ${step["3"]})`,
  lineHeight: 1.2,
  marginBottom: "0.5rem",
});
export const honest = style([kit.small, { marginTop: "1rem" }]);

/* ---------------------------------------------------------------- close */

export const close = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 46fr) minmax(0, 32fr)",
  gap: "2.4rem 8cqw",
  alignItems: "start",
  padding: "2.4rem 4% 0 10%",
  "@media": {
    [media.narrow]: {
      display: "block",
      padding: `2rem ${layout.edge} 0 calc(${layout.edge} + ${kit.gap} + 0.2rem)`,
    },
  },
});

/* ---------------------------------------------------------------- runs between sections */

export const spacer = style({ position: "relative", height: "clamp(2.6rem, 5cqw, 4rem)" });
export const ledgerWrap = style({ position: "relative" });
export const airy = style({ paddingTop: "4rem" });
const ply = (offset: string) =>
  style({
    left: `calc(6% ${offset})`,
    top: 0,
    bottom: 0,
    "@media": {
      [media.narrow]: {
        left: `calc(${layout.edge} + ${offset.startsWith("-") ? "0.2rem" : "1.15rem"})`,
      },
    },
  });
export const plyLeft = ply("- 0.275%");
export const plyRight = ply("+ 0.275%");
/** Both yarns end at the knot of their label. */
export const endLeft = style({
  left: "6%",
  top: 0,
  height: "1.28rem",
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.2rem)` } },
});
/* Stacked, the second yarn passes the first list on its way to its own. */
export const endRightNarrow = style({
  display: "none",
  "@media": {
    [media.narrow]: {
      display: "block",
      left: `calc(0.95rem - ${kit.gap})`,
      top: "-0.1rem",
      bottom: "-2.8rem",
    },
  },
});
export const endRight = style({
  left: "54%",
  top: 0,
  height: "1.28rem",
  "@media": { [media.narrow]: { display: "none" } },
});
globalStyle(`${close} > * + *`, { "@media": { [media.narrow]: { marginTop: "2.4rem" } } });
/* The signposts to the other comparisons wrap in rows; each is a target of its own. */
export const others = style({});
globalStyle(`${others} a`, { paddingBlock: "0.15rem" });
