import { globalStyle } from "@vanilla-extract/css";

import { root } from "./storyline.css";

/*
 * The launch film on the home page: a still in the wooden frame the page's tablets have, its
 * words beside it, and the dialog the player opens in. Scoped like the storyline's own rules.
 */
const NARROW = "(max-width: 59.9375em)";

/* The quiet link at the top, under the facts */
globalStyle(`${root} .filmlink`, { margin: "0.35rem 0 0", fontSize: "var(--step--1)" });
globalStyle(`${root} .filmlink a`, {
  display: "inline-block",
  padding: "0.2rem 0",
  color: "var(--clay-deep)",
  fontWeight: "500",
  textDecorationLine: "underline",
  textDecorationColor: "rgba(138, 61, 34, 0.38)",
  textDecorationThickness: "1.5px",
  textUnderlineOffset: "0.24em",
});
globalStyle(`${root} .filmlink a:hover`, {
  color: "var(--ink)",
  textDecorationColor: "currentColor",
});

/* Stop XII */
globalStyle(`${root} .film`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 8",
  gridRow: "2",
  display: "grid",
  gridTemplateColumns: "minmax(0, 48cqw) minmax(0, 1fr)",
  columnGap: "4cqw",
  alignItems: "end",
  margin: "0",
  paddingRight: "4cqw",
  "@media": {
    [NARROW]: { display: "block", margin: "2.6rem 0 0", padding: "0" },
  },
});
globalStyle(`${root} .film__frame`, {
  position: "relative",
  display: "block",
  border: "9px solid var(--wood)",
  borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
  borderRadius: "3px",
  background: "var(--stone)",
  boxShadow: "0 16px 26px -20px rgba(40, 26, 12, 0.7)",
});
globalStyle(`${root} .film__still`, {
  transform: "rotate(-0.6deg)",
  "@media": { [NARROW]: { transform: "none", borderWidth: "7px" } },
});
globalStyle(`${root} .film__still img`, { width: "100%" });
globalStyle(`${root} .film__play`, {
  position: "absolute",
  left: "0",
  bottom: "0",
  padding: "0.7rem 1.1rem 0.74rem 2.5rem",
  background: "var(--clay-tex), var(--clay)",
  color: "#fff8ef",
  font: "600 var(--step-0)/1.2 var(--sans)",
});
globalStyle(`${root} .film__play::before`, {
  content: '""',
  position: "absolute",
  left: "1.1rem",
  top: "50%",
  width: "0.72rem",
  height: "0.9rem",
  marginTop: "-0.45rem",
  background: "currentColor",
  clipPath: "polygon(0 0, 100% 50%, 0 100%)",
});
globalStyle(`${root} .film__still:hover .film__play`, {
  background: "var(--clay-tex-deep), var(--clay-deep)",
});
globalStyle(`${root} .film__text`, {
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  "@media": { [NARROW]: { marginTop: "1.1rem" } },
});
globalStyle(`${root} .film__say`, {
  margin: "0 0 0.5rem",
  font: "italic 400 calc(var(--step-1) * 1.04)/1.38 var(--voice)",
  fontSynthesis: "none",
});
globalStyle(`${root} .film__notes summary`, {
  display: "list-item",
  padding: "0.35rem 0",
  cursor: "pointer",
  fontWeight: "500",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .film__said`, {
  maxHeight: "15rem",
  overflowY: "auto",
  paddingRight: "0.8rem",
});
globalStyle(`${root} .film__said p`, { margin: "0 0 0.6em" });
globalStyle(`${root} .film__credits`, { color: "var(--ink-2)" });

/* The dialog */
globalStyle(`${root} .filmbox`, {
  width: "min(76rem, calc(100vw - 2rem), (100dvh - 9rem) * 16 / 9)",
  maxWidth: "none",
  maxHeight: "none",
  margin: "auto",
  padding: "0",
  border: "0",
  overflow: "visible",
  background: "none",
  color: "#f8f4e6",
  fontSize: "var(--step--1)",
});
globalStyle(`${root} .filmbox::backdrop`, { background: "rgba(33, 44, 28, 0.94)" });
globalStyle(`${root} .filmbox__bar`, { margin: "0 0 0.5rem", textAlign: "right" });
globalStyle(`${root} .filmbox__bar button`, {
  minHeight: "2.75rem",
  padding: "0 0.2rem",
  border: "0",
  background: "none",
  color: "inherit",
  cursor: "pointer",
  font: "500 var(--step-0)/1.2 var(--sans)",
  textDecoration: "underline",
  textDecorationThickness: "1.5px",
  textUnderlineOffset: "0.24em",
});
globalStyle(`${root} .filmbox :focus-visible`, { outlineColor: "var(--clay-light)" });
globalStyle(`${root} .filmbox__frame`, {
  aspectRatio: "16 / 9",
  boxSizing: "content-box",
  margin: "0 -9px",
  background: "var(--wax)",
});
globalStyle(`${root} .filmbox__frame iframe`, {
  display: "block",
  width: "100%",
  height: "100%",
  border: "0",
});
globalStyle(`${root} .filmbox .film__notes`, { marginTop: "0.5rem" });
globalStyle(`${root} .filmbox .film__notes summary`, { color: "#f9cbb0" });
globalStyle(`${root} .filmbox .film__said`, { maxHeight: "30vh" });
globalStyle(`${root} .filmbox .film__credits`, { color: "var(--green-light)" });
