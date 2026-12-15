import { createVar, globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

import * as kit from "../story/kit.css";

const { color, font, step, surface, texture, shadow, weight, caps, layout } = vars;

/** Where this framework's thread hangs, from the left edge of the page measure. */
export const at = createVar();
/** The same place as a bare number, for lengths in container units. */
export const atNumber = createVar();
/** The place on the rod itself, from 0 to 1. */
export const hereNumber = createVar();
const tight = media.tight;

/* ---------------------------------------------------------------- opening */

export const opening = style({
  position: "relative",
  maxWidth: layout.page,
  minHeight: "40rem",
  marginInline: "auto",
  containerType: "inline-size",
  "@media": { [media.narrow]: { minHeight: 0 } },
});

export const openingText = style({
  position: "relative",
  zIndex: 2,
  width: "35%",
  marginLeft: "6%",
  paddingTop: "clamp(1.8rem, 4.2vw, 3.5556rem)",
  vars: { "--title-width": "35cqw" },
  "@media": {
    [media.narrow]: {
      width: "auto",
      margin: 0,
      padding: `1.5rem ${layout.edge} 0`,
      vars: { "--title-width": `calc(100cqw - 2 * ${layout.edge})` },
    },
  },
});

/* The rod carries one thread per framework. Only this page's runs on. */
export const warps = style({
  position: "absolute",
  zIndex: 2,
  left: "45%",
  width: "52%",
  top: "clamp(1.4rem, 3.4vw, 3rem)",
  "@media": {
    [media.narrow]: {
      position: "relative",
      left: "auto",
      top: "auto",
      width: "auto",
      margin: `2.6rem ${layout.edge} 0`,
    },
  },
});
globalStyle(`${warps}::before`, {
  content: '""',
  position: "absolute",
  zIndex: 1,
  left: "-0.6rem",
  right: "-0.6rem",
  bottom: "-0.27rem",
  height: "0.54rem",
  borderRadius: 999,
  background: "linear-gradient(#b08d63, #7b5c3d 58%, #58402a)",
  boxShadow: "0 7px 10px -6px rgba(40, 26, 12, 0.6), inset 0 1px 0 rgba(255, 240, 215, 0.4)",
});
export const warpList = style({
  display: "grid",
  gridTemplateColumns: "repeat(11, minmax(0, 1fr))",
});
export const warp = style({
  position: "relative",
  display: "flex",
  justifyContent: "center",
  paddingBottom: "1.15rem",
  vars: { "--hang": "3.4rem", "--warp": "#a58a62" },
  selectors: {
    "&:nth-child(3n + 2)": { vars: { "--hang": "4.7rem" } },
    "&:nth-child(4n + 3)": { vars: { "--hang": "2.5rem" } },
    "&:nth-child(5n)": { vars: { "--hang": "5.4rem" } },
  },
});
/* The loose end below the rod, cut and frayed. */
globalStyle(`${warp}::after`, {
  content: '""',
  position: "absolute",
  left: "calc(50% - 1px)",
  top: "calc(100% - 1rem)",
  width: 2,
  height: "calc(var(--hang) + 1rem)",
  background: "linear-gradient(var(--warp) 60%, transparent)",
});
/* The loop round the rod. */
globalStyle(`${warp}::before`, {
  content: '""',
  position: "absolute",
  zIndex: 2,
  left: "calc(50% - 0.36rem)",
  bottom: "-0.6rem",
  width: "0.72rem",
  height: "1.2rem",
  border: "2.2px solid var(--warp)",
  borderRadius: "50%",
});
export const warpHere = style({ vars: { "--warp": color.clayLine } });
globalStyle(`${warpHere}::after`, {
  background: "var(--warp)",
  height: "1rem",
  // On narrow screens the thread goes straight into the label below.
  "@media": { [media.narrow]: { height: "5rem" } },
});
globalStyle(`${warp}:not(${warpHere})::after`, {
  "@media": { [media.narrow]: { height: "calc(var(--hang) * 0.6 + 1rem)" } },
});
export const warpLink = style({
  position: "relative",
  zIndex: 3,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "0.4rem",
  width: "100%",
  minHeight: 24,
  color: surface.inkSoft,
  font: `${weight.medium} max(0.68rem, 11px)/1.15 ${font.information}`,
  textAlign: "center",
  textDecoration: "none",
  ":hover": { color: color.clayDeep },
});
globalStyle(`${warpHere} ${warpLink}`, { color: surface.ink, fontWeight: weight.semibold });
export const plate = style({
  display: "grid",
  placeItems: "center",
  width: "2.1rem",
  height: "2.1rem",
  borderRadius: vars.radius.plate,
  background: color.plate,
  boxShadow: shadow.plate,
  transition: "translate 0.15s ease",
  selectors: { [`${warpLink}:hover &`]: { translate: "0 -2px" } },
  "@media": {
    [media.narrow]: {
      width: "min(1.75rem, 7.2vw)",
      height: "min(1.75rem, 7.2vw)",
      borderRadius: 6,
    },
  },
});
globalStyle(`${plate} img`, { width: "66%", height: "66%", objectFit: "contain" });
export const warpName = style({
  "@media": {
    [media.narrow]: {
      position: "absolute",
      width: 1,
      height: 1,
      overflow: "hidden",
      clipPath: "inset(50%)",
    },
    [tight]: { fontSize: "10px" },
  },
});

/* The tag the thread passes through: what the integration was checked with. */
export const label = style({
  position: "absolute",
  zIndex: 2,
  left: `clamp(45%, calc(${at} - 18%), 61%)`,
  top: "clamp(13.6rem, 18.6vw, 15.6rem)",
  width: "36%",
  padding: "2.1rem 1.6rem 1.2rem",
  borderRadius: 3,
  color: color.ink,
  background: texture.paper,
  boxShadow: shadow.card,
  "@media": {
    [tight]: {
      width: "42%",
      left: `clamp(45%, calc(${at} - 21%), 55%)`,
      padding: "2rem 1.2rem 1rem",
    },
    [media.narrow]: {
      position: "relative",
      left: "auto",
      top: "auto",
      width: "auto",
      margin: `3.9rem ${layout.edge} 0`,
      padding: "2rem 1.15rem 1rem",
    },
  },
});
/* The eyelet, with the thread drawn through it. */
export const eyelet = style({
  position: "absolute",
  left: `calc(${atNumber} * 1cqw - clamp(45cqw, ${atNumber} * 1cqw - 18cqw, 61cqw))`,
  "@media": {
    [tight]: { left: `calc(${atNumber} * 1cqw - clamp(45cqw, ${atNumber} * 1cqw - 21cqw, 55cqw))` },
    [media.narrow]: { left: `calc(${hereNumber} * (100cqw - 2 * ${layout.edge}))` },
  },
  top: "0.5rem",
  width: "0.85rem",
  height: "0.85rem",
  marginLeft: "-0.42rem",
  borderRadius: "50%",
  background: color.stone,
  boxShadow: "inset 0 1px 3px rgba(40, 26, 12, 0.5), 0 0 0 2.5px rgba(138, 106, 71, 0.55)",
  "::after": {
    content: '""',
    position: "absolute",
    left: "calc(50% - 1.2px)",
    bottom: "45%",
    width: 2.4,
    height: "0.95rem",
    background: color.clayLine,
  },
});
export const labelGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "1.15rem 1.5rem",
  "@media": { "(max-width: 24em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
export const labelKind = style([kit.eyebrow, { color: color.clayDeep }]);
export const labelValue = style({
  marginTop: "0.25rem",
  font: `${weight.semibold} ${step["0"]}/1.3 ${font.information}`,
  overflowWrap: "anywhere",
});
export const labelNote = style({
  marginTop: "0.15rem",
  fontSize: step["-1"],
  lineHeight: 1.42,
  color: color.ink2,
});
export const labelFoot = style({
  display: "flex",
  flexWrap: "wrap",
  gap: "0.1rem 1.2rem",
  marginTop: "1.1rem",
  paddingTop: "0.7rem",
  borderTop: "1.5px dotted rgba(68, 81, 90, 0.45)",
  fontSize: step["-1"],
});
globalStyle(`${labelFoot} a`, { fontFamily: font.code, fontSize: "0.92em", color: color.clayDeep });

/* From the rod into the label, which covers its lower end. */
export const dropIn = style({
  left: "50%",
  top: "calc(100% + 0.2rem)",
  height: "9rem",
  "@media": { [media.narrow]: { display: "none" } },
});
export const dropOut = style({
  left: at,
  top: "30rem",
  bottom: 0,
  "@media": { [media.narrow]: { display: "none" } },
});

/* ---------------------------------------------------------------- what has to hold */

export const turn = style({ gridColumn: "3 / 7", maxWidth: "58rem" });
export const turnHead = style({
  fontFamily: font.voice,
  fontSize: `clamp(1.4rem, 2.9cqw, ${step["4"]})`,
  lineHeight: 1.2,
  "@media": { [media.narrow]: { fontSize: "clamp(1.2rem, 5.6cqw, 1.45rem)" } },
});

export const holds = style({ marginTop: "1.5rem", maxWidth: "29rem" });
export const holdsText = style({
  marginTop: "0.35rem",
  fontSize: step["-1"],
  lineHeight: 1.55,
  color: surface.inkSoft,
});

/* The last stop shows what the visitor gets, in front of the photograph. */
export const sealed = style({ marginBottom: "-2.6rem" });
globalStyle(`${sealed} img`, { width: "100%", aspectRatio: "8 / 5", objectFit: "cover" });

export const visitorShow = style({ position: "relative" });
export const photo = style({});
globalStyle(`${photo} img`, { width: "100%", aspectRatio: "3 / 2", objectFit: "cover" });
export const visitorCard = style({
  position: "absolute",
  zIndex: 2,
  right: "-1.2rem",
  bottom: "-1.6rem",
  transform: "rotate(-1deg)",
  "@media": {
    [media.narrow]: {
      position: "relative",
      right: "auto",
      bottom: "auto",
      margin: "-2.6rem 0 0 auto",
    },
  },
});

/* ---------------------------------------------------------------- first translation */

export const bench = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.18fr) minmax(0, 1fr)",
  gap: "2rem 4cqw",
  alignItems: "start",
  counterReset: "step",
  "@media": {
    [media.narrow]: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "1.6rem" },
  },
});
export const benchEven = style({
  "@media": { [media.wide]: { marginTop: "1.7rem" } },
});
export const number = style({
  display: "inline-grid",
  placeItems: "center",
  width: "1.65rem",
  height: "1.65rem",
  marginRight: "0.6rem",
  border: `1.5px solid ${color.clayLine}`,
  borderRadius: "50%",
  font: `${weight.medium} ${step["-2"]}/1 ${font.information}`,
  color: color.clayDeep,
});
export const setupSide = style({
  gridColumn: "6 / 7",
  gridRow: 1,
  alignSelf: "end",
  "@media": { [media.narrow]: { marginTop: "1.2rem" } },
});

