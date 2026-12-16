import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "kerameikos/ui";

/* The framework hub: the verified matrix and one entry per framework. */

const { font, step, surface, weight, caps } = vars;

export const matrix = style({ minWidth: "46rem" });
globalStyle(`${matrix} tbody th`, { whiteSpace: "nowrap" });

export const rendering = style({
  display: "inline-block",
  marginTop: "0.3rem",
  padding: "0 0.4rem",
  border: `1px solid ${surface.rule}`,
  borderRadius: vars.radius.chip,
  font: `${weight.medium} ${step["-2"]}/1.5 ${font.information}`,
  letterSpacing: caps.label,
  textDecoration: "none",
  cursor: "help",
});

export const status = style({
  display: "flex",
  alignItems: "center",
  gap: "0.45rem",
  font: `${weight.medium} ${step["-2"]}/1.3 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  color: surface.inkSoft,
});
export const dot = style({
  width: "0.55rem",
  height: "0.55rem",
  borderRadius: "50%",
  background: surface.line,
  flexShrink: 0,
});
export const dotPending = style([
  dot,
  { background: "none", border: `1.5px solid ${surface.inkSoft}` },
]);

export const languages = style({
  display: "flex",
  flexWrap: "wrap",
  gap: "0.15rem 0.2rem",
  marginTop: "0.35rem",
  fontFamily: font.code,
  fontSize: step["-1"],
});
globalStyle(`${languages} a`, {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "1.75rem",
  minHeight: "1.75rem",
  color: surface.link,
  textDecoration: "underline",
  textDecorationColor: "transparent",
  textUnderlineOffset: "0.2em",
});
globalStyle(`${languages} a:hover`, { textDecorationColor: "currentColor" });

export const legend = style({
  marginTop: "0.9rem",
  fontSize: step["-1"],
  lineHeight: 1.55,
  color: surface.inkSoft,
  maxWidth: "46rem",
});
globalStyle(`${legend} + ${legend}`, { marginTop: "0.25rem" });

export const panelName = style({
  font: `400 ${step["1"]}/1.3 ${font.voice}`,
});
globalStyle(`${panelName} a`, { color: "inherit", textDecoration: "none" });
globalStyle(`${panelName} a:hover`, { color: surface.linkHover });

export const demos = style({
  display: "flex",
  flexWrap: "wrap",
  gap: "0.2rem 1rem",
  fontSize: step["-1"],
});
globalStyle(`${demos} a`, { color: surface.link });
globalStyle(`${demos} a:hover`, { color: surface.linkHover });
export const pending = style({ color: surface.inkSoft });
