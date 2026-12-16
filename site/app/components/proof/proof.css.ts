import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/* The proof page: what was measured, what is checked, and where the decisions are written. */

const { color, font, step, surface, weight, caps } = vars;

const dotted = "1.5px dotted rgba(68, 81, 90, 0.4)";

/* ---------------------------------------------------------------- checks */

export const checks = style({ marginTop: "0.4rem" });
export const check = style({
  display: "grid",
  gridTemplateColumns: "3.4rem minmax(0, 1fr)",
  alignItems: "baseline",
  gap: "0.9rem",
  padding: "0.55rem 0",
  selectors: { "& + &": { borderTop: "1.5px dotted rgba(68, 81, 90, 0.4)" } },
});
export const checkValue = style({
  font: `400 ${step["4"]}/1 ${font.voice}`,
  fontVariantNumeric: "tabular-nums",
  color: color.clayDeep,
});
export const checkLabel = style({ fontSize: step["-1"], lineHeight: 1.45 });

/* ---------------------------------------------------------------- copy */

export const copy = style({ maxWidth: "30rem" });
export const copyLabel = style([
  {
    font: `${weight.medium} ${step["-2"]}/1.3 ${font.information}`,
    letterSpacing: caps.label,
    textTransform: "uppercase",
    color: surface.label,
  },
]);
export const copyRow = style({
  display: "flex",
  alignItems: "stretch",
  marginTop: "0.45rem",
  background: vars.texture.wax,
  border: "6px solid",
  borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
  borderRadius: vars.radius.chip,
});
export const copyCode = style({
  flexGrow: 1,
  minWidth: 0,
  padding: "0.7rem 0.9rem",
  font: `400 ${step["-1"]}/1.5 ${font.code}`,
  color: color.waxInk,
  overflowWrap: "anywhere",
});
export const copyButton = style({
  flexShrink: 0,
  minHeight: 44,
  padding: "0 0.95rem",
  border: 0,
  borderLeft: "1px solid rgba(255, 255, 255, 0.16)",
  background: "rgba(255, 255, 255, 0.06)",
  color: color.waxInk,
  font: `${weight.medium} ${step["-2"]}/1 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  cursor: "pointer",
  ":hover": { background: "rgba(255, 255, 255, 0.14)" },
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 2 },
});

/* ---------------------------------------------------------------- benchmarks */

export const corpus = style({ minWidth: "40rem" });
export const environment = style({
  font: `400 ${step["-2"]}/1.5 ${font.code}`,
  color: surface.inkSoft,
});

export const frameworks = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "1.6rem",
  "@media": { [media.narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
export const frameworkTile = style({
  minWidth: 0,
  padding: "1rem 1.1rem 1.1rem",
  background: vars.texture.paper,
  boxShadow: vars.shadow.paper,
});
export const frameworkName = style({
  marginBottom: "0.6rem",
  font: `400 ${step["3"]}/1.2 ${font.voice}`,
});
export const median = style({ whiteSpace: "nowrap" });

export const more = style({ marginTop: "0.9rem", borderTop: dotted });
globalStyle(`${more} > summary`, {
  padding: "0.7rem 0 0.2rem",
  minHeight: 44,
  cursor: "pointer",
  font: `${weight.semibold} ${step["-1"]}/1.4 ${font.information}`,
});
globalStyle(`${more} > summary:focus-visible`, {
  outline: `3px solid ${surface.focus}`,
  outlineOffset: 2,
});

export const receipt = style({
  marginTop: "1.6rem",
  maxWidth: "48rem",
  borderTop: `1.5px solid ${surface.rule}`,
  borderBottom: dotted,
});
globalStyle(`${receipt} > summary`, {
  padding: "0.85rem 0",
  minHeight: 44,
  cursor: "pointer",
  font: `400 ${step["1"]}/1.35 ${font.voice}`,
});
globalStyle(`${receipt} > summary:focus-visible`, {
  outline: `3px solid ${surface.focus}`,
  outlineOffset: 2,
});
globalStyle(`${receipt} > :not(summary)`, { marginBottom: "1rem" });

export const rerun = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "end",
  gap: "1.2rem 2rem",
});

/* ---------------------------------------------------------------- screenshots */

export const shots = style({
  display: "flex",
  gap: "1.2rem",
  overflowX: "auto",
  paddingBottom: "0.8rem",
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 3 },
});
export const shot = style({
  flexShrink: 0,
  width: "17rem",
  margin: 0,
  background: "#fdfbf5",
  borderRadius: 10,
  boxShadow: "0 18px 28px -20px rgba(30, 18, 8, 0.6)",
  overflow: "hidden",
});
export const shotBar = style({
  display: "flex",
  alignItems: "center",
  gap: "0.3rem",
  padding: "0.45rem 0.7rem",
  borderBottom: `1px solid ${surface.rule}`,
  font: `400 ${step["-2"]}/1.2 ${font.code}`,
  color: color.ink2,
  whiteSpace: "nowrap",
  overflow: "hidden",
});
export const shotDot = style({
  width: 7,
  height: 7,
  borderRadius: "50%",
  background: "rgba(68, 81, 90, 0.25)",
  flexShrink: 0,
});
export const shotCaption = style({
  padding: "0.45rem 0.7rem",
  borderTop: `1px solid ${surface.rule}`,
  font: `400 ${step["-2"]}/1.3 ${font.code}`,
  color: color.ink2,
});

/* ---------------------------------------------------------------- decisions */

export const decisions = style({ maxWidth: "52rem" });
export const decisionRow = style({
  display: "grid",
  gridTemplateColumns: "3.6rem minmax(0, 1fr) 6.5rem",
  alignItems: "baseline",
  gap: "0.9rem",
  padding: "0.55rem 0",
  borderBottom: dotted,
  "@media": { [media.narrow]: { gridTemplateColumns: "3rem minmax(0, 1fr)" } },
});
export const decisionHead = style([
  decisionRow,
  {
    borderBottom: `1.5px solid ${surface.rule}`,
    font: `${weight.medium} ${step["-2"]}/1.3 ${font.information}`,
    letterSpacing: caps.label,
    textTransform: "uppercase",
    color: surface.label,
  },
]);
export const decisionNumber = style({
  font: `400 ${step["-1"]}/1.2 ${font.code}`,
  color: color.clayDeep,
});
export const decisionStatus = style({
  font: `${weight.medium} ${step["-2"]}/1.2 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  color: surface.inkSoft,
  "@media": { [media.narrow]: { display: "none" } },
});
globalStyle(`${decisionRow} a`, { color: surface.ink, textDecoration: "none" });
globalStyle(`${decisionRow} a:hover`, { color: surface.linkHover, textDecoration: "underline" });