/* ---------------------------------------------------------------- checked */

export const checks = style({ marginTop: "1.5rem" });
export const check = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 11rem) minmax(0, 1fr)",
  gap: "0 1.2rem",
  padding: "0.7rem 0 0.75rem",
  borderBottom: "1.5px dotted rgba(68, 81, 90, 0.4)",
  "@media": { [media.narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
export const checkName = style({ font: `${weight.semibold} ${step["0"]}/1.4 ${font.information}` });
export const checkValue = style({
  font: `italic 400 ${step["1"]}/1.3 ${font.voice}`,
  color: color.greenText,
});
export const checkNote = style({
  gridColumn: 2,
  fontSize: step["-1"],
  lineHeight: 1.5,
  color: surface.inkSoft,
  "@media": { [media.narrow]: { gridColumn: 1 } },
});
export const limit = style([
  kit.note,
  {
    padding: "1.35rem 1.5rem 1.4rem",
    position: "relative",
    zIndex: 2,
    marginLeft: "9%",
    marginRight: "-3%",
    transform: "rotate(0.7deg)",
    "@media": { [media.narrow]: { marginLeft: "4%", marginRight: 0 } },
  },
]);
export const limitTitle = style({
  marginTop: "0.5rem",
  fontFamily: font.voice,
  fontSize: step["2"],
  lineHeight: 1.22,
});
globalStyle(`${limitTitle} + p`, { marginTop: "0.6rem" });

/* ---------------------------------------------------------------- one thread, four knots */

export const cloth = style({ position: "relative", paddingTop: "1.2rem" });
/* The first band starts where the text of the station ends. */
export const band = style({
  position: "relative",
  zIndex: 1,
  paddingBottom: "1.5rem",
});
export const weft = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "0 7.895% 19% 24% minmax(0, 1fr)",
  alignItems: "center",
  minHeight: "3.1rem",
  margin: "0 2.5% 0 2.5%",
  "@media": {
    [media.narrow]: {
      display: "flex",
      flexWrap: "wrap",
      gap: "0.35rem 1rem",
      margin: `0 0.4rem`,
      padding: `0.6rem 0.7rem 0.6rem calc(${layout.edge} + ${kit.gap} - 0.2rem)`,
    },
  },
});
globalStyle(`${weft}::before`, {
  content: '""',
  position: "absolute",
  zIndex: -1,
  inset: 0,
  borderRadius: 3,
  background: "#66744b",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -1px 0 rgba(0, 0, 0, 0.28)",
});
/* Plain weave: the thread goes over one band and under the next. */
export const clothRun = style({
  left: "6%",
  top: 0,
  bottom: 0,
  zIndex: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});
