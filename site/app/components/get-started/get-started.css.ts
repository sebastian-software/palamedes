import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/* The setup page: the loop, the stack picker, and the numbered steps of each stack. */

const { color, font, step, surface, weight, caps } = vars;

/* ---------------------------------------------------------------- loop */

export const loop = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.6rem",
});
export const stage = style({
  padding: "0.5rem 0.95rem 0.55rem",
  background: vars.texture.paper,
  boxShadow: vars.shadow.paper,
  font: `${weight.medium} ${step["-1"]}/1.2 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
});
export const repeat = style([
  stage,
  { background: "none", boxShadow: `inset 0 0 0 1.5px ${surface.line}`, color: color.clayDeep },
]);
export const arrow = style({ color: surface.inkSoft });

/* ---------------------------------------------------------------- tabs */

export const tabs = style({
  display: "flex",
  flexWrap: "wrap",
  gap: "0.5rem",
});
export const tab = style({
  minHeight: 44,
  padding: "0.55rem 1.1rem",
  border: `1.5px solid ${surface.rule}`,
  borderRadius: vars.radius.hair,
  background: "none",
  color: surface.ink,
  font: `${weight.semibold} ${step["-1"]}/1.2 ${font.information}`,
  cursor: "pointer",
  ":hover": { borderColor: surface.line },
  ":focus-visible": { outline: `3px solid ${surface.focus}`, outlineOffset: 3 },
  selectors: {
    '&[aria-selected="true"]': {
      background: vars.texture.clay,
      borderColor: color.clay,
      color: "#fff8ef",
    },
  },
});
export const panel = style({ marginTop: "1.6rem" });
globalStyle(`${panel}:focus-visible`, {
  outline: `3px solid ${surface.focus}`,
  outlineOffset: 6,
});

/* ---------------------------------------------------------------- steps */

export const steps = style({ counterReset: "none" });
export const stepItem = style({
  display: "grid",
  gridTemplateColumns: "3rem minmax(0, 1fr)",
  gap: "0 1.2rem",
  padding: "1.1rem 0 1.3rem",
  borderBottom: "1.5px dotted rgba(68, 81, 90, 0.4)",
  "@media": { [media.narrow]: { gridTemplateColumns: "2.4rem minmax(0, 1fr)", gap: "0 0.8rem" } },
});
globalStyle(`${stepItem}:first-child`, { borderTop: `1.5px solid ${surface.rule}` });
export const stepNumber = style({
  font: `400 ${step["2"]}/1.15 ${font.voice}`,
  fontVariantNumeric: "tabular-nums",
  color: surface.accent,
});
export const stepBody = style({ minWidth: 0, maxWidth: "46rem" });
globalStyle(`${stepBody} > * + *`, { marginTop: "0.7rem" });
export const stepTitle = style({
  font: `400 ${step["1"]}/1.3 ${font.voice}`,
});
export const stepAside = style([{ fontSize: step["-1"], lineHeight: 1.5, color: surface.inkSoft }]);
export const guide = style({ marginTop: "1.2rem" });
