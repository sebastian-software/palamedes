import { globalStyle } from "@vanilla-extract/css";

import { root } from "./storyline.css";

/*
 * The launch film on the home page: a still in the wooden frame the page's tablets have, its
 * words beside it, and the dialog the player opens in. Scoped like the storyline's own rules.
 */
const NARROW = "(max-width: 59.9375em)";

/* At the top: a play mark under the actions, and the opening photograph as the poster */
globalStyle(`${root} .filmlink`, {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: "0.9rem",
  rowGap: "0.25rem",
  margin: "1.15rem 0 0",
});
globalStyle(`${root} .filmlink a`, {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.7rem",
  minHeight: "2.75rem",
  color: "var(--ink)",
  textDecoration: "none",
});
globalStyle(`${root} .filmlink__disc, ${root} .photoplay__disc`, {
  position: "relative",
  flex: "none",
  width: "2.6rem",
  height: "2.6rem",
  borderRadius: "50%",
  background: "var(--clay-tex), var(--clay)",
  boxShadow: "0 6px 14px -8px rgba(40, 26, 12, 0.8)",
  transition: "transform 160ms ease, background 160ms ease",
});
globalStyle(`${root} .filmlink__disc::before, ${root} .photoplay__disc::before`, {
  content: '""',
  position: "absolute",
  left: "54%",
  top: "50%",
  width: "0.78rem",
  height: "0.95rem",
  translate: "-50% -50%",
  background: "#fff8ef",
  clipPath: "polygon(0 0, 100% 50%, 0 100%)",
});
globalStyle(`${root} .filmlink__say`, {
  font: "600 var(--step-0)/1.2 var(--sans)",
  textDecorationLine: "underline",
  textDecorationColor: "rgba(138, 61, 34, 0.38)",
  textDecorationThickness: "1.5px",
  textUnderlineOffset: "0.28em",
});
globalStyle(`${root} .filmlink__time`, {
  display: "inline-block",
  marginLeft: "0.35rem",
  color: "var(--clay-deep)",
  fontVariantNumeric: "tabular-nums",
});
globalStyle(`${root} .filmlink__note`, { fontSize: "var(--step--1)", color: "var(--ink-2)" });
globalStyle(
  `${root} .filmlink a:hover .filmlink__disc, ${root} .photoplay:hover .photoplay__disc`,
  {
    background: "var(--clay-tex-deep), var(--clay-deep)",
    transform: "scale(1.06)",
  },
);
globalStyle(`${root} .filmlink a:hover .filmlink__say`, { textDecorationColor: "currentColor" });
globalStyle(`${root} .filmlink + .fineprint`, { marginTop: "0.6rem" });

/* The photo link covers the photograph; its label sits in the open sky above the wetland. */
globalStyle(`${root} .photoplay`, {
  position: "absolute",
  inset: "0",
  zIndex: "2",
  display: "block",
  color: "#fff8ef",
  textDecoration: "none",
});
globalStyle(`${root} .photoplay__label`, {
  position: "absolute",
  right: "clamp(1rem, 5%, 3rem)",
  top: "36%",
  display: "inline-flex",
  alignItems: "center",
  gap: "0.9rem",
  padding: "0.5rem 1.5rem 0.5rem 0.5rem",
  borderRadius: "999px",
  background: "rgba(33, 28, 20, 0.58)",
  backdropFilter: "blur(6px)",
  font: "600 var(--step-1)/1.2 var(--sans)",
  boxShadow: "0 10px 24px -14px rgba(20, 14, 8, 0.9)",
  "@media": {
    "(prefers-reduced-transparency: reduce)": {
      background: "rgb(46, 38, 28)",
      backdropFilter: "none",
    },
  },
});
globalStyle(`${root} .photoplay__label`, {
  "@media": {
    [NARROW]: {
      top: "auto",
      right: "0.9rem",
      bottom: "0.9rem",
      gap: "0.7rem",
      padding: "0.4rem 1.1rem 0.4rem 0.4rem",
      fontSize: "var(--step-0)",
    },
  },
});
globalStyle(`${root} .photoplay__disc`, {
  width: "3.4rem",
  height: "3.4rem",
  "@media": { [NARROW]: { width: "2.75rem", height: "2.75rem" } },
});
globalStyle(`${root} .photoplay__disc::before`, { width: "1rem", height: "1.2rem" });
globalStyle(`${root} .photoplay:hover .photoplay__label`, { background: "rgba(33, 28, 20, 0.74)" });
globalStyle(`${root} .photoplay:focus-visible`, { outlineOffset: "-6px" });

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