export const over = style({
  position: "absolute",
  zIndex: 2,
  left: "calc((6% - 2.5%) / 0.95)",
  top: -1,
  bottom: -1,
  width: 2.6,
  marginLeft: -1.3,
  background: "#eeb190",
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.2rem)` } },
});
export const knot = style({
  position: "absolute",
  zIndex: 3,
  left: "calc((6% - 2.5%) / 0.95)",
  top: "50%",
  width: 0,
  height: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.2rem)`, top: "1.55rem" } },
});
globalStyle(`${knot}::before, ${knot}::after`, {
  content: '""',
  position: "absolute",
  width: "1.4rem",
  height: 3.6,
  margin: "-1.8px 0 0 -0.7rem",
  borderRadius: 2,
  background: "#fbd3b8",
  boxShadow: "0 0 0 1.6px #26331f",
  transform: "rotate(45deg)",
});
globalStyle(`${knot}::after`, { transform: "rotate(-45deg)" });
export const weftName = style({
  gridColumn: 3,
  font: `${weight.semibold} ${step["0"]}/1.25 ${font.information}`,
  color: "#fffaf0",
});
export const address = style({
  gridColumn: 4,
  justifySelf: "start",
  padding: "0.14rem 0.65rem 0.18rem",
  borderRadius: 999,
  background: "#fdfbf5",
  color: color.ink,
  fontFamily: font.code,
  fontSize: step["-2"],
  whiteSpace: "nowrap",
});
globalStyle(`${address} b`, {
  padding: "0.02rem 0.2rem",
  borderRadius: 3,
  background: color.green,
  color: "#fff",
  fontWeight: 500,
});
export const languages = style({
  whiteSpace: "nowrap",
  gridColumn: 5,
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: "0.2rem 1.1rem",
  paddingRight: "1.2rem",
  fontSize: step["-1"],
  "@media": {
    [media.narrow]: {
      width: "100%",
      justifyContent: "flex-start",
      gap: "0.1rem 0.85rem",
      paddingRight: 0,
      fontSize: step["-2"],
    },
  },
});
export const demoLink = style({
  display: "inline-block",
  padding: "0.28rem 0",
  color: "#fffaf0",
  fontWeight: weight.medium,
  textDecorationColor: "rgba(255, 250, 240, 0.55)",
  ":hover": { color: "#fff", textDecorationColor: "currentcolor" },
});
export const weftText = style({
  display: "flex",
  justifyContent: "space-between",
  gap: "0.3rem 2rem",
  margin: "0.65rem 3.5% 0 10%",
  fontSize: step["-1"],
  lineHeight: 1.5,
  color: surface.inkSoft,
  "@media": {
    [media.narrow]: {
      display: "block",
      margin: `0.6rem ${layout.edge} 0 calc(${layout.edge} + ${kit.gap} + 0.2rem)`,
    },
  },
});
globalStyle(`${weftText} > p:first-child`, { maxWidth: "36rem" });
globalStyle(`${weftText} > p + p`, { "@media": { [media.narrow]: { marginTop: "0.3rem" } } });
globalStyle(`${weftText} a`, { whiteSpace: "nowrap" });

export const finish = style({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 46fr) minmax(0, 30fr)",
  gap: "2.4rem 8cqw",
  alignItems: "start",
  padding: "2.6rem 4% 0 10%",
  "@media": {
    [media.narrow]: {
      display: "block",
      padding: `1.6rem ${layout.edge} 0 calc(${layout.edge} + ${kit.gap} + 0.2rem)`,
    },
  },
});
export const finishRun = style({
  left: "6%",
  top: 0,
  height: "calc(var(--finish, 8rem))",
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});
export const finishTie = style({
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
export const neighbours = style({
  "@media": { [media.narrow]: { marginTop: "2.4rem" } },
});
globalStyle(`${neighbours} li`, { paddingBlock: "0.24rem" });
export const neighboursHead = style([
  kit.eyebrow,
  { marginBottom: "0.5rem", letterSpacing: caps.label },
]);
export const short = style({ height: "clamp(3rem, 5cqw, 4.4rem)" });
export const beforeGreen = style({ position: "relative", height: "8.6rem" });
export const beforeGreenRun = style({
  left: "6%",
  top: 0,
  bottom: 0,
  "@media": { [media.narrow]: { left: `calc(${layout.edge} + 0.6rem)` } },
});

/* A place with no file of its own: the text takes the width beside the thread. */
export const textOnly = style({
  position: "relative",
  zIndex: 2,
  gridColumn: "3 / 4",
  gridRow: 1,
  selectors: { [`${kit.stationRight} > &`]: { gridColumn: "6 / 7" } },
});
