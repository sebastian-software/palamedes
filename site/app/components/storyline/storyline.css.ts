import { globalKeyframes, globalStyle, style } from "@vanilla-extract/css";
import { vars } from "kerameikos/ui";

/*
 * The home page, ported from the approved draft's stylesheet. The draft's rules keep their
 * class names and their order, scoped under \`root\`, so the page's scripts find the same
 * elements. The draft's colors, steps, and type roles are the family tokens under the
 * names the rules use.
 */
export const root = style({
  vars: {
    "--stone": vars.color.stone,
    "--stone-light": vars.color.stoneLight,
    "--ink": vars.color.ink,
    "--ink-2": vars.color.ink2,
    "--clay": vars.color.clay,
    "--clay-line": vars.color.clayLine,
    "--clay-deep": vars.color.clayDeep,
    "--clay-wash": vars.color.clayWash,
    "--clay-light": vars.color.clayLight,
    "--green": vars.color.green,
    "--green-text": vars.color.greenText,
    "--green-deep": vars.color.greenDeep,
    "--green-darker": vars.color.greenDarker,
    "--green-light": vars.color.greenLight,
    "--sage": vars.color.sage,
    "--sage-light": vars.color.sageLight,
    "--wax": vars.color.wax,
    "--wax-ink": vars.color.waxInk,
    "--wax-dim": vars.color.waxDim,
    "--wood": vars.color.wood,
    "--blue": vars.color.blue,
    "--step--2": vars.step["-2"],
    "--step--1": vars.step["-1"],
    "--step-0": vars.step["0"],
    "--step-1": vars.step["1"],
    "--step-2": vars.step["2"],
    "--step-3": vars.step["3"],
    "--step-4": vars.step["4"],
    "--step-5": vars.step["5"],
    "--step-6": vars.step["6"],
    "--step-7": vars.step["7"],
    "--step-8": vars.step["8"],
    "--step-9": vars.step["9"],
    "--display": vars.font.inscription,
    "--voice": vars.font.voice,
    "--sans": vars.font.information,
    "--mono": vars.font.code,
    "--edge": vars.layout.edge,
    "--line": "var(--clay-line)",
    "--stone-tex": 'url("/storyline/kalkstein.jpg") 0 0 / 34rem',
    "--clay-tex":
      'linear-gradient(rgba(146, 60, 30, 0.68), rgba(146, 60, 30, 0.68)), url("/storyline/ton.jpg") 0 0 / 22rem',
    "--clay-tex-deep":
      'linear-gradient(rgba(112, 46, 24, 0.68), rgba(112, 46, 24, 0.68)), url("/storyline/ton.jpg") 0 0 / 22rem',
    "--wax-tex":
      'linear-gradient(rgba(47, 38, 32, 0.3), rgba(47, 38, 32, 0.3)), url("/storyline/wachs.jpg") 0 0 / 26rem',
    "--green-tex":
      'linear-gradient(rgba(44, 58, 37, 0.74), rgba(44, 58, 37, 0.74)), url("/storyline/gruen.jpg") 0 0 / 20rem',
    "--paper-tex":
      'linear-gradient(rgba(250, 246, 238, 0.5), rgba(250, 246, 238, 0.5)), url("/storyline/papyrus.jpg") 0 0 / 28rem',
    "--note-tex":
      'linear-gradient(rgba(247, 234, 208, 0.62), rgba(247, 234, 208, 0.62)), url("/storyline/papyrus.jpg") 0 0 / 28rem',
    "--rail-img":
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='260' viewBox='0 0 14 260'%3E%3Cpath d='M7 0C8.7 44 5.3 86 7 130s-1.700 86 0 130' fill='none' stroke='%23b5522e' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E\")",
    "--rail-img-light":
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='260' viewBox='0 0 14 260'%3E%3Cpath d='M7 0C8.7 44 5.3 86 7 130s-1.700 86 0 130' fill='none' stroke='%23f3b793' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E\")",
  },
});

globalKeyframes("race-run", { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } });

globalKeyframes("thread-pull", {
  from: { transform: "translateY(-100%)" },
  to: { transform: "translateY(0)" },
});

globalKeyframes("thread-hold", {
  from: { transform: "translateY(100%)" },
  to: { transform: "translateY(0)" },
});

globalStyle(`${root} *, ${root} *::before, ${root} *::after`, { boxSizing: "border-box" });
globalStyle(`${root} [hidden]`, { display: "none !important" });
globalStyle(`${root} img`, { maxWidth: "100%", height: "auto", display: "block" });
globalStyle(`${root} a`, {
  color: "inherit",
  textUnderlineOffset: "0.2em",
  textDecorationThickness: "1px",
});
globalStyle(`${root} a:hover`, { color: "var(--clay-deep)" });
globalStyle(`${root} :focus-visible`, { outline: "3px solid var(--blue)", outlineOffset: "3px" });
globalStyle(`${root} code, ${root} pre`, { fontFamily: "var(--mono)" });
globalStyle(`${root} p code, ${root} li code, ${root} dd code, ${root} figcaption code`, {
  fontSize: "0.88em",
});
globalStyle(
  `${root} :where(p, li, dd, summary) code:not(.tag code, .cmd code, .cmds code, .urllist code, .checks dt code, .seg code)`,
  {
    padding: "0.1em 0.35em",
    border: "1px solid rgba(47, 38, 32, 0.24)",
    borderRadius: "3px",
    background: "rgba(47, 38, 32, 0.075)",
    color: "#2a1e16",
    fontSize: "0.86em",
    whiteSpace: "nowrap",
  },
);
globalStyle(`${root} .fired :where(p, li, dd) code:not(.tag code, .seg code)`, {
  background: "rgba(43, 14, 4, 0.34)",
  borderColor: "rgba(255, 236, 220, 0.36)",
  color: "#fff5ea",
});
globalStyle(`${root} :is(.arrival, .close) :where(p, li, dd) code:not(.tag code, .urllist code)`, {
  background: "rgba(10, 18, 8, 0.36)",
  borderColor: "rgba(200, 212, 162, 0.42)",
  color: "#f8f4e6",
});
globalStyle(`${root} :is(.note, .bubble) :where(p) code:not(.tag code)`, {
  background: "rgba(47, 38, 32, 0.09)",
  borderColor: "rgba(47, 38, 32, 0.28)",
  color: "#2a1e16",
  whiteSpace: "normal",
  overflowWrap: "anywhere",
});
globalStyle(`${root} b, ${root} strong`, { fontWeight: "600" });
globalStyle(`${root} h1, ${root} h2, ${root} h3`, {
  fontFamily: "var(--sans)",
  fontWeight: "400",
  margin: "0",
  textWrap: "balance",
});
globalStyle(`${root} h2`, { fontSize: "clamp(1.4rem, 2.6cqw, var(--step-4))" });
globalStyle(`${root} p`, { textWrap: "pretty", margin: "0 0 1em" });
globalStyle(`${root} .sr`, {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .num`, { fontVariantNumeric: "tabular-nums lining-nums" });
/* Header */
/* Buttons */
globalStyle(`${root} .actions`, {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.5333rem 1.2444rem",
  alignItems: "center",
  margin: "1.7778rem 0 0",
});
globalStyle(`${root} .btn`, {
  display: "inline-block",
  padding: "0.8rem 1.3333rem 0.8444rem",
  background: "var(--clay-tex), var(--clay)",
  color: "#fff8ef",
  font: "600 var(--step-0)/1.2 var(--sans)",
  textDecoration: "none",
  borderRadius: "2px",
});
globalStyle(`${root} .btn:hover`, {
  background: "var(--clay-tex-deep), var(--clay-deep)",
  color: "#fff8ef",
});
globalStyle(`${root} .btn--quiet`, {
  background: "none",
  color: "var(--ink)",
  paddingInline: "0.0889rem",
  borderBottom: "2px solid var(--clay-line)",
  borderRadius: "0",
});
globalStyle(`${root} .btn--quiet:hover`, { background: "none", color: "var(--clay-deep)" });
globalStyle(`${root} .eyebrow`, {
  margin: "0 0 1.2444rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .eyebrow--green`, { color: "var(--green-text)" });
/* Opening */
globalStyle(`${root} .opening`, {
  position: "relative",
  maxWidth: "77.7778rem",
  marginInline: "auto",
  minHeight: "calc(var(--photo-h) + 12rem)",
  vars: { "--photo-h": "clamp(24rem, 45vw, 35.5556rem)" },
});
globalStyle(`${root} .opening__text`, {
  position: "relative",
  zIndex: "2",
  width: "39%",
  marginLeft: "6%",
  paddingTop: "clamp(1.3333rem, 4.2vw, 3.5556rem)",
});
globalStyle(`${root} h1`, { fontSize: "min(var(--step-5), 3.6vw)", fontWeight: "400" });
globalStyle(`${root} h1 em`, { display: "block", color: "var(--clay)" });
globalStyle(`${root} .lede`, {
  margin: "1.6rem 0 0",
  fontSize: "var(--step-1)",
  lineHeight: "1.55",
  maxWidth: "26.6667rem",
});
globalStyle(`${root} .fineprint`, {
  marginTop: "1.2444rem",
  fontSize: "var(--step--1)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .opening__photo`, {
  position: "absolute",
  zIndex: "1",
  top: "0",
  left: "46%",
  right: "calc((100% - 100vw) / 2)",
  height: "var(--photo-h)",
  margin: "0",
});
globalStyle(`${root} .opening__photo img`, {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  objectPosition: "38% 45%",
});
globalStyle(`${root} .opening__photo`, { "@media": { "(max-width: 87.5em)": { right: "0" } } });
globalStyle(`${root} .slip`, {
  position: "absolute",
  zIndex: "3",
  left: "60%",
  top: "calc(var(--photo-h) - 4.4444rem)",
  width: "min(30.2222rem, 44%)",
  transform: "translateX(-50%) rotate(-1.3deg)",
  padding: "1.1111rem 1.4222rem 1.0667rem",
  background: "var(--paper-tex), var(--stone-light)",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.18), 0 18px 30px -20px rgba(40, 26, 12, 0.55)",
});
globalStyle(`${root} .slip__label`, {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.8889rem",
  margin: "0 0 0.4444rem",
  font: "500 var(--step--2)/1.2 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .slip__label span:last-child`, { color: "var(--ink-2)" });
globalStyle(`${root} .slip__sentence`, {
  margin: "0",
  minHeight: "1.25em",
  font: "italic 400 clamp(1.3rem, 2.35vw, var(--step-3))/1.2 var(--voice)",
  letterSpacing: "-0.01em",
  transition: "opacity 0.35s ease",
});
globalStyle(`${root} .slip__stroke`, {
  display: "block",
  width: "92%",
  height: "0.6667rem",
  margin: "0.1333rem 0 0.7111rem",
  overflow: "visible",
});
globalStyle(`${root} .slip__stroke path`, {
  fill: "none",
  stroke: "var(--clay-line)",
  strokeWidth: "2.4",
  strokeLinecap: "round",
});
globalStyle(`${root} .slip__all`, {
  listStyle: "none",
  margin: "0",
  padding: "0 2.8444rem 0 0",
  display: "flex",
  flexWrap: "wrap",
  gap: "0.1333rem 1.1556rem",
  fontSize: "var(--step--1)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .slip__all li`, { whiteSpace: "nowrap" });
globalStyle(`${root} .slip__all span`, {
  display: "inline-block",
  minWidth: "1.3333rem",
  font: "500 var(--step--2) var(--mono)",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .slip__all li.is-on`, { color: "var(--ink)", fontWeight: "400" });
globalStyle(`${root} .slip__pause`, {
  position: "absolute",
  right: "0.6222rem",
  bottom: "0.5333rem",
  padding: "0.1333rem 0.4444rem",
  cursor: "pointer",
  font: "500 var(--step--2) var(--sans)",
  color: "var(--ink-2)",
  background: "none",
  border: "0",
  textDecoration: "underline",
  textUnderlineOffset: "0.2em",
});
globalStyle(`${root} .opening__drop`, {
  position: "absolute",
  zIndex: "0",
  left: "60%",
  bottom: "0",
  top: "calc(var(--photo-h) + 0.8889rem)",
  width: "14px",
  marginLeft: "-7px",
  background: "var(--rail-img) repeat-y center top",
});
/* Journey scaffolding */
globalStyle(`${root} .journey`, {
  position: "relative",
  zIndex: "2",
  maxWidth: "77.7778rem",
  marginInline: "auto",
  containerType: "inline-size",
  vars: { "--gap": "4cqw" },
});
globalStyle(`${root} .bridge`, {
  position: "relative",
  height: "clamp(10.2222rem, 17cqw, 12.8889rem)",
});
globalStyle(`${root} .rail`, { overflow: "clip", pointerEvents: "none" });
globalStyle(`${root} .rail > i`, {
  position: "absolute",
  inset: "0",
  background: "var(--rail-img) repeat-y center top",
});
globalStyle(`${root} .bridge__draw`, { position: "absolute", inset: "0", overflow: "clip" });
globalStyle(`${root} .bridge__line`, {
  position: "absolute",
  inset: "0",
  width: "100%",
  height: "100%",
  overflow: "visible",
});
/* The yarn runs on until it is under the label. */
globalStyle(
  `${root} .bridge--opening .bridge__draw, ${root} .bridge__draw--wide, ${root} .bridge__draw--narrow`,
  { bottom: "-1rem" },
);
/* and into the green section it starts at the shore */
globalStyle(`${root} .bridge__draw--ashore`, { top: "-22%" });
globalStyle(`${root} .bridge__draw--narrow, ${root} .stop__yarn`, { display: "none" });
globalStyle(`${root} .bridge__line path`, {
  fill: "none",
  stroke: "var(--line)",
  strokeWidth: "2.2",
  strokeLinecap: "round",
});
globalStyle(`${root} .bridge__say`, {
  position: "absolute",
  bottom: "0.8rem",
  margin: "0",
  maxWidth: "25.7778rem",
  font: "italic 400 var(--step-1)/1.34 var(--voice)",
  color: "var(--ink)",
});
globalStyle(`${root} .bridge[data-to="l"] .bridge__say`, { left: "calc(6% + var(--gap))" });
globalStyle(`${root} .bridge[data-to="r"] .bridge__say`, {
  left: "calc(54% + var(--gap))",
  maxWidth: "min(25.7778rem, 37cqw)",
});
globalStyle(`${root} .cranes`, {
  position: "absolute",
  width: "11.5rem",
  aspectRatio: "16 / 9",
  opacity: "0.82",
  pointerEvents: "none",
});
globalStyle(`${root} .cranes img`, { position: "absolute", height: "auto" });
globalStyle(`${root} .cranes img:nth-child(1)`, { left: "0", bottom: "0", width: "40%" });
globalStyle(`${root} .cranes img:nth-child(2)`, { left: "37%", top: "18%", width: "33%" });
globalStyle(`${root} .cranes img:nth-child(3)`, { left: "72%", top: "0", width: "26%" });
globalStyle(`${root} .cranes img.flip`, { transform: "scaleX(-1)" });
globalStyle(`${root} .cranes--left`, { transform: "scaleX(-1)" });
globalStyle(`${root} .station`, {
  position: "relative",
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "6% 4% 40% 4% 4% 38% 4%",
  rowGap: "2.6667rem",
  padding: "0.3556rem 0 1.9556rem",
});
/* On a wide screen the thread leaves each label and runs down the margin to the next bridge. */
globalStyle(`${root} .station`, { vars: { "--rail": "6%", "--rail-cq": "6cqw" } });
globalStyle(`${root} .station.rail-r`, { vars: { "--rail": "54%", "--rail-cq": "54cqw" } });
globalStyle(`${root} .station > .rail`, {
  position: "absolute",
  zIndex: "0",
  left: "var(--rail)",
  top: "1.65rem",
  bottom: "0",
  width: "14px",
  marginLeft: "-7px",
});
/* places without a label of their own */
globalStyle(`${root} :is(.station--hinge, .station--faq) > .rail`, { top: "0" });
globalStyle(`${root} .station__text`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 4",
  gridRow: "1",
});
globalStyle(`${root} .rail-r > .station__text`, { gridColumn: "6 / 7" });
globalStyle(`${root} .station__text > p`, { maxWidth: "29.3333rem" });
globalStyle(`${root} .station__text h2`, { marginBottom: "1.1556rem" });
globalStyle(`${root} .station__show`, { position: "relative", zIndex: "1" });
globalStyle(`${root} .stop`, {
  position: "relative",
  display: "flex",
  alignItems: "center",
  minHeight: "2.6rem",
  margin: "0 0 0.95rem",
});
globalStyle(`${root} .stop__tag`, {
  position: "relative",
  zIndex: "1",
  left: "calc(-1 * var(--gap) - 1.35rem)",
  display: "inline-flex",
  alignItems: "stretch",
  borderRadius: "0.55rem",
  background: "var(--clay-tex), var(--clay)",
  color: "#fff5e8",
  font: "400 var(--step-0)/1 var(--display)",
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  boxShadow: "0 9px 14px -10px rgba(40, 26, 12, 0.65)",
});
globalStyle(`${root} .stop__no`, {
  display: "grid",
  placeItems: "center",
  width: "2.7rem",
  padding: "0.66rem 0 0.52rem",
  letterSpacing: "0.05em",
  borderRight: "1.5px solid rgba(255, 245, 232, 0.45)",
});
globalStyle(`${root} .stop__name`, { padding: "0.66rem 1.05rem 0.52rem 0.9rem" });
globalStyle(`${root} .tagline`, { position: "relative", marginTop: "1.6889rem" });
/* On a wide screen the tags, and the figure at II, hang from the thread. */
globalStyle(`${root} .strung .tagline::before, ${root} .pull--tied::before`, {
  content: '""',
  position: "absolute",
  left: "calc(-1 * var(--gap))",
  top: "50%",
  width: "var(--gap)",
  height: "2.2px",
  marginTop: "-1px",
  background: "var(--line)",
  borderRadius: "2px",
  transform: "rotate(-1.2deg)",
  transformOrigin: "left center",
  transition: "scale 0.4s ease",
});
globalStyle(`${root} .strung .tagline::after, ${root} .pull--tied::after`, {
  content: '""',
  position: "absolute",
  left: "calc(-1 * var(--gap) - 5px)",
  top: "calc(50% - 5px)",
  width: "10px",
  height: "10px",
  borderRadius: "50%",
  background: "var(--line)",
  transition: "opacity 0.3s ease",
});
globalStyle(`${root} .pull--tied::before`, { width: "calc(var(--gap) - 0.8rem)" });
globalStyle(`${root} .strung .awaits-yarn::before`, {
  "@media": { screen: { scale: "0 1" } },
});
globalStyle(`${root} .strung .awaits-yarn::after`, { "@media": { screen: { opacity: "0" } } });
/* VI: the sentence is read. Its stretch ends in an open ring beside the screen. */
globalStyle(`${root} .strung .tagline--end::before`, { top: "1.9556rem" });
globalStyle(`${root} .strung .tagline--end::after`, {
  left: "calc(-1 * var(--gap) - 8px)",
  top: "calc(1.9556rem - 8px)",
  width: "16px",
  height: "16px",
  background: "var(--green-deep)",
  border: "2.4px solid var(--line)",
});
globalStyle(`${root} .tag`, {
  position: "relative",
  display: "inline-flex",
  flexDirection: "column",
  gap: "0.16rem",
  maxWidth: "100%",
  margin: "0",
  padding: "0.6222rem 1.1556rem 0.7111rem 2.2222rem",
  background: "var(--clay-tex), var(--clay)",
  color: "#fff3e6",
  clipPath: "polygon(0.9778rem 0, 100% 0, 100% 100%, 0.9778rem 100%, 0 50%)",
});
globalStyle(`${root} .tag::before`, {
  content: '""',
  position: "absolute",
  left: "1.0222rem",
  top: "50%",
  width: "9px",
  height: "9px",
  marginTop: "-4.5px",
  borderRadius: "50%",
  background: "var(--stone)",
});
globalStyle(`${root} .tag__where`, {
  font: "500 var(--step--2)/1.2 var(--sans)",
  letterSpacing: "0.15em",
  textTransform: "uppercase",
  color: "#ffe9d8",
});
globalStyle(`${root} .tag code`, {
  fontSize: "var(--step--2)",
  lineHeight: "1.4",
  color: "#ffe9d8",
  overflowWrap: "anywhere",
});
globalStyle(`${root} .tag b`, {
  font: "italic 400 var(--step-1)/1.2 var(--voice)",
  color: "#fffaf2",
  letterSpacing: "0",
});
globalStyle(`${root} .tag__soft`, {
  font: "italic 400 var(--step-0) var(--voice)",
  color: "#fffaf2",
});
globalStyle(`${root} .wax`, { margin: "0" });
globalStyle(`${root} .wax figcaption`, {
  margin: "0 0 0.4889rem",
  fontSize: "var(--step--1)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .sheet figcaption`, { color: "var(--ink-2)" });
globalStyle(`${root} .wax pre`, {
  margin: "0",
  padding: "1.2444rem 1.3333rem 1.3333rem",
  overflowX: "auto",
  tabSize: "2",
  fontSize: "clamp(max(0.64rem, 11px), 0.94cqw, var(--step--1))",
  lineHeight: "1.75",
  color: "var(--wax-ink)",
  background: "var(--wax-tex), var(--wax)",
  border: "9px solid var(--wood)",
  borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
  borderRadius: "3px",
  boxShadow: "inset 0 3px 14px rgba(0, 0, 0, 0.6), 0 16px 26px -20px rgba(40, 26, 12, 0.7)",
});
globalStyle(`${root} .wax i`, { fontStyle: "normal", color: "var(--wax-dim)" });
globalStyle(`${root} .wax u`, { textDecoration: "none", color: "#cdd3a6" });
globalStyle(`${root} .wax mark`, {
  background: "none",
  color: "#f8b995",
  borderBottom: "1.5px solid #cf7049",
  paddingBottom: "1px",
});
globalStyle(`${root} .sheet`, {
  margin: "1.4222rem 0 0",
  padding: "0.7111rem 1.0667rem 0.8889rem",
  background: "var(--paper-tex), var(--stone-light)",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.16), 0 14px 22px -18px rgba(40, 26, 12, 0.5)",
  transform: "rotate(-0.5deg)",
});
globalStyle(`${root} .sheet figcaption`, {
  margin: "0 0 0.4889rem",
  paddingBottom: "0.4444rem",
  fontSize: "var(--step--1)",
  borderBottom: "1.5px dotted rgba(68, 81, 90, 0.45)",
});
globalStyle(`${root} .sheet pre`, {
  margin: "0",
  overflowX: "auto",
  fontSize: "var(--step--2)",
  lineHeight: "1.8",
  color: "var(--ink)",
});
globalStyle(`${root} .sheet i`, { fontStyle: "normal", color: "var(--ink-2)" });
globalStyle(`${root} .sheet mark`, {
  background: "var(--clay-wash)",
  color: "inherit",
  padding: "0.1em 0.15em",
});
globalStyle(`${root} .sheet--diff`, { paddingInline: "0" });
globalStyle(`${root} .sheet--diff figcaption`, { marginInline: "1.0667rem" });
globalStyle(
  `${root} .sheet--diff pre span.ctx, ${root} .sheet--diff pre span.del, ${root} .sheet--diff pre span.add`,
  { display: "block", padding: "0.0444rem 1.0667rem" },
);
globalStyle(`${root} .sheet--diff .del`, { background: "#f6ddd0", color: "var(--clay-deep)" });
globalStyle(`${root} .sheet--diff .add`, { background: "var(--sage)", color: "#283521" });
globalStyle(`${root} .sheet--diff .add mark`, { background: "#c5d1a1" });
globalStyle(`${root} .cmd`, { margin: "1.3333rem 0 0" });
globalStyle(`${root} .cmd code`, {
  display: "inline-block",
  padding: "0.4889rem 0.9778rem 0.5333rem",
  fontSize: "var(--step--1)",
  color: "var(--wax-ink)",
  background: "var(--wax-tex), var(--wax)",
  border: "5px solid var(--wood)",
  borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
  borderRadius: "2px",
  boxShadow: "inset 0 2px 8px rgba(0, 0, 0, 0.6)",
});
globalStyle(`${root} .cmd code span`, { color: "var(--wax-dim)" });
globalStyle(`${root} .note`, {
  padding: "0.8889rem 1.0667rem 0.9333rem",
  background: "var(--note-tex), #f7ead0",
  color: "var(--ink)",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.16), 0 14px 22px -16px rgba(40, 26, 12, 0.55)",
  fontSize: "var(--step--1)",
  lineHeight: "1.45",
});
globalStyle(`${root} .note p`, { margin: "0 0 0.5em" });
globalStyle(`${root} .note__head`, {
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .note__foot`, {
  margin: "0.7em 0 0 !important",
  font: "italic 400 var(--step-0)/1.3 var(--voice)",
  color: "var(--green-text)",
});
globalStyle(`${root} .note s`, {
  textDecorationColor: "var(--clay-line)",
  textDecorationThickness: "2px",
});
globalStyle(`${root} .photo`, { margin: "0" });
globalStyle(`${root} .scope`, {
  margin: "0.8rem 0 0",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  color: "var(--ink-2)",
  maxWidth: "32rem",
});
globalStyle(`${root} .scope sup`, { fontSize: "0.72em" });
/* I Written */
globalStyle(`${root} .station__show--written`, {
  gridColumn: "5 / 8",
  gridRow: "1",
  margin: "0 2cqw 0 -2.500cqw",
  padding: "1.0667rem 0 7.5556rem 0",
});
globalStyle(`${root} .station__show--written .wax pre`, {
  fontSize: "clamp(max(0.6222rem, 11px), 0.92cqw, var(--step--2))",
});
globalStyle(`${root} .note--margin`, {
  position: "absolute",
  right: "6%",
  bottom: "0",
  width: "15.5556rem",
  transform: "rotate(2deg)",
  zIndex: "3",
});
/* II Collected */
globalStyle(`${root} .station__more`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "6 / 7",
  gridRow: "2",
});
globalStyle(`${root} .station__more .sheet`, { marginTop: "0.3556rem" });
globalStyle(`${root} .photo--tools`, {
  gridColumn: "1 / 4",
  gridRow: "1",
  marginLeft: "calc((100cqw - 100vw) / 2)",
  marginRight: "4.500cqw",
});
/* III Translated */
globalStyle(`${root} .aside`, {
  paddingLeft: "0.8889rem",
  borderLeft: "3px solid var(--green)",
  color: "var(--ink)",
});
globalStyle(`${root} .station__show--translated`, {
  gridColumn: "5 / 8",
  gridRow: "1",
  padding: "0.4444rem 5% 0 6%",
});
globalStyle(`${root} .photo--austausch`, { transform: "rotate(1.1deg)" });
globalStyle(`${root} .sheet--diff`, {
  position: "relative",
  zIndex: "2",
  width: "min(21.7778rem, 92%)",
  margin: "-8.6rem 0 0 -12%",
  transform: "rotate(-1.4deg)",
});
/* IV Compiled */
globalStyle(`${root} .wax--after`, {
  gridColumn: "1 / 4",
  gridRow: "1",
  margin: "3.1111rem 3.500cqw 0 5cqw",
});
globalStyle(`${root} .compiled__wide`, {
  position: "relative",
  gridColumn: "1 / 8",
  gridRow: "2",
  margin: "0 7cqw 0 25cqw",
});
globalStyle(`${root} .note--fail`, {
  position: "absolute",
  left: "-19cqw",
  top: "1.9556rem",
  width: "15.5cqw",
  minWidth: "11.1111rem",
  transform: "rotate(-2.2deg)",
});
globalStyle(`${root} .note--fail p:last-child`, {
  margin: "0",
  font: "italic 400 var(--step-0)/1.32 var(--voice)",
});
/* V Shipped */
globalStyle(`${root} .station--shipped`, { paddingBottom: "0" });
globalStyle(`${root} .photo--einsatz`, {
  gridColumn: "5 / 8",
  gridRow: "1",
  marginLeft: "1cqw",
  marginRight: "calc((100cqw - 100vw) / 2)",
});
globalStyle(`${root} .trips`, {
  listStyle: "none",
  margin: "1.4222rem 0 0",
  padding: "0",
  maxWidth: "27.5556rem",
  counterReset: "trip",
});
globalStyle(`${root} .trips li`, {
  display: "flex",
  alignItems: "baseline",
  gap: "0.5333rem",
  padding: "0.3733rem 0",
});
globalStyle(`${root} .trips__do`, { fontWeight: "600", whiteSpace: "nowrap" });
globalStyle(`${root} .trips li::before`, {
  content: '""',
  order: "2",
  flex: "1 1 0.6rem",
  minWidth: "0.6rem",
  borderBottom: "2px dotted var(--clay-line)",
  transform: "translateY(-0.28em)",
});
globalStyle(`${root} .trips__do`, { order: "1" });
globalStyle(`${root} .trips__get`, {
  order: "3",
  whiteSpace: "nowrap",
  color: "var(--green-text)",
  font: "italic 400 var(--step-0) var(--voice)",
  textAlign: "right",
});
globalStyle(`${root} .trips__get--none`, { color: "var(--ink-2)" });
/* Arrival (green) */
globalStyle(`${root} .arrival`, {
  position: "relative",
  zIndex: "3",
  marginTop: "calc(-1 * var(--shore))",
  paddingTop: "var(--shore)",
  paddingBottom: "clamp(3.5556rem, 8vw, 6.2222rem)",
  background: "var(--green-tex), var(--green-deep)",
  color: "#f4efe1",
  WebkitMask:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 70V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v50Z'/%3E%3C/svg%3E\") top center / 100% var(--shore) no-repeat,\n    linear-gradient(#000, #000) 0 calc(var(--shore) - 1px) / 100% calc(100% - var(--shore) + 1px) no-repeat",
  mask: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 70V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v50Z'/%3E%3C/svg%3E\") top center / 100% var(--shore) no-repeat,\n    linear-gradient(#000, #000) 0 calc(var(--shore) - 1px) / 100% calc(100% - var(--shore) + 1px) no-repeat",
  vars: {
    "--shore": "3.5556rem",
    "--line": "var(--clay-light)",
    "--rail-img": "var(--rail-img-light)",
  },
});
globalStyle(`${root} .arrival a:hover`, { color: "var(--clay-light)" });
globalStyle(`${root} .arrival :focus-visible`, { outlineColor: "var(--clay-light)" });
globalStyle(`${root} .arrival .bridge__say`, { color: "#f4efe1" });
globalStyle(`${root} .arrival .cranes`, { opacity: "0.7" });
globalStyle(`${root} .arrival .stop__tag`, {
  background: "#f4efe1",
  color: "var(--green-deep)",
  boxShadow: "0 9px 14px -10px rgba(0, 0, 0, 0.7)",
});
globalStyle(`${root} .arrival .stop__no`, { borderRightColor: "rgba(44, 58, 37, 0.4)" });
globalStyle(`${root} .station--read`, { paddingBottom: "0" });
globalStyle(`${root} .station--read h2`, { marginBottom: "1.4222rem" });
globalStyle(`${root} .station--read .station__text > p, ${root} .read__head > p`, {
  fontSize: "var(--step-0)",
  color: "#ece7d6",
});
globalStyle(`${root} .read__head`, { position: "relative" });
globalStyle(`${root} .read__head > p`, { maxWidth: "29.3333rem" });
globalStyle(`${root} .read__head > p:last-child`, { marginBottom: "0" });
globalStyle(`${root} .tagline--end`, { margin: "1.9556rem 0 1.7778rem" });
globalStyle(`${root} .screen`, {
  position: "relative",
  width: "min(20.4444rem, 100%)",
  padding: "0.7556rem 1.1111rem 1.0222rem",
  background: "#fdfbf5",
  color: "var(--ink)",
  borderRadius: "12px",
  fontFamily: "var(--sans)",
  boxShadow: "0 22px 34px -22px rgba(0, 0, 0, 0.7)",
});
globalStyle(`${root} .screen__bar`, {
  margin: "0 0 0.6222rem",
  font: "400 var(--step--2) var(--mono)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .screen__bar span`, {
  display: "inline-block",
  marginRight: "0.3556rem",
  padding: "0.0444rem 0.3556rem",
  borderRadius: "4px",
  background: "var(--green)",
  color: "#fff",
  fontWeight: "500",
});
globalStyle(`${root} .screen h3`, {
  font: "600 var(--step-2)/1.2 var(--sans)",
  letterSpacing: "-0.01em",
});
globalStyle(`${root} .screen p:last-child`, {
  margin: "0.3556rem 0 0",
  color: "var(--green-text)",
  fontWeight: "500",
});
globalStyle(`${root} .after-end`, { maxWidth: "27.5556rem" });
globalStyle(`${root} .station__show--read`, {
  gridColumn: "1 / 4",
  gridRow: "1",
  marginTop: "-5.5rem",
  marginLeft: "calc((100cqw - 100vw) / 2)",
  marginRight: "3cqw",
  paddingBottom: "4.8889rem",
});
globalStyle(`${root} .screen--es`, {
  position: "absolute",
  right: "-2.500cqw",
  bottom: "5.8667rem",
  width: "15.5556rem",
  transform: "rotate(1.6deg)",
});
globalStyle(`${root} .screen--fr`, {
  position: "absolute",
  right: "9cqw",
  bottom: "1.0667rem",
  width: "13.7778rem",
  transform: "rotate(-1.8deg)",
});
globalStyle(`${root} .behind`, {
  display: "grid",
  gridTemplateColumns: "40fr 38fr",
  columnGap: "8cqw",
  rowGap: "clamp(2.6667rem, 6cqw, 4.4444rem)",
  margin: "clamp(3.5556rem, 8cqw, 6.2222rem) 4cqw 0 10cqw",
});
globalStyle(`${root} .behind__title`, {
  margin: "0 0 0.8rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.15em",
  textTransform: "uppercase",
  color: "var(--green-light)",
});
globalStyle(`${root} .behind__lead`, {
  font: "400 clamp(1.3rem, 2.2cqw, var(--step-3))/1.2 var(--voice)",
  marginBottom: "0.9778rem",
});
globalStyle(`${root} .behind p`, { color: "#ece7d6" });
globalStyle(`${root} .moments`, {
  listStyle: "none",
  margin: "0.3556rem 0 0",
  padding: "0",
  counterReset: "m",
});
globalStyle(`${root} .moments li`, {
  position: "relative",
  padding: "0 0 1.1111rem 2.5778rem",
  counterIncrement: "m",
  color: "#ece7d6",
});
globalStyle(`${root} .moments li::before`, {
  content: "counter(m)",
  position: "absolute",
  left: "0",
  top: "-0.28rem",
  font: "italic 400 var(--step-3)/1 var(--voice)",
  color: "var(--clay-light)",
});
globalStyle(`${root} .moments li:not(:last-child)::after`, {
  content: '""',
  position: "absolute",
  left: "0.4889rem",
  top: "1.7778rem",
  bottom: "0.2222rem",
  width: "2px",
  background: "rgba(243, 183, 147, 0.4)",
});
globalStyle(`${root} .moments strong`, { color: "#fffaf0", fontWeight: "600" });
globalStyle(`${root} .preview`, {
  display: "inline-block",
  marginRight: "0.3111rem",
  padding: "0.0711rem 0.4444rem 0.0889rem",
  border: "1.5px dashed var(--green-light)",
  borderRadius: "2px",
  font: "500 var(--step--2)/1.4 var(--sans)",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "var(--green-light)",
  verticalAlign: "0.12em",
});
globalStyle(`${root} .urllist`, { margin: "0.9778rem 0 0" });
globalStyle(`${root} .urllist > div`, {
  display: "grid",
  gridTemplateColumns: "5.5111rem 1fr",
  gap: "0.1778rem 0.5333rem",
  padding: "0.4444rem 0",
});
globalStyle(`${root} .urllist dt`, {
  paddingTop: "0.1778rem",
  fontWeight: "500",
  color: "#fbf7ea",
});
globalStyle(`${root} .urllist dd`, { margin: "0" });
globalStyle(`${root} .urllist code`, {
  display: "inline-block",
  padding: "0.1778rem 0.6667rem 0.2222rem",
  borderRadius: "999px",
  background: "#fdfbf5",
  color: "var(--ink)",
  fontSize: "var(--step--1)",
});
globalStyle(`${root} .urllist code b`, {
  fontWeight: "500",
  color: "#fff",
  background: "var(--green)",
  padding: "0.0444rem 0.2222rem",
  borderRadius: "3px",
});
globalStyle(`${root} .urllist dd span`, {
  display: "block",
  marginTop: "0.2667rem",
  fontSize: "var(--step--1)",
  color: "#dcd8c6",
});
/* Two years later (sage) */
/* Honest fit */
/* Close */
globalStyle(`${root} .close`, {
  background: "var(--green-tex), var(--green-deep)",
  color: "#f4efe1",
  padding: "clamp(4rem, 9vw, 7.1111rem) 0 clamp(3.5556rem, 7vw, 5.3333rem)",
});
globalStyle(`${root} .close :focus-visible`, { outlineColor: "var(--clay-light)" });
globalStyle(`${root} .close a:hover`, { color: "var(--clay-light)" });
globalStyle(`${root} .close__inner`, {
  maxWidth: "77.7778rem",
  marginInline: "auto",
  paddingInline: "10% 6%",
  display: "grid",
  gridTemplateColumns: "1.25fr 1fr",
  columnGap: "8%",
  alignItems: "end",
});
globalStyle(`${root} .close h2`, { gridColumn: "1 / -1" });
globalStyle(`${root} .close h2 em`, { color: "var(--green-light)" });
globalStyle(`${root} .close__pair`, {
  gridColumn: "1 / -1",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.3556rem 1.0667rem",
  margin: "1.9556rem 0 0",
  font: "italic 400 clamp(1.0222rem, 1.8vw, var(--step-2)) var(--voice)",
});
globalStyle(`${root} .close__pair span:first-child`, { color: "var(--clay-light)" });
globalStyle(`${root} .close__pair svg`, {
  width: "5.3333rem",
  height: "0.9778rem",
  overflow: "visible",
});
globalStyle(`${root} .close__pair path`, {
  fill: "none",
  stroke: "var(--clay-light)",
  strokeWidth: "2.2",
  strokeLinecap: "round",
  strokeLinejoin: "round",
});
globalStyle(`${root} .close .actions`, { marginTop: "2.3111rem", alignSelf: "start" });
globalStyle(`${root} .btn--on-green`, { color: "#f4efe1", borderBottomColor: "var(--clay-light)" });
globalStyle(`${root} .btn--on-green:hover`, { color: "var(--clay-light) !important" });
globalStyle(`${root} .close .btn:not(.btn--quiet):hover`, {
  background: "var(--clay-tex-deep), var(--clay-deep)",
  color: "#fff8ef",
});
globalStyle(`${root} .starts`, { marginTop: "2.3111rem" });
globalStyle(`${root} .starts__head`, {
  margin: "0 0 0.5333rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.15em",
  textTransform: "uppercase",
  color: "var(--green-light)",
});
globalStyle(`${root} .starts ul`, { listStyle: "none", margin: "0", padding: "0" });
globalStyle(`${root} .starts li`, { padding: "0.2489rem 0", fontSize: "var(--step-0)" });
/* Footer */
/* Version 2 */
globalStyle(`${root} .signs`, {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.3111rem 1.5111rem",
  margin: "0.8889rem 0 0",
});
globalStyle(`${root} .sign`, {
  position: "relative",
  display: "inline-block",
  paddingLeft: "1.5em",
  font: "500 var(--step--1)/1.4 var(--sans)",
  color: "var(--clay-deep)",
  textDecoration: "underline",
  textDecorationColor: "rgba(138, 61, 34, 0.38)",
  textDecorationThickness: "1.5px",
  textUnderlineOffset: "0.24em",
});
globalStyle(`${root} .sign::before`, {
  content: '"→" / ""',
  position: "absolute",
  left: "0",
  top: "-0.14em",
  font: "400 1.2em/1.4 var(--sans)",
});
globalStyle(`${root} .sign--back::before`, { content: '"↑" / ""' });
globalStyle(`${root} .sign:hover`, { color: "var(--ink)", textDecorationColor: "currentColor" });
globalStyle(`${root} .arrival .sign, ${root} .close .sign`, {
  color: "#f9cbb0",
  textDecorationColor: "rgba(249, 203, 176, 0.5)",
});
globalStyle(`${root} .arrival .sign:hover, ${root} .close .sign:hover`, { color: "#fff8ef" });
globalStyle(`${root} .also`, {
  position: "relative",
  zIndex: "2",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "1.7778rem 3.5cqw",
});
globalStyle(`${root} .also > div::before`, {
  content: '""',
  display: "block",
  width: "2.1333rem",
  height: "2.4px",
  marginBottom: "0.7556rem",
  borderRadius: "2px",
  background: "var(--line)",
  transform: "rotate(-2deg)",
});
globalStyle(`${root} .also__head`, {
  margin: "0 0 0.4444rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .also p`, { margin: "0", fontSize: "var(--step--1)", lineHeight: "1.55" });
globalStyle(`${root} .also .signs`, { marginTop: "0.6222rem" });
globalStyle(`${root} .also--written, ${root} .also--translated`, {
  gridColumn: "3 / 7",
  gridRow: "2",
});
globalStyle(`${root} .also--translated`, { marginTop: "0.4444rem" });
/* II: what else the CLI checks */
globalStyle(`${root} .checks`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "2 / 4",
  gridRow: "2",
  paddingRight: "3cqw",
});
globalStyle(`${root} .checks dl`, { margin: "0.8rem 0 0" });
globalStyle(`${root} .checks dl > div`, {
  display: "grid",
  gridTemplateColumns: "11.2rem minmax(0, 1fr)",
  gap: "0.0889rem 0.8889rem",
  padding: "0.3733rem 0",
  alignItems: "baseline",
});
globalStyle(`${root} .checks dt code`, {
  fontSize: "var(--step--1)",
  color: "var(--clay-deep)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .checks dd`, { margin: "0", fontSize: "var(--step--1)", lineHeight: "1.45" });
globalStyle(`${root} .trips__after`, { marginTop: "1.1556rem" });
/* Fired clay: the measurements */
globalStyle(`${root} .fired`, {
  position: "relative",
  zIndex: "1",
  gridColumn: "1 / 8",
  marginInline: "calc((100cqw - 100vw) / 2)",
  padding: "clamp(3.1111rem, 7cqw, 5.3333rem) calc((100vw - 100cqw) / 2)",
  background:
    'linear-gradient(rgba(122, 44, 20, 0.6), rgba(122, 44, 20, 0.6)), url("/storyline/ton.jpg") 0 0 / 30rem, #86361d',
  color: "#f8f2e4",
  boxShadow:
    "inset 0 14px 18px -16px rgba(40, 12, 4, 0.55), inset 0 -14px 18px -16px rgba(40, 12, 4, 0.45)",
  vars: { "--line": "#f3b793", "--small": "#fbece0" },
});
globalStyle(`${root} .fired > .rail`, {
  position: "absolute",
  top: "0",
  bottom: "0",
  left: "calc((100vw - 100cqw) / 2 + var(--rail-cq))",
  width: "14px",
  marginLeft: "-7px",
});
globalStyle(`${root} .fired > .rail > i`, { backgroundImage: "var(--rail-img-light)" });
globalStyle(`${root} .fired--time`, { gridRow: "3", marginTop: "1.3333rem" });
globalStyle(`${root} .fired--weight`, {
  gridRow: "2",
  marginTop: "1.3333rem",
  paddingBottom: "calc(clamp(3.1111rem, 7cqw, 5.3333rem) + 3.5556rem)",
});
globalStyle(`${root} .fired :focus-visible`, { outlineColor: "#f7f0e1" });
globalStyle(`${root} .fired a:hover`, { color: "#fff" });
globalStyle(`${root} .fired .sign`, {
  color: "#f7f0e1",
  textDecorationColor: "rgba(247, 240, 225, 0.5)",
});
globalStyle(`${root} .fired__grid`, {
  position: "relative",
  display: "grid",
  gridTemplateColumns: "6% 4% 40% 4% 4% 38% 4%",
  rowGap: "clamp(2.2222rem, 5cqw, 4rem)",
  alignItems: "start",
});
globalStyle(`${root} .measure-kind`, {
  margin: "0 0 0.8889rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--small)",
});
globalStyle(`${root} .measure-claim p`, { maxWidth: "26.6667rem" });
globalStyle(`${root} .measure-claim .small, ${root} .fired .small`, {
  margin: "0.8889rem 0 0",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  color: "var(--small)",
});
globalStyle(`${root} .pull`, {
  position: "relative",
  margin: "0 0 1.0667rem",
  fontFamily: "var(--sans)",
  lineHeight: "0.86",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .pull b`, {
  fontSize: "clamp(3.2rem, 6.6cqw, var(--step-8))",
  fontWeight: "400",
});
globalStyle(`${root} .pull span`, {
  font: "italic 400 clamp(1.3rem, 2.2cqw, var(--step-3))/1 var(--voice)",
});
globalStyle(`${root} .fired--time .measure-claim`, { gridColumn: "6 / 7", gridRow: "1" });
globalStyle(`${root} .fired--time .race`, { gridColumn: "2 / 4", gridRow: "1" });
globalStyle(`${root} .fired--time .measure-so`, { gridColumn: "2 / 4", gridRow: "2" });
globalStyle(`${root} .fired--time .fired__why`, { gridColumn: "6 / 7", gridRow: "2" });
globalStyle(`${root} .fired__why p`, { maxWidth: "26.6667rem" });
globalStyle(`${root} .measure-so`, {
  margin: "0",
  maxWidth: "29.3333rem",
  font: "italic 400 clamp(1.1556rem, 1.9cqw, var(--step-2))/1.34 var(--voice)",
});
globalStyle(`${root} .race`, { minWidth: "0", paddingTop: "0.3556rem" });
globalStyle(`${root} .race ol`, { listStyle: "none", margin: "0", padding: "0" });
globalStyle(`${root} .race ol, ${root} .race-scale`, {
  vars: { "--tool": "9.3333rem", "--val": "6.1333rem" },
});
globalStyle(`${root} .race li`, {
  display: "grid",
  gridTemplateColumns: "var(--tool) minmax(0, 1fr) var(--val)",
  alignItems: "center",
  gap: "0 0.8889rem",
  paddingBlock: "0.4622rem",
  margin: "0",
});
globalStyle(`${root} .race-tool`, { font: "400 var(--step--1)/1.25 var(--sans)" });
globalStyle(`${root} .race-tool small`, {
  display: "block",
  fontSize: "var(--step--2)",
  color: "var(--small)",
});
globalStyle(`${root} .race-val`, {
  font: "400 var(--step--1)/1 var(--mono)",
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .race-bar`, {
  display: "block",
  height: "0.9333rem",
  width: "var(--w)",
  minWidth: "5px",
  background: "#e2a988",
});
globalStyle(`${root} .race-us .race-bar`, { background: "#f7f0e1", height: "1.3333rem" });
globalStyle(`${root} .race-us .race-tool`, { fontWeight: "600" });
globalStyle(`${root} .race-us .race-val`, { fontWeight: "500" });
globalStyle(`${root} .race-scale`, {
  display: "block",
  position: "relative",
  height: "1.3333rem",
  margin: "0 calc(var(--val) + 0.8889rem) 0.1778rem calc(var(--tool) + 0.8889rem)",
  font: "400 var(--step--2)/1 var(--mono)",
  color: "var(--small)",
  borderBottom: "1px solid rgba(247, 240, 225, 0.45)",
});
globalStyle(`${root} .race-scale span`, {
  position: "absolute",
  bottom: "0.3111rem",
  transform: "translateX(-50%)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .race-scale span::after`, {
  content: '""',
  position: "absolute",
  left: "50%",
  top: "calc(100% + 0.0889rem)",
  height: "0.2667rem",
  width: "1px",
  background: "rgba(247, 240, 225, 0.6)",
});
globalStyle(`${root} .race-scale span:nth-child(1)`, { left: "0", transform: "none" });
globalStyle(`${root} .race-scale span:nth-child(1)::after`, { left: "0" });
/* Arrival additions */
globalStyle(`${root} .places__note`, {
  margin: "0.3556rem 0 0",
  fontSize: "var(--step--1)",
  color: "#dcd8c6 !important",
});
globalStyle(`${root} .matrix`, {
  gridColumn: "1 / -1",
  display: "grid",
  gridTemplateColumns: "minmax(0, 13.3333rem) minmax(0, 1fr)",
  gap: "1.7778rem 4cqw",
  alignItems: "start",
});
globalStyle(`${root} .matrix__num`, {
  margin: "0 0 0.8889rem",
  font: "400 var(--step-1)/1.1 var(--sans)",
  color: "#fbf7ea !important",
});
globalStyle(`${root} .matrix__num b`, {
  display: "block",
  fontSize: "clamp(3.2rem, 6cqw, var(--step-7))",
  fontWeight: "400",
  lineHeight: "0.9",
  marginBottom: "0.12em",
});
globalStyle(`${root} .matrix__head p:last-child`, { fontSize: "var(--step--1)" });
globalStyle(`${root} .matrix table`, {
  width: "100%",
  borderCollapse: "separate",
  borderSpacing: "5px",
  tableLayout: "fixed",
});
globalStyle(`${root} .matrix th`, {
  font: "500 var(--step--1)/1.25 var(--sans)",
  textAlign: "left",
  color: "var(--green-light)",
  padding: "0.2667rem 0.2667rem 0.4444rem",
});
globalStyle(`${root} .matrix thead th:first-child`, { width: "15%" });
globalStyle(`${root} .matrix tbody th`, {
  color: "#fbf7ea",
  padding: "0.4889rem 0.5333rem 0.4889rem 0",
});
globalStyle(`${root} .matrix td`, {
  background: "rgba(247, 240, 225, 0.08)",
  padding: "0.5511rem 0.5333rem",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .matrix td i`, {
  display: "inline-block",
  width: "0.4444rem",
  height: "0.4444rem",
  background: "var(--clay-light)",
  marginRight: "0.4444rem",
  transform: "rotate(45deg)",
});
globalStyle(`${root} .matrix td span`, {
  font: "400 clamp(0.5333rem, 0.82cqw, var(--step--2))/1.3 var(--mono)",
  color: "#dcd8c6",
});
globalStyle(`${root} .behind__note p`, { maxWidth: "29.3333rem" });
/* Second half: the reader's questions */
globalStyle(`${root} .ask`, {
  position: "relative",
  vars: { "--ground": "var(--stone)", "--path": "rgba(138, 61, 34, 0.5)" },
});
globalStyle(`${root} .ask__inner`, {
  position: "relative",
  maxWidth: "77.7778rem",
  marginInline: "auto",
  containerType: "inline-size",
});
globalStyle(`${root} .ask__inner::before`, {
  content: '""',
  position: "absolute",
  left: "6%",
  top: "0",
  bottom: "0",
  borderLeft: "2.4px dotted var(--path)",
});
globalStyle(`${root} .ask__body`, {
  position: "relative",
  padding: "clamp(3.1111rem, 6.5cqw, 5.1111rem) 6cqw clamp(3.1111rem, 6.5cqw, 5.1111rem) 10cqw",
  vars: { "--gap": "4cqw" },
});
globalStyle(`${root} .ask__on`, {
  margin: "0 0 1.3333rem",
  maxWidth: "31.1111rem",
  font: "italic 400 var(--step-1)/1.36 var(--voice)",
});
globalStyle(`${root} .ask__q`, {
  position: "relative",
  maxWidth: "20em",
  marginBottom: "1.1556rem",
});
globalStyle(`${root} .qbead`, {
  position: "absolute",
  left: "calc(-1 * var(--gap))",
  top: "0.05em",
  transform: "translateX(-50%)",
  width: "2.2222rem",
  height: "2.2222rem",
  display: "grid",
  placeItems: "center",
  borderRadius: "50%",
  border: "2.2px solid var(--clay-line)",
  background: "var(--ground)",
  color: "var(--clay-deep)",
  font: "italic 400 var(--step-1)/1 var(--voice)",
  letterSpacing: "0",
  paddingBottom: "0.08em",
});
globalStyle(`${root} .ask__lead, ${root} .later__lead`, {
  maxWidth: "35.5556rem",
  font: "400 var(--step-1)/1.48 var(--voice)",
});
globalStyle(`${root} .preview--ink`, {
  borderColor: "var(--green-text)",
  color: "var(--green-text)",
  margin: "0 0 0 0.3556rem",
});
globalStyle(`${root} .ask__band`, { margin: "0" });
globalStyle(`${root} .ask__band img`, {
  width: "100%",
  height: "clamp(11.5556rem, 30vw, 24rem)",
  objectFit: "cover",
  objectPosition: "50% 42%",
});
globalStyle(`${root} .ask--elsewhere .ask__body`, {
  paddingTop: "clamp(1.7778rem, 4cqw, 3.1111rem)",
});
globalStyle(`${root} .rows`, { margin: "1.9556rem 0 0" });
globalStyle(`${root} .rows > div`, {
  display: "grid",
  gridTemplateColumns: "minmax(0, 24cqw) minmax(0, 1fr)",
  gap: "0.2667rem 3cqw",
  padding: "0.9333rem 0",
  alignItems: "baseline",
});
globalStyle(`${root} .rows dt`, {
  font: "400 clamp(1.1556rem, 1.9cqw, var(--step-2))/1.2 var(--sans)",
});
globalStyle(`${root} .rows dd`, { margin: "0", maxWidth: "39.1111rem" });
globalStyle(`${root} .rows .signs`, { marginTop: "0.5333rem" });
globalStyle(`${root} .tag--loose`, { marginTop: "1.7778rem" });
globalStyle(`${root} .ask--later`, {
  background:
    "linear-gradient(rgba(221, 226, 204, 0.86), rgba(221, 226, 204, 0.86)), var(--stone-tex), var(--sage)",
  vars: { "--ground": "var(--sage)" },
});
globalStyle(`${root} .states`, { margin: "1.7778rem 0 0" });
globalStyle(`${root} .states > div`, {
  display: "grid",
  gridTemplateColumns: "minmax(0, 24cqw) minmax(0, 1fr)",
  gap: "0.3556rem 3cqw",
  padding: "0.9778rem 0",
  alignItems: "baseline",
});
globalStyle(`${root} .states dt`, {
  font: "400 clamp(1.1111rem, 1.8cqw, var(--step-2))/1.25 var(--sans)",
});
globalStyle(`${root} .state`, {
  display: "inline-block",
  marginRight: "0.4rem",
  padding: "0.1067rem 0.4889rem 0.1422rem",
  border: "1.8px solid var(--green)",
  borderRadius: "2px",
  font: "500 var(--step--2)/1.3 var(--mono)",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "var(--green-text)",
  verticalAlign: "0.18em",
});
globalStyle(`${root} .states dd`, { margin: "0", maxWidth: "39.1111rem" });
globalStyle(`${root} .states dd p`, { margin: "0 0 0.7111rem" });
globalStyle(`${root} .cmds`, { listStyle: "none", margin: "0.1778rem 0 0.3556rem", padding: "0" });
globalStyle(`${root} .cmds li`, {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "0.1778rem 0.8rem",
  padding: "0.2489rem 0",
});
globalStyle(`${root} .cmds code`, {
  padding: "0.2489rem 0.6222rem 0.2844rem",
  fontSize: "var(--step--2)",
  color: "var(--wax-ink)",
  background: "var(--wax-tex), var(--wax)",
  borderRadius: "2px",
  boxShadow: "inset 0 2px 6px rgba(0, 0, 0, 0.55), 0 0 0 3px var(--wood)",
  margin: "3px",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .cmds span`, { fontSize: "var(--step--1)" });
globalStyle(`${root} .ask--others, ${root} .ask--fit`, {
  background:
    "linear-gradient(rgba(240, 217, 200, 0.86), rgba(240, 217, 200, 0.86)), var(--stone-tex), var(--clay-wash)",
  vars: { "--ground": "var(--clay-wash)" },
});
globalStyle(`${root} .ask--fit .ask__body`, { paddingTop: "0" });
globalStyle(`${root} .others`, {
  margin: "1.9556rem 0 0",
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0 6cqw",
});
globalStyle(`${root} .others > div`, {
  display: "grid",
  gridTemplateColumns: "7.4667rem minmax(0, 1fr)",
  gap: "0.1778rem 0.8889rem",
  padding: "0.6933rem 0",
  alignItems: "baseline",
});
globalStyle(`${root} .others dt`, { font: "400 var(--step-1)/1.25 var(--sans)" });
globalStyle(`${root} .others dt a`, {
  color: "var(--clay-deep)",
  textDecorationColor: "rgba(138, 61, 34, 0.4)",
});
globalStyle(`${root} .others dt a:hover`, { color: "var(--ink)" });
globalStyle(`${root} .others dd`, { margin: "0", fontSize: "var(--step--1)", lineHeight: "1.5" });
globalStyle(`${root} .others__measured`, {
  margin: "1.4222rem 0 0",
  maxWidth: "40.8889rem",
  fontSize: "var(--step--1)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .moving`, { marginTop: "2.3111rem", maxWidth: "40.8889rem" });
globalStyle(`${root} .moving::before`, {
  content: '""',
  display: "block",
  width: "2.1333rem",
  height: "2.4px",
  marginBottom: "0.7556rem",
  borderRadius: "2px",
  background: "var(--clay-line)",
  transform: "rotate(-2deg)",
});
globalStyle(`${root} .moving p`, { margin: "0" });
globalStyle(`${root} .moving .signs`, { marginTop: "0.8rem" });
globalStyle(`${root} .ask__body--split`, {
  display: "grid",
  gridTemplateColumns: "36fr 46fr",
  columnGap: "6cqw",
  alignItems: "start",
});
globalStyle(`${root} .fit__sub`, {
  font: "italic 400 var(--step-1)/1.35 var(--voice)",
  color: "var(--ink-2)",
});
globalStyle(`${root} .agent__grid`, {
  display: "grid",
  gridTemplateColumns: "38fr 46fr",
  columnGap: "6cqw",
  alignItems: "start",
});
globalStyle(`${root} .agent__text p`, { maxWidth: "30.2222rem" });
globalStyle(`${root} .wax--cmd + .wax--cmd`, { marginTop: "1.1556rem" });
globalStyle(`${root} .wax--cmd pre`, {
  fontSize: "clamp(max(0.64rem, 11px), 0.96cqw, var(--step--1))",
  padding: "0.8889rem 1.1556rem 0.9778rem",
  borderWidth: "7px",
});
globalStyle(`${root} .photo--apprentice`, { margin: "1.6rem 0 0 14%", transform: "rotate(1deg)" });
globalStyle(`${root} .photo--apprentice img`, {
  boxShadow: "0 18px 28px -22px rgba(40, 26, 12, 0.7)",
});
globalStyle(`${root} .ask--faq`, {
  background:
    "linear-gradient(rgba(236, 238, 224, 0.84), rgba(236, 238, 224, 0.84)), var(--stone-tex), var(--sage-light)",
  vars: { "--ground": "var(--sage-light)" },
});
globalStyle(`${root} .close__inner`, { alignItems: "start" });
globalStyle(`${root} .close__act`, {
  position: "relative",
  marginTop: "2.3111rem",
  "@media": { "(max-width: 59.9375em)": { marginTop: "2.0706rem" } },
});
globalStyle(`${root} .close .close__act .actions`, { marginTop: "0" });
globalStyle(`${root} .close__stuck`, {
  margin: "1.5111rem 0 0",
  fontSize: "var(--step--1)",
  color: "#ece7d6",
});
globalStyle(`${root} .close__stuck .sign`, { marginLeft: "0.1778rem" });
globalStyle(`${root} .starts li`, { padding: "0.2667rem 0" });
globalStyle(`${root} .starts .preview`, { marginLeft: "0.2667rem" });
/* Narrow screens: one column over the whole width, the thread swings in before each of the first five labels */
globalStyle(`${root} .opening`, {
  "@media": {
    "(max-width: 59.9375em)": {
      minHeight: "0",
      paddingBottom: "3.2941rem",
      vars: { "--photo-h": "auto" },
    },
  },
});
globalStyle(`${root} .opening__text`, {
  "@media": {
    "(max-width: 59.9375em)": { width: "auto", margin: "0", padding: "1.4118rem var(--edge) 0" },
  },
});
globalStyle(`${root} .opening__photo`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      left: "auto",
      right: "auto",
      height: "auto",
      marginTop: "2.2588rem",
    },
  },
});
globalStyle(`${root} .opening__photo img`, {
  "@media": { "(max-width: 59.9375em)": { aspectRatio: "4 / 3", objectPosition: "42% 40%" } },
});
globalStyle(`${root} .slip`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      left: "auto",
      top: "auto",
      width: "auto",
      maxWidth: "32rem",
      margin: "1.5059rem var(--edge) 0 calc(var(--edge) + 1.3176rem)",
      transform: "rotate(-0.8deg)",
    },
  },
});
globalStyle(`${root} .opening__drop`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "calc(54% + var(--edge) + 1.15rem)",
      top: "auto",
      height: "6rem",
    },
  },
});
globalStyle(`${root} .journey`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--gap": "0rem" } } },
});
globalStyle(`${root} .bridge`, {
  "@media": {
    "(max-width: 59.9375em)": {
      height: "auto",
      padding: "2.4471rem var(--edge) 2.6353rem",
    },
  },
});
globalStyle(
  `${root} .bridge__draw, ${root} :is(.station, .fired, .crossing, .close__head) > .rail, ${root} .strung .tagline::before, ${root} .strung .tagline::after, ${root} .pull--tied::before, ${root} .pull--tied::after, ${root} .close__act::before, ${root} .close__act::after`,
  { "@media": { "(max-width: 59.9375em)": { display: "none" } } },
);
/* From the note across the page to the middle of the first label's number. */
globalStyle(`${root} .bridge--opening`, {
  "@media": {
    "(max-width: 59.9375em)": { padding: "8.6rem var(--edge) 1.5rem calc(var(--edge) + 2.3rem)" },
  },
});
/* In from the right edge, around the sentence between two stops, to the next label. */
globalStyle(`${root} .bridge--strung`, {
  "@media": {
    "(max-width: 59.9375em)": { padding: "6.6rem var(--edge) 1.5rem calc(var(--edge) + 2.3rem)" },
  },
});
/* IV to V: the photograph comes first, the thread swings in below it. */
globalStyle(`${root} .bridge.bridge--handover`, {
  "@media": { "(max-width: 59.9375em)": { paddingBottom: "0" } },
});
globalStyle(`${root} .bridge__foot`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      margin: "0 calc(-1 * var(--edge))",
      padding: "6.2rem var(--edge) 1.5rem calc(var(--edge) + 2.3rem)",
    },
  },
});
globalStyle(`${root} .bridge--opening .bridge__draw, ${root} .bridge__draw.bridge__draw--narrow`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "block",
      left: "calc(var(--edge) + 1.15rem - 6%)",
      right: "auto",
      width: "100%",
    },
  },
});
/* And from the label out to the right edge again. */
globalStyle(`${root} .stop__yarn`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "block",
      position: "absolute",
      inset: "0 auto 0 0",
      width: "calc(100cqw - var(--edge))",
      overflow: "clip",
      transition: "opacity 0.4s ease",
    },
  },
});
globalStyle(`${root} .awaits-yarn .stop__yarn`, {
  "@media": { "screen and (max-width: 59.9375em)": { opacity: "0" } },
});
globalStyle(`${root} .bridge--strung .cranes`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "calc(var(--edge) + 2.3rem) !important",
      right: "auto",
    },
  },
});
globalStyle(`${root} .bridge__say, ${root} .bridge[data-to] .bridge__say`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      left: "auto",
      maxWidth: "none",
      fontSize: "1.1482rem",
    },
  },
});
globalStyle(`${root} .cranes`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "auto !important",
      right: "0.9412rem",
      top: "0.3765rem !important",
      width: "6.4rem",
    },
  },
});
globalStyle(`${root} .station, ${root} .station.rail-r`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "block",
      padding: "0 var(--edge) 2.3529rem",
    },
  },
});
globalStyle(`${root} .stop__tag`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "0",
      fontSize: "var(--step--1)",
    },
  },
});
globalStyle(`${root} .stop__no`, { "@media": { "(max-width: 59.9375em)": { width: "2.3rem" } } });
globalStyle(`${root} .stop__name`, {
  "@media": { "(max-width: 59.9375em)": { paddingInline: "0.75rem 0.9rem" } },
});
globalStyle(
  `${root} .station__show, ${root} .station__more, ${root} .checks, ${root} .also, ${root} .compiled__wide, ${root} .wax--after, ${root} .photo--tools, ${root} .photo--einsatz`,
  { "@media": { "(max-width: 59.9375em)": { margin: "2.2588rem 0 0", padding: "0" } } },
);
globalStyle(`${root} .photo--tools, ${root} .photo--einsatz, ${root} .photo--austausch`, {
  "@media": { "(max-width: 59.9375em)": { marginRight: "calc(-1 * var(--edge))" } },
});
globalStyle(`${root} .wax pre`, {
  "@media": {
    "(max-width: 59.9375em)": {
      fontSize: "0.6776rem",
      padding: "0.9412rem 0.9412rem 1.0353rem",
      borderWidth: "7px",
    },
  },
});
globalStyle(`${root} .note--margin, ${root} .note--fail`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      left: "auto",
      right: "auto",
      bottom: "auto",
      top: "auto",
      width: "auto",
      minWidth: "0",
      maxWidth: "18.8235rem",
      margin: "-1.2rem 0 0 auto",
    },
  },
});
globalStyle(`${root} .note--fail`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.3176rem auto 0 0" } },
});
globalStyle(`${root} .station__show--translated`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0" } },
});
globalStyle(`${root} .sheet--diff`, {
  "@media": { "(max-width: 59.9375em)": { width: "auto", margin: "1.5059rem 0 0 0" } },
});
globalStyle(`${root} .sheet--diff pre`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "0.6776rem" } },
});
globalStyle(
  `${root} .sheet--diff pre span.ctx, ${root} .sheet--diff pre span.del, ${root} .sheet--diff pre span.add`,
  { "@media": { "(max-width: 59.9375em)": { paddingInline: "0.7529rem" } } },
);
globalStyle(`${root} .sheet--diff figcaption`, {
  "@media": { "(max-width: 59.9375em)": { marginInline: "0.7529rem" } },
});
globalStyle(`${root} .trips li`, {
  "@media": {
    "(max-width: 59.9375em)": { flexWrap: "wrap", gap: "0 0.5647rem", padding: "0.4706rem 0" },
  },
});
globalStyle(`${root} .trips li::before`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .trips__do`, {
  "@media": { "(max-width: 59.9375em)": { flexBasis: "100%" } },
});
globalStyle(`${root} .trips__get`, {
  "@media": { "(max-width: 59.9375em)": { textAlign: "left" } },
});
globalStyle(`${root} .station__show--read`, {
  "@media": {
    "(max-width: 59.9375em)": {
      margin: "2.4471rem calc(-1 * var(--edge)) 0",
      paddingBottom: "0",
    },
  },
});
globalStyle(`${root} .screen--es, ${root} .screen--fr`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      right: "auto",
      bottom: "auto",
      width: "min(12.7059rem, 58%)",
      margin: "-4.6rem var(--edge) 0 auto",
    },
  },
});
globalStyle(`${root} .screen--fr`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0.8471rem auto 0 var(--edge)" } },
});
globalStyle(`${root} .behind`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", margin: "3.7647rem var(--edge) 0" } },
});
globalStyle(`${root} .behind > * + *`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "3.0118rem" } },
});
globalStyle(`${root} .close__inner`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", paddingInline: "var(--edge)" } },
});
globalStyle(`${root} .close__pair svg`, {
  "@media": { "(max-width: 59.9375em)": { width: "3.2941rem" } },
});
globalStyle(`${root} .opening`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      vars: { "--photo-h": "clamp(26.6667rem, 45vw, 35.5556rem)" },
    },
  },
});
globalStyle(`${root} .opening__text`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "34%" } },
});
globalStyle(`${root} .lede`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "var(--step-0)" } },
});
globalStyle(`${root} .slip`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { width: "38%", paddingInline: "1.1556rem" },
  },
});
globalStyle(`${root} .slip__sentence`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "var(--step-2)" } },
});
globalStyle(`${root} .station__show--written`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingBottom: "10.2222rem" } },
});
globalStyle(`${root} .note--margin`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "13.3333rem" } },
});
globalStyle(`${root} .sheet--diff`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { width: "19.6rem", marginLeft: "-8%" },
  },
});
globalStyle(`${root} .sheet--diff pre`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "var(--step--2)" } },
});
globalStyle(`${root} .screen--es`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "13.3333rem" } },
});
globalStyle(`${root} .screen--fr`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "12rem", right: "4cqw" } },
});
globalStyle(`${root} .also`, {
  "@media": {
    "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)", gap: "1.6941rem" },
  },
});
globalStyle(`${root} .checks dl > div`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .station--shipped`, {
  "@media": { "(max-width: 59.9375em)": { paddingBottom: "0 !important" } },
});
globalStyle(`${root} .fired, ${root} .fired--time, ${root} .fired--weight`, {
  "@media": {
    "(max-width: 59.9375em)": {
      margin: "2.4471rem calc(-1 * var(--edge)) 0",
      padding: "2.8235rem var(--edge) 3.0118rem",
    },
  },
});
globalStyle(`${root} .fired--weight`, {
  "@media": { "(max-width: 59.9375em)": { paddingBottom: "6.1176rem" } },
});
globalStyle(`${root} .fired__grid`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .fired__grid > * + *`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "2.4471rem" } },
});
globalStyle(`${root} .pull b`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "clamp(3.2rem, 17vw, 4.4rem)" } },
});
globalStyle(`${root} .race ol, ${root} .race-scale`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--tool": "0rem", "--val": "5.5529rem" } } },
});
globalStyle(`${root} .race li`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr) var(--val)" } },
});
globalStyle(`${root} .race-tool`, {
  "@media": { "(max-width: 59.9375em)": { gridColumn: "1 / -1", marginBottom: "0.2353rem" } },
});
globalStyle(`${root} .race-scale`, { "@media": { "(max-width: 59.9375em)": { marginLeft: "0" } } });
globalStyle(`${root} .race-val`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "0.7529rem" } },
});
globalStyle(`${root} .wax--cmd pre`, {
  "@media": { "(max-width: 59.9375em)": { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
});
globalStyle(`${root} .matrix`, { "@media": { "(max-width: 59.9375em)": { display: "block" } } });
globalStyle(`${root} .matrix table`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.5059rem", borderSpacing: "4px" } },
});
globalStyle(`${root} .matrix thead th`, {
  "@media": {
    "(max-width: 59.9375em)": { fontSize: "0.6776rem", paddingInline: "0", textAlign: "center" },
  },
});
globalStyle(`${root} .matrix thead th:first-child`, {
  "@media": { "(max-width: 59.9375em)": { width: "31%" } },
});
globalStyle(`${root} .matrix tbody th`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "0.7906rem" } },
});
globalStyle(`${root} .matrix td`, {
  "@media": { "(max-width: 59.9375em)": { textAlign: "center", padding: "0.6588rem 0" } },
});
globalStyle(`${root} .matrix td i`, { "@media": { "(max-width: 59.9375em)": { margin: "0" } } });
globalStyle(`${root} .matrix td span`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "absolute",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    },
  },
});
globalStyle(`${root} .ask__inner::before`, {
  "@media": { "(max-width: 59.9375em)": { left: "calc(var(--edge) + 0.1882rem + 6px)" } },
});
globalStyle(`${root} .ask__body`, {
  "@media": {
    "(max-width: 59.9375em)": {
      padding: "3.0118rem var(--edge) 3.0118rem calc(var(--edge) + var(--gap) + 0.1882rem)",
      vars: { "--gap": "2.3529rem" },
    },
  },
});
globalStyle(`${root} .ask--elsewhere .ask__body`, {
  "@media": { "(max-width: 59.9375em)": { paddingTop: "2.2588rem" } },
});
globalStyle(`${root} .ask--fit .ask__body`, {
  "@media": { "(max-width: 59.9375em)": { paddingTop: "0" } },
});
globalStyle(`${root} .qbead`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "calc(-1 * var(--gap) + 7px)",
      width: "1.9765rem",
      height: "1.9765rem",
      fontSize: "1.0824rem",
    },
  },
});
globalStyle(`${root} .ask__on`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "1.1294rem" } },
});
globalStyle(`${root} .rows > div, ${root} .states > div`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .agent__grid, ${root} .ask__body--split`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .others`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .others > div`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .agent__show`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.8824rem" } },
});
globalStyle(`${root} .photo--apprentice`, {
  "@media": {
    "(max-width: 59.9375em)": {
      marginLeft: "0",
      marginRight: "calc(-1 * var(--edge))",
      transform: "none",
    },
  },
});
globalStyle(`${root} .cmds code`, {
  "@media": { "(max-width: 59.9375em)": { whiteSpace: "normal", overflowWrap: "anywhere" } },
});
globalStyle(`${root} .checks dl > div`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
globalStyle(`${root} .race ol, ${root} .race-scale`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      vars: { "--tool": "7.4667rem", "--val": "5.5111rem" },
    },
  },
});
globalStyle(`${root} .others > div`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
globalStyle(`${root} .matrix`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      gridTemplateColumns: "minmax(0, 11.5556rem) minmax(0, 1fr)",
    },
  },
});
globalStyle(`${root} .matrix td`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { whiteSpace: "normal" } },
});
globalStyle(`${root} .matrix td i`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { display: "none" } },
});
globalStyle(`${root} .matrix td span`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      overflowWrap: "anywhere",
      fontSize: "var(--step--2)",
    },
  },
});
/* Version 2: interaction and motion (layered on top; the page reads without them) */
globalStyle(`${root} .term`, {
  font: "inherit",
  color: "inherit",
  background: "none",
  border: "0",
  padding: "0",
  margin: "0",
  cursor: "help",
  textAlign: "inherit",
  textDecoration: "underline dotted var(--clay-line)",
  textDecorationThickness: "2px",
  textUnderlineOffset: "0.24em",
});
globalStyle(`${root} .term::after`, {
  content: '"?" / ""',
  display: "inline-grid",
  placeItems: "center",
  width: "1.05em",
  height: "1.05em",
  marginLeft: "0.22em",
  border: "1.5px solid currentColor",
  borderRadius: "50%",
  font: "600 0.68em/1 var(--sans)",
  verticalAlign: "0.28em",
  opacity: "0.75",
});
globalStyle(`${root} .term:hover`, { textDecorationStyle: "solid" });
globalStyle(`${root} .arrival .term`, { textDecorationColor: "var(--clay-light)" });
globalStyle(`${root} .glossary__title`, { display: "none" });
globalStyle(`${root} .bubble`, {
  position: "fixed",
  inset: "auto 0.8889rem 1.2444rem 0.8889rem",
  margin: "0 auto",
  width: "min(29.3333rem, calc(100% - 1.7778rem))",
  maxHeight: "70vh",
  overflow: "auto",
  padding: "1.0667rem 1.3333rem 1.0667rem",
  border: "0",
  color: "var(--ink)",
  background: "var(--note-tex), #f7ead0",
  fontSize: "var(--step-0)",
  lineHeight: "1.5",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.2), 0 24px 44px -18px rgba(30, 18, 8, 0.7)",
  transform: "rotate(-0.5deg)",
});
globalStyle(`${root} .bubble::backdrop`, { background: "rgba(22, 36, 47, 0.2)" });
globalStyle(`${root} .bubble p`, { margin: "0 0 0.6222rem" });
globalStyle(`${root} .bubble__term`, {
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .bubble code`, { fontSize: "0.86em", overflowWrap: "anywhere" });
globalStyle(`${root} .bubble__close`, {
  font: "500 var(--step--1) var(--sans)",
  color: "var(--ink)",
  background: "none",
  border: "0",
  padding: "0.1778rem 0",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: "0.2em",
});
globalStyle(`${root} .bubble`, {
  "@media": {
    "(prefers-reduced-motion: no-preference)": {
      transition:
        "opacity 0.22s ease, translate 0.22s ease, overlay 0.22s allow-discrete, display 0.22s allow-discrete",
      opacity: "0",
      translate: "0 0.7111rem",
    },
  },
});
globalStyle(`${root} .bubble:popover-open`, {
  "@media": { "(prefers-reduced-motion: no-preference)": { opacity: "1", translate: "0 0" } },
});
globalStyle(`${root} .bubble:popover-open`, {
  "@starting-style": { opacity: "0", translate: "0 0.7111rem" },
});
globalStyle(`${root} .glossary`, {
  "@supports": {
    "not selector(:popover-open)": {
      maxWidth: "77.7778rem",
      marginInline: "auto",
      padding: "2.6667rem 6% 3.1111rem 10%",
    },
  },
});
globalStyle(`${root} .glossary__title`, {
  "@supports": {
    "not selector(:popover-open)": {
      display: "block",
      marginBottom: "1.0667rem",
      fontSize: "var(--step-2)",
    },
  },
});
globalStyle(`${root} .bubble`, {
  "@supports": {
    "not selector(:popover-open)": {
      position: "static",
      width: "auto",
      maxWidth: "35.5556rem",
      maxHeight: "none",
      margin: "0 0 0.8889rem",
      padding: "0",
      background: "none",
      boxShadow: "none",
      transform: "none",
    },
  },
});
globalStyle(`${root} .bubble__close`, {
  "@supports": { "not selector(:popover-open)": { display: "none" } },
});
globalStyle(`${root} .switch`, { marginTop: "0.8889rem", display: "grid", gap: "0.4444rem" });
globalStyle(`${root} .switch__row`, {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.3111rem",
});
globalStyle(`${root} .switch__label`, {
  minWidth: "4.9778rem",
  font: "500 var(--step--2)/1.2 var(--sans)",
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "var(--green-light)",
});
globalStyle(`${root} .switch button`, {
  minWidth: "2.2222rem",
  padding: "0.3022rem 0.5333rem 0.3378rem",
  cursor: "pointer",
  font: "500 var(--step--1)/1 var(--mono)",
  color: "#f4efe1",
  background: "rgba(247, 240, 225, 0.08)",
  border: "1.5px solid rgba(200, 212, 162, 0.55)",
  borderRadius: "4px",
});
globalStyle(`${root} .switch button:hover`, { borderColor: "#f4efe1" });
globalStyle(`${root} .switch button[aria-pressed="true"]`, {
  background: "#fdfbf5",
  color: "var(--ink)",
  borderColor: "#fdfbf5",
});
globalStyle(`${root} .urllist > div:hover code b`, { background: "var(--clay)" });
globalStyle(`${root} .urllist > div:hover dt`, { color: "var(--clay-light)" });
globalStyle(`${root} .matrix tbody tr:hover td`, { background: "rgba(247, 240, 225, 0.17)" });
globalStyle(`${root} .matrix tbody tr:hover th`, { color: "var(--clay-light)" });
globalStyle(
  `${root} .matrix table:has(tbody td:nth-child(2):hover) :is(td, thead th):nth-child(2), ${root} .matrix table:has(tbody td:nth-child(3):hover) :is(td, thead th):nth-child(3), ${root} .matrix table:has(tbody td:nth-child(4):hover) :is(td, thead th):nth-child(4), ${root} .matrix table:has(tbody td:nth-child(5):hover) :is(td, thead th):nth-child(5)`,
  { background: "rgba(247, 240, 225, 0.17)", color: "var(--clay-light)" },
);
globalStyle(`${root} .faq`, {
  margin: "1.4222rem 0 0",
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0 6cqw",
  alignItems: "start",
});
globalStyle(`${root} .q`, { borderBottom: "1.5px dotted rgba(68, 81, 90, 0.45)" });
globalStyle(`${root} .q summary`, {
  position: "relative",
  display: "block",
  padding: "0.8444rem 1.9556rem 0.8444rem 0",
  cursor: "pointer",
  listStyle: "none",
  font: "400 var(--step-1)/1.25 var(--voice)",
});
globalStyle(`${root} .q summary::-webkit-details-marker`, { display: "none" });
globalStyle(`${root} .q summary::before, ${root} .q summary::after`, {
  content: '""',
  position: "absolute",
  right: "0.2667rem",
  top: "1.3778rem",
  width: "0.8444rem",
  height: "2.2px",
  borderRadius: "2px",
  background: "var(--clay-line)",
});
globalStyle(`${root} .q summary::after`, {
  transform: "rotate(90deg)",
  transition: "transform 0.2s ease",
});
globalStyle(`${root} .q[open] summary::after`, { transform: "rotate(0deg)" });
globalStyle(`${root} .q summary:hover`, { color: "var(--clay-deep)" });
globalStyle(`${root} .q p`, { margin: "0 0 0.9778rem", maxWidth: "32rem" });
globalStyle(`${root} .q .sign`, { display: "table", marginTop: "0.4rem" });
globalStyle(`${root} .race-live`, {
  margin: "1.1556rem 0 0",
  fontSize: "var(--step--1)",
  color: "var(--small)",
});
globalStyle(`${root} .race-live button`, {
  font: "500 var(--step--1) var(--sans)",
  color: "#f8f2e4",
  background: "none",
  border: "0",
  padding: "0",
  marginLeft: "0.2667rem",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: "0.2em",
});
globalStyle(`${root} .race.is-armed .race-bar`, {
  transform: "scaleX(0)",
  transformOrigin: "left center",
});
globalStyle(`${root} .race.is-running .race-bar`, {
  animation: "race-run var(--t, 1s) linear both",
});
globalStyle(`${root} .faq`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .switch__label`, {
  "@media": { "(max-width: 59.9375em)": { minWidth: "100%" } },
});
/* Version 3: typefaces, stable heights, visible markers, live demo links */
globalStyle(`${root} .slip__sentence`, { display: "grid", minHeight: "0", transition: "none" });
globalStyle(`${root} .slip__sentence > span`, {
  gridArea: "1 / 1",
  alignSelf: "end",
  opacity: "0",
  transition: "opacity 0.45s ease",
});
globalStyle(`${root} .slip__sentence > span.is-on`, { opacity: "1" });
globalStyle(`${root} .slip__lang`, { display: "grid", justifyItems: "end" });
globalStyle(`${root} .slip__lang > span`, {
  gridArea: "1 / 1",
  opacity: "0",
  transition: "opacity 0.45s ease",
});
globalStyle(`${root} .slip__lang > span.is-on`, { opacity: "1" });
globalStyle(`${root} .slip__all li, ${root} .slip__all li.is-on`, { fontWeight: "400" });
globalStyle(`${root} .fineprint`, { maxWidth: "21rem" });
globalStyle(`${root} .slip__all span`, {
  padding: "0.05em 0.3em",
  marginRight: "0.15em",
  minWidth: "0",
  borderRadius: "3px",
  transition: "background-color 0.3s ease, color 0.3s ease",
});
globalStyle(`${root} .slip__all li.is-on span`, { background: "var(--clay)", color: "#fff8ef" });
globalStyle(`${root} .stack`, { display: "grid" });
globalStyle(`${root} .stack > span`, { gridArea: "1 / 1", opacity: "0", visibility: "hidden" });
globalStyle(`${root} .stack > span.is-on`, {
  opacity: "1",
  visibility: "visible",
  transition: "opacity 0.25s ease",
});
globalStyle(`${root} .term`, {
  textDecoration: "underline dotted var(--clay)",
  textDecorationThickness: "2px",
  textUnderlineOffset: "0.26em",
  cursor: "pointer",
});
globalStyle(`${root} .term::after`, {
  content: '"?" / ""',
  display: "inline-grid",
  placeItems: "center",
  width: "1.5em",
  height: "1.5em",
  marginLeft: "0.32em",
  border: "0",
  borderRadius: "50%",
  background: "var(--clay)",
  color: "#fff8ef",
  opacity: "1",
  font: "600 0.72em/1 var(--sans)",
  verticalAlign: "0.14em",
  transition: "background-color 0.15s ease, scale 0.15s ease",
});
globalStyle(`${root} .term:hover`, { textDecorationStyle: "solid" });
globalStyle(`${root} .term:hover::after, ${root} .term:focus-visible::after`, {
  background: "var(--clay-deep)",
  scale: "1.12",
});
globalStyle(`${root} .arrival .term`, { textDecorationColor: "var(--clay-light)" });
globalStyle(`${root} .arrival .term::after`, { background: "var(--clay-light)", color: "#2b170c" });
globalStyle(`${root} .arrival .term:hover::after, ${root} .arrival .term:focus-visible::after`, {
  background: "#fff3e6",
});
globalStyle(`${root} .fired .term`, { textDecorationColor: "#fff3e6" });
globalStyle(`${root} .fired .term::after`, { background: "#fff3e6", color: "var(--clay-deep)" });
globalStyle(`${root} .matrix td`, { padding: "0" });
globalStyle(`${root} .matrix td a`, {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.4rem",
  minHeight: "2.2rem",
  padding: "0.5rem 0.5333rem",
  color: "#f4efe1",
  textDecoration: "none",
});
globalStyle(`${root} .matrix td a span`, {
  color: "inherit",
  textDecoration: "underline",
  textDecorationColor: "rgba(247, 240, 225, 0.4)",
  textDecorationThickness: "1px",
  textUnderlineOffset: "0.28em",
});
globalStyle(`${root} .matrix td a b`, {
  flex: "none",
  font: "400 var(--step--1)/1 var(--sans)",
  color: "var(--clay-light)",
  transition: "translate 0.15s ease",
});
globalStyle(`${root} .matrix td a:hover, ${root} .matrix td a:focus-visible`, {
  background: "rgba(247, 240, 225, 0.17)",
  color: "#fff",
});
globalStyle(`${root} .matrix td a:hover span`, { textDecorationColor: "currentColor" });
globalStyle(`${root} .matrix td a:hover b, ${root} .matrix td a:focus-visible b`, {
  translate: "2px -2px",
  color: "#fff3e6",
});
globalStyle(`${root} .matrix td a:focus-visible`, {
  outline: "3px solid var(--clay-light)",
  outlineOffset: "-3px",
});
globalStyle(`${root} .matrix__head .signs`, {
  marginTop: "0.9rem",
  display: "grid",
  gap: "0.35rem",
});
globalStyle(`${root} .sign--out::before`, { content: '"↗" / ""' });
globalStyle(`${root} #visitor`, { width: "min(24.5rem, 100%)" });
globalStyle(`${root} .station__show--read .screen h3`, {
  "@media": { "(min-width: 60em)": { fontSize: "var(--step-1)" } },
});
globalStyle(`${root} .screen--es`, {
  "@media": { "(min-width: 60em)": { width: "17.5rem", bottom: "8.7rem" } },
});
globalStyle(`${root} .screen--fr`, {
  "@media": { "(min-width: 60em)": { width: "15rem", right: "8cqw", bottom: "0.9rem" } },
});
globalStyle(`${root} .slip__sentence`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      fontSize: "clamp(1.15rem, 2.25vw, var(--step-2))",
    },
  },
});
globalStyle(`${root} .station__show--read .screen h3`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "var(--step-0)" } },
});
globalStyle(`${root} .screen--es`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { width: "14.2rem", bottom: "7.7rem" },
  },
});
globalStyle(`${root} .screen--fr`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "12.6rem", right: "4cqw" } },
});
globalStyle(`${root} .matrix td a`, {
  "@media": {
    "(max-width: 59.9375em)": {
      justifyContent: "center",
      minHeight: "2.75rem",
      padding: "0.4rem 0.2rem",
    },
  },
});
globalStyle(`${root} .slip__all`, {
  "@media": { "(max-width: 59.9375em)": { paddingRight: "0" } },
});
globalStyle(`${root} .slip__pause`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      display: "block",
      margin: "0.5rem 0 0 auto",
      padding: "0.3rem 0 0.3rem 0.6rem",
    },
  },
});
globalStyle(`${root} .matrix td a b`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step-0)" } },
});
globalStyle(`${root} *`, {
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      transition: "none !important",
      animation: "none !important",
    },
  },
});
/* Photographs added in December 2026 */
globalStyle(`${root} .photo--siegeln`, {
  gridColumn: "1 / 4",
  gridRow: "1",
  margin: "1.2rem 4.5cqw 0 calc((100cqw - 100vw) / 2)",
});
globalStyle(`${root} .compiled__wide`, {
  display: "grid",
  gridTemplateColumns: "minmax(0, 46fr) minmax(0, 56fr)",
  columnGap: "2.6cqw",
  alignItems: "start",
  margin: "0 6cqw",
});
globalStyle(`${root} .compiled__wide .wax--after`, {
  gridColumn: "1",
  gridRow: "1",
  margin: "2.2rem 0 0",
});
globalStyle(`${root} .compiled__wide .wax--catalog`, { gridColumn: "2", gridRow: "1" });
globalStyle(`${root} .compiled__wide .wax--catalog figcaption`, { paddingLeft: "7.2cqw" });
globalStyle(`${root} .note--fail`, {
  left: "auto",
  right: "-3.2cqw",
  top: "auto",
  bottom: "-2.5rem",
  width: "15.5cqw",
  zIndex: "2",
});
globalStyle(`${root} .bridge--handover`, { height: "clamp(21rem, 31cqw, 26rem)" });
globalStyle(`${root} .photo--handover`, {
  position: "absolute",
  zIndex: "1",
  left: "15%",
  top: "2.2rem",
  width: "30cqw",
  transform: "rotate(-1.3deg)",
});
globalStyle(`${root} .photo--handover img`, {
  boxShadow: "0 20px 30px -22px rgba(40, 26, 12, 0.7)",
});
globalStyle(`${root} .bridge--handover[data-to] .bridge__say`, {
  left: "52%",
  bottom: "3.4rem",
  maxWidth: "23rem",
});
globalStyle(`${root} .fired--weight`, { paddingBottom: "clamp(3.1111rem, 7cqw, 5.3333rem)" });
globalStyle(`${root} .crossing`, {
  position: "relative",
  zIndex: "1",
  margin: "0 calc((100cqw - 100vw) / 2)",
});
globalStyle(`${root} .crossing > .rail`, {
  position: "absolute",
  zIndex: "1",
  top: "0",
  bottom: "0",
  left: "calc((100vw - 100cqw) / 2 + 6cqw)",
  width: "14px",
  marginLeft: "-7px",
});
globalStyle(`${root} .crossing img`, {
  width: "100%",
  height: "clamp(13rem, 36vw, 30rem)",
  objectFit: "cover",
  objectPosition: "50% 60%",
});
globalStyle(`${root} .ask__band img`, { objectPosition: "50% 58%" });
globalStyle(`${root} .photo--carriers`, { margin: "2.1rem 0 0" });
globalStyle(`${root} .photo--carriers img`, {
  width: "100%",
  aspectRatio: "5 / 2",
  objectFit: "cover",
  objectPosition: "50% 86%",
  boxShadow: "0 20px 30px -24px rgba(40, 26, 12, 0.6)",
});
globalStyle(`${root} .ask--machine .ask__body`, {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 23cqw",
  columnGap: "4cqw",
  alignItems: "start",
});
globalStyle(`${root} .ask--machine .ask__body > *`, { gridColumn: "1" });
globalStyle(`${root} .ask--machine .photo--evening`, {
  gridColumn: "2",
  gridRow: "2 / 4",
  marginTop: "0.4rem",
  transform: "rotate(1.4deg)",
});
globalStyle(`${root} .photo--evening img`, {
  boxShadow: "0 20px 30px -24px rgba(40, 26, 12, 0.65)",
});
globalStyle(`${root} .ask--machine .states > div`, {
  gridTemplateColumns: "minmax(0, 18.5cqw) minmax(0, 1fr)",
});
globalStyle(`${root} .ask__head`, {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 30cqw",
  columnGap: "6cqw",
  alignItems: "end",
});
globalStyle(`${root} .compiled__wide`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { display: "block", margin: "0 7cqw 0 25cqw" },
  },
});
globalStyle(`${root} .compiled__wide .wax--after`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { margin: "0 0 1.4rem" } },
});
globalStyle(`${root} .compiled__wide .wax--catalog figcaption`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { paddingLeft: "0", maxWidth: "26cqw" },
  },
});
globalStyle(`${root} .note--fail`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      left: "auto",
      right: "calc(100% + 0.9rem)",
      top: "1.9556rem",
      bottom: "auto",
    },
  },
});
globalStyle(`${root} .photo--handover`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { width: "32cqw", left: "13%" } },
});
globalStyle(`${root} .bridge--handover`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": { height: "clamp(22rem, 36cqw, 26rem)" },
  },
});
globalStyle(`${root} .photo--siegeln`, {
  "@media": { "(max-width: 59.9375em)": { margin: "2.2588rem calc(-1 * var(--edge)) 0 0" } },
});
globalStyle(`${root} .compiled__wide`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", margin: "2.2588rem 0 0" } },
});
globalStyle(`${root} .compiled__wide .wax--after`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0 0 1.5059rem" } },
});
globalStyle(`${root} .compiled__wide .wax--catalog figcaption`, {
  "@media": { "(max-width: 59.9375em)": { paddingLeft: "0" } },
});
globalStyle(`${root} .cranes`, {
  "@media": { "(max-width: 59.9375em)": { width: "4.6rem", top: "-0.5rem !important" } },
});
globalStyle(`${root} .arrival .cranes`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .note--fail`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      left: "auto",
      right: "auto",
      top: "auto",
      bottom: "auto",
      width: "auto",
    },
  },
});
globalStyle(`${root} .bridge--handover`, {
  "@media": { "(max-width: 59.9375em)": { height: "auto" } },
});
globalStyle(`${root} .photo--handover`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      width: "auto",
      margin: "0 calc(-1 * var(--edge)) 0 0",
      transform: "none",
    },
  },
});
globalStyle(`${root} .bridge--handover[data-to] .bridge__say`, {
  "@media": { "(max-width: 59.9375em)": { left: "auto", bottom: "auto", maxWidth: "none" } },
});
globalStyle(`${root} .crossing`, { "@media": { "(max-width: 59.9375em)": { margin: "0" } } });
globalStyle(`${root} .crossing img`, {
  "@media": { "(max-width: 59.9375em)": { height: "54vw" } },
});
globalStyle(`${root} .photo--carriers img`, {
  "@media": { "(max-width: 59.9375em)": { aspectRatio: "16 / 10", objectPosition: "50% 100%" } },
});
globalStyle(`${root} .ask--machine .ask__body`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .ask--machine .photo--evening`, {
  "@media": {
    "(max-width: 59.9375em)": { margin: "0 calc(-1 * var(--edge)) 1.8rem 0", transform: "none" },
  },
});
globalStyle(`${root} .ask--machine .states > div`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .ask__head`, { "@media": { "(max-width: 59.9375em)": { display: "block" } } });
/* Version 4: four type roles, smaller headlines, shelves, the size bar */
globalStyle(
  `${root} h1, ${root} .close h2, ${root} .pull b, ${root} .matrix__num b, ${root} .shelf__key`,
  {
    fontFamily: "var(--display)",
    fontWeight: "400",
    fontStyle: "normal",
    fontSynthesis: "none",
    textTransform: "uppercase",
  },
);
globalStyle(`${root} h1, ${root} .close h2`, { lineHeight: "1.12", letterSpacing: "0.045em" });
globalStyle(`${root} h1 em, ${root} .close h2 em`, { fontStyle: "normal" });
globalStyle(`${root} .pull b, ${root} .matrix__num b, ${root} .shelf__key`, {
  letterSpacing: "0.01em",
});
globalStyle(`${root} .close h2`, { fontSize: "min(var(--step-5), 3.6vw)" });
globalStyle(
  `${root} h2, ${root} .q summary, ${root} .behind__lead, ${root} .ask__lead, ${root} .later__lead`,
  { fontFamily: "var(--voice)", fontWeight: "400", fontSynthesis: "none" },
);
globalStyle(`${root} h2`, { lineHeight: "1.16", letterSpacing: "-0.012em" });
globalStyle(
  `${root} .bridge__say, ${root} .ask__on, ${root} .measure-so, ${root} .fit__sub, ${root} .note__foot, ${root} .note--fail p:last-child, ${root} .trips__get, ${root} .tag b, ${root} .tag__soft, ${root} .slip__sentence, ${root} .close__pair, ${root} .pull span, ${root} .moments li::before, ${root} .qbead, ${root} .quote blockquote p`,
  { fontSynthesis: "none", letterSpacing: "0" },
);
globalStyle(`${root} .bridge__say`, { fontSize: "calc(var(--step-1) * 1.04)", lineHeight: "1.38" });
globalStyle(`${root} .ask__on`, { fontSize: "calc(var(--step-1) * 1.04)", lineHeight: "1.4" });
globalStyle(`${root} .slip__sentence, ${root} .tag b`, { letterSpacing: "-0.005em" });
globalStyle(`${root} h3`, { fontFamily: "var(--sans)", fontWeight: "600" });
globalStyle(`${root} .rows dt, ${root} .states dt, ${root} .others dt, ${root} .matrix__num`, {
  fontWeight: "500",
});
globalStyle(
  `${root} .small, ${root} .measure-claim .small, ${root} .fired .small, ${root} .matrix__head > p:not(.matrix__num), ${root} .places__note, ${root} .moments__note, ${root} .others__measured, ${root} .fineprint, ${root} .close__stuck, ${root} .namenote p`,
  { fontSize: "var(--step--1)", lineHeight: "1.55" },
);
globalStyle(`${root} .matrix__head > p:not(.matrix__num)`, { color: "#dcd8c6" });
globalStyle(`${root} .moments__note`, {
  margin: "0.4rem 0 0 2.5778rem",
  maxWidth: "27rem",
  color: "#dcd8c6 !important",
});
globalStyle(`${root} .moments__note .sign`, { display: "table", marginTop: "0.45rem" });
/* The race: React Intl is a row like the others, with a note behind an asterisk */
globalStyle(`${root} .star`, {
  display: "inline-grid",
  placeItems: "center",
  width: "1.45em",
  height: "1.45em",
  marginLeft: "0.35em",
  padding: "0.42em 0 0",
  cursor: "pointer",
  border: "0",
  borderRadius: "50%",
  background: "#fff3e6",
  color: "var(--clay-deep)",
  font: "600 1.05em/1 var(--sans)",
  verticalAlign: "-0.2em",
  transition: "background-color 0.15s ease, scale 0.15s ease",
});
globalStyle(`${root} .star:hover, ${root} .star:focus-visible`, {
  background: "#fff",
  scale: "1.12",
});
/* The size bar: what is inside, to scale */
globalStyle(`${root} .fired--weight .measure-claim`, { gridColumn: "3 / 4", gridRow: "1" });
globalStyle(`${root} .fired--weight .fired__grid`, { rowGap: "clamp(1.9rem, 3.4cqw, 2.8rem)" });
globalStyle(`${root} .size-why`, { gridColumn: "6 / 7", gridRow: "1", alignSelf: "end" });
globalStyle(`${root} .size-why p`, { maxWidth: "26.6667rem" });
globalStyle(`${root} .size-why p:last-child`, { marginBottom: "0" });
globalStyle(`${root} .sizebar`, { gridColumn: "3 / 7", gridRow: "2", margin: "0", minWidth: "0" });
globalStyle(`${root} .sizebar .measure-kind`, { marginBottom: "1.1rem" });
globalStyle(`${root} .sizebar__chart`, {
  position: "relative",
  paddingBottom: "0.2rem",
  background:
    "linear-gradient(to right, rgba(247, 240, 225, 0.22) 1px, transparent 1px) 0 0 / calc(100% / 6) 100%",
  borderRight: "1px solid rgba(247, 240, 225, 0.22)",
});
globalStyle(`${root} .sizebar__row`, { display: "flex", alignItems: "stretch", height: "3.1rem" });
globalStyle(`${root} .sizebar__row--catalog`, { marginTop: "1.5rem", alignItems: "center" });
globalStyle(`${root} .seg`, {
  flex: "none",
  width: "var(--w)",
  minWidth: "0",
  display: "flex",
  alignItems: "center",
  gap: "0.6em",
  padding: "0 0.8rem",
  overflow: "hidden",
  whiteSpace: "nowrap",
  font: "400 var(--step--1)/1 var(--sans)",
  color: "#2b170c",
});
globalStyle(`${root} .seg b`, { fontWeight: "600" });
globalStyle(`${root} .seg i`, {
  font: "500 var(--step--1)/1 var(--mono)",
  fontStyle: "normal",
  fontVariantNumeric: "tabular-nums",
});
globalStyle(`${root} .seg em`, { fontStyle: "normal" });
globalStyle(`${root} .seg--rest i`, { padding: "0.28em 0.5em", background: "#7f3219" });
globalStyle(`${root} .sizebar .seg--core`, { padding: "0", gap: "0", background: "none" });
globalStyle(`${root} .part`, {
  flex: "0 0 var(--p)",
  minWidth: "0",
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.5em",
  boxShadow: "inset -2px 0 0 #86361d",
});
globalStyle(`${root} .part b`, { font: "600 var(--step-0)/1 var(--sans)" });
globalStyle(`${root} .part i`, { fontSize: "var(--step--2)", fontWeight: "400" });
globalStyle(`${root} .part--1`, { background: "#fbf5e8" });
globalStyle(`${root} .part--2`, { background: "#f1e5cb" });
globalStyle(`${root} .part--3`, { background: "#e7d6b4" });
globalStyle(`${root} .part--4`, { background: "#dcc79f" });
globalStyle(`${root} .part--5`, { background: "#d1b88a" });
globalStyle(`${root} .seg--react`, {
  background: "#e2a988",
  justifyContent: "center",
  padding: "0",
});
globalStyle(`${root} .seg--rest`, {
  justifyContent: "center",
  padding: "0",
  color: "#fff5ea",
  background:
    "repeating-linear-gradient(-45deg, rgba(247, 240, 225, 0.3) 0 5px, rgba(247, 240, 225, 0.08) 5px 11px)",
  boxShadow: "inset 0 0 0 1.5px rgba(251, 236, 224, 0.75)",
});
globalStyle(`${root} .seg--catalog`, {
  height: "3.1rem",
  justifyContent: "center",
  padding: "0",
  background: "var(--note-tex), #f7ead0",
  outline: "1.5px dotted rgba(47, 38, 32, 0.5)",
  outlineOffset: "-5px",
  boxShadow: "0 10px 16px -12px rgba(30, 10, 4, 0.8)",
  color: "var(--ink)",
});
globalStyle(`${root} .sizebar__beside`, {
  paddingLeft: "0.9rem",
  font: "italic 400 var(--step-0)/1.3 var(--voice)",
  color: "#fff5ea",
});
globalStyle(`${root} .sizebar__span`, {
  width: "var(--w)",
  margin: "0",
  font: "400 var(--step--1)/1.2 var(--sans)",
  color: "#fff5ea",
  textAlign: "center",
});
globalStyle(`${root} .sizebar__span span`, { display: "block" });
globalStyle(`${root} .sizebar__span--core span`, { paddingBottom: "0.3rem" });
globalStyle(`${root} .sizebar__span--core::after, ${root} .sizebar__span--client::before`, {
  content: '""',
  display: "block",
  height: "0.45rem",
  border: "1.5px solid rgba(251, 236, 224, 0.8)",
});
globalStyle(`${root} .sizebar__span--core::after`, { borderBottom: "0", marginBottom: "0.3rem" });
globalStyle(`${root} .sizebar__span--client::before`, { borderTop: "0", marginTop: "0.3rem" });
globalStyle(`${root} .sizebar__span--client span`, { paddingTop: "0.3rem" });
globalStyle(`${root} .sizebar__scale`, {
  position: "relative",
  height: "1.5rem",
  margin: "1.1rem 0 0",
  borderTop: "1px solid rgba(247, 240, 225, 0.45)",
  font: "400 var(--step--2)/1 var(--mono)",
  color: "var(--small)",
});
globalStyle(`${root} .sizebar__scale span`, {
  position: "absolute",
  top: "0.5rem",
  transform: "translateX(-50%)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .sizebar__scale span::before`, {
  content: '""',
  position: "absolute",
  left: "50%",
  bottom: "calc(100% + 0.25rem)",
  height: "0.3rem",
  width: "1px",
  background: "rgba(247, 240, 225, 0.6)",
});
globalStyle(`${root} .sizebar__scale span:nth-child(1)`, { left: "0", transform: "none" });
globalStyle(`${root} .sizebar__scale span:nth-child(1)::before`, { left: "0" });
globalStyle(`${root} .sizebar__scale span:nth-child(2)`, { left: "16.667%" });
globalStyle(`${root} .sizebar__scale span:nth-child(3)`, { left: "33.333%" });
globalStyle(`${root} .sizebar__scale span:nth-child(4)`, { left: "50%" });
globalStyle(`${root} .sizebar__scale span:nth-child(5)`, { left: "66.667%" });
globalStyle(`${root} .sizebar__scale span:nth-child(6)`, { left: "83.333%" });
globalStyle(`${root} .sizebar__scale span:nth-child(7)`, {
  left: "auto",
  right: "0",
  transform: "none",
});
globalStyle(`${root} .sizebar__scale span:nth-child(7)::before`, { left: "auto", right: "0" });
globalStyle(`${root} .sizebar__keyhead`, {
  margin: "1.7rem 0 0",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
  color: "var(--small)",
});
globalStyle(`${root} .sizebar__key`, {
  listStyle: "none",
  margin: "0.9rem 0 0",
  padding: "0",
  display: "grid",
  gap: "1.2rem 2.4cqw",
});
globalStyle(`${root} .sizebar__key--core`, { gridTemplateColumns: "repeat(5, minmax(0, 1fr))" });
globalStyle(`${root} .sizebar__key--rest`, {
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  marginTop: "1.4rem",
  paddingTop: "1.2rem",
  borderTop: "1px solid rgba(247, 240, 225, 0.3)",
});
globalStyle(`${root} .sizebar__key li`, {
  position: "relative",
  paddingLeft: "1.75rem",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
});
globalStyle(`${root} .sizebar__key p`, { margin: "0" });
globalStyle(`${root} .sizebar__key strong`, { fontWeight: "600" });
globalStyle(`${root} .sizebar__key--core p:first-of-type`, {
  marginBottom: "0.25rem",
  lineHeight: "1.3",
});
globalStyle(`${root} .sizebar__key--core strong`, { display: "block", fontSize: "var(--step-0)" });
globalStyle(`${root} .sizebar__key .num`, {
  font: "400 var(--step--2)/1.4 var(--mono)",
  whiteSpace: "nowrap",
  color: "var(--small)",
});
globalStyle(`${root} .sizebar__key--rest .num`, { margin: "0 0.35em 0 0.2em", color: "inherit" });
globalStyle(`${root} .key`, {
  position: "absolute",
  left: "0",
  top: "0.16rem",
  width: "1.2rem",
  height: "1.2rem",
  display: "grid",
  placeItems: "center",
  font: "600 var(--step--2)/1 var(--sans)",
  color: "#2b170c",
});
globalStyle(`${root} .sizebar__key--rest .key`, {
  top: "0.22rem",
  width: "0.95rem",
  height: "0.95rem",
});
globalStyle(`${root} .key--1`, { background: "#fbf5e8" });
globalStyle(`${root} .key--2`, { background: "#f1e5cb" });
globalStyle(`${root} .key--3`, { background: "#e7d6b4" });
globalStyle(`${root} .key--4`, { background: "#dcc79f" });
globalStyle(`${root} .key--5`, { background: "#d1b88a" });
globalStyle(`${root} .key--react`, { background: "#e2a988" });
globalStyle(`${root} .key--rest`, {
  background:
    "repeating-linear-gradient(-45deg, rgba(247, 240, 225, 0.5) 0 3px, rgba(247, 240, 225, 0.1) 3px 6px)",
  boxShadow: "inset 0 0 0 1.5px rgba(251, 236, 224, 0.8)",
});
globalStyle(`${root} .key--catalog`, {
  background: "var(--note-tex), #f7ead0",
  outline: "1px dotted rgba(47, 38, 32, 0.6)",
  outlineOffset: "-3px",
});
globalStyle(`${root} .size-small`, {
  gridColumn: "3 / 4",
  gridRow: "3",
  margin: "0 !important",
  maxWidth: "29rem",
});
globalStyle(`${root} .fired--weight .fired__signs`, {
  gridColumn: "6 / 7",
  gridRow: "3",
  margin: "0",
});
globalStyle(`${root} .sizebar.is-armed .seg`, {
  transform: "scaleX(0)",
  transformOrigin: "left center",
  transition: "transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1)",
});
globalStyle(`${root} .sizebar.is-armed.is-in .seg`, { transform: "scaleX(1)" });
globalStyle(`${root} .sizebar.is-armed .seg--react`, { transitionDelay: "0.45s" });
globalStyle(`${root} .sizebar.is-armed .seg--rest`, { transitionDelay: "0.7s" });
globalStyle(`${root} .sizebar.is-armed .seg--catalog`, { transitionDelay: "1s" });
/* Frameworks with their logos */
globalStyle(`${root} .logo`, {
  flex: "none",
  display: "inline-grid",
  placeItems: "center",
  width: "2.05rem",
  height: "2.05rem",
  borderRadius: "0.4rem",
  background: "#fdfbf5",
  boxShadow: "0 1px 0 rgba(0, 0, 0, 0.28), inset 0 0 0 1px rgba(22, 36, 47, 0.1)",
});
globalStyle(`${root} .logo img`, { width: "1.28rem", height: "1.28rem", objectFit: "contain" });
globalStyle(`${root} .logo--s`, { width: "1.6rem", height: "1.6rem", borderRadius: "0.32rem" });
globalStyle(`${root} .logo--s img`, { width: "1rem", height: "1rem" });
globalStyle(`${root} .logos`, {
  listStyle: "none",
  margin: "0.2rem 0 1rem",
  padding: "0",
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0.2rem 1.6rem",
});
globalStyle(`${root} .logos a`, {
  display: "flex",
  alignItems: "center",
  gap: "0.7rem",
  padding: "0.34rem 0",
  color: "#fbf7ea",
  textDecoration: "none",
  font: "500 var(--step-0)/1.25 var(--sans)",
});
globalStyle(`${root} .logos a > span:last-child`, {
  textDecoration: "underline",
  textDecorationColor: "rgba(251, 247, 234, 0.4)",
  textDecorationThickness: "1px",
  textUnderlineOffset: "0.26em",
});
globalStyle(`${root} .logos a:hover > span:last-child`, { textDecorationColor: "currentColor" });
globalStyle(`${root} .logos small`, {
  display: "inline-block",
  marginLeft: "0.4em",
  fontSize: "var(--step--2)",
  fontWeight: "400",
  color: "#dcd8c6",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .matrix thead th:first-child`, { width: "20%" });
globalStyle(`${root} .matrix tbody th`, { fontWeight: "500" });
globalStyle(`${root} .fw`, { display: "flex", alignItems: "center", gap: "0.55rem" });
globalStyle(`${root} .dt-logos`, { display: "flex", gap: "0.4rem", marginTop: "0.6rem" });
/* "And in two years?": two shelves */
globalStyle(`${root} .later__lead`, { marginBottom: "0" });
globalStyle(`${root} .later__grid`, {
  display: "grid",
  gridTemplateColumns: "30fr 58fr",
  columnGap: "6cqw",
  alignItems: "start",
  marginTop: "clamp(2.2rem, 4.5cqw, 3.4rem)",
});
globalStyle(`${root} .photo--shelf`, { margin: "0.3rem 0 0", transform: "rotate(-1.4deg)" });
globalStyle(`${root} .photo--shelf img`, {
  width: "100%",
  boxShadow: "0 22px 32px -24px rgba(30, 40, 20, 0.7)",
});
globalStyle(`${root} .shelves`, { display: "grid", gap: "clamp(2.2rem, 4cqw, 3rem)" });
globalStyle(`${root} .shelf__label`, {
  display: "inline-block",
  margin: "0",
  padding: "0.3rem 0.9rem 0.34rem 1.7rem",
  position: "relative",
  background: "var(--clay-tex), var(--clay)",
  color: "#fff3e6",
  clipPath: "polygon(0.72rem 0, 100% 0, 100% 100%, 0.72rem 100%, 0 50%)",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
});
globalStyle(`${root} .shelf__label::before`, {
  content: '""',
  position: "absolute",
  left: "0.8rem",
  top: "50%",
  width: "6px",
  height: "6px",
  marginTop: "-3px",
  borderRadius: "50%",
  background: "var(--sage)",
});
globalStyle(`${root} .shelf__row`, {
  position: "relative",
  listStyle: "none",
  margin: "0",
  padding: "1.25rem 0 1.9rem",
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "1.6rem 3.4cqw",
});
globalStyle(`${root} .shelf__row--3`, { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" });
globalStyle(`${root} .shelf__row::after`, {
  content: '""',
  position: "absolute",
  left: "-1.1rem",
  right: "-1.1rem",
  bottom: "0",
  height: "0.62rem",
  borderRadius: "1px",
  background: "linear-gradient(#9b7a53, #7b5c3d 52%, #5d452e)",
  boxShadow: "0 12px 16px -9px rgba(40, 26, 12, 0.6), inset 0 1px 0 rgba(255, 240, 215, 0.3)",
});
globalStyle(`${root} .shelf__row li`, { fontSize: "var(--step--1)", lineHeight: "1.55" });
globalStyle(`${root} .shelf__row p`, { margin: "0" });
globalStyle(`${root} .shelf__key`, {
  margin: "0 0 0.55rem !important",
  fontSize: "clamp(2.1rem, 3.7cqw, var(--step-5))",
  lineHeight: "1",
  color: "var(--green-deep)",
});
globalStyle(`${root} .shelf__name`, {
  marginBottom: "0.25rem !important",
  font: "600 var(--step-0)/1.3 var(--sans)",
});
globalStyle(`${root} .shelf__row .signs`, {
  marginTop: "0.55rem",
  display: "grid",
  gap: "0.25rem",
});
globalStyle(`${root} .origin`, {
  marginTop: "clamp(2.8rem, 6cqw, 4.4rem)",
  display: "grid",
  gridTemplateColumns: "40fr 46fr",
  columnGap: "6cqw",
  alignItems: "start",
});
globalStyle(`${root} .origin__text > p`, { margin: "0", maxWidth: "27.5556rem" });
globalStyle(`${root} .namenote`, {
  display: "flex",
  alignItems: "center",
  gap: "1rem",
  margin: "2.4rem 0 0 0.6rem",
});
globalStyle(`${root} .namenote img`, {
  flex: "none",
  width: "6.6rem",
  transform: "rotate(-2deg)",
  boxShadow: "0 12px 18px -12px rgba(30, 40, 20, 0.7)",
});
globalStyle(`${root} .namenote p`, { margin: "0", color: "#36443a" });
globalStyle(`${root} .namenote .note__head`, {
  display: "block",
  marginBottom: "0.2rem",
  color: "var(--green-text)",
});
/* The quotation, with its author */
globalStyle(`${root} .quote`, { margin: "0" });
globalStyle(`${root} .quote blockquote`, { margin: "0" });
globalStyle(`${root} .quote blockquote p`, {
  margin: "0",
  font: "italic 400 clamp(1.4rem, 2.4cqw, var(--step-3))/1.26 var(--voice)",
  color: "var(--green-deep)",
  textWrap: "balance",
});
globalStyle(`${root} .quote figcaption`, {
  display: "flex",
  alignItems: "center",
  gap: "0.95rem",
  marginTop: "1.3rem",
});
globalStyle(`${root} .quote__face`, {
  flex: "none",
  width: "4.4rem",
  height: "4.4rem",
  borderRadius: "50%",
  objectFit: "cover",
  boxShadow: "0 0 0 3px var(--sage), 0 0 0 4.5px var(--green)",
});
globalStyle(`${root} .quote__who`, {
  display: "block",
  fontSize: "var(--step--1)",
  lineHeight: "1.45",
  color: "#36443a",
});
globalStyle(`${root} .quote__who b`, {
  display: "block",
  fontSize: "var(--step-0)",
  color: "var(--ink)",
});
globalStyle(`${root} h1`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "3.2vw" } },
});
globalStyle(`${root} .sizebar__key--core`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    },
  },
});
globalStyle(`${root} .shelf__row--3`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    },
  },
});
globalStyle(`${root} .later__grid`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { gridTemplateColumns: "26fr 60fr" } },
});
globalStyle(`${root} h1`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "min(var(--step-5), 8.4vw)" } },
});
globalStyle(`${root} h2`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step-3)" } },
});
globalStyle(`${root} .close h2`, {
  "@media": {
    "(max-width: 59.9375em)": { fontSize: "min(var(--step-4), calc((100vw - 2.2222rem) / 14.3))" },
  },
});
globalStyle(`${root} .screen--es h3, ${root} .screen--fr h3`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step-0)" } },
});
globalStyle(`${root} .bridge__say, ${root} .bridge[data-to] .bridge__say, ${root} .ask__on`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step-1)" } },
});
globalStyle(`${root} .size-why, ${root} .sizebar, ${root} .size-small`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "2.2rem !important" } },
});
globalStyle(`${root} .fired--weight .fired__signs`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.1rem" } },
});
globalStyle(`${root} .seg`, { "@media": { "(max-width: 59.9375em)": { padding: "0 0.5rem" } } });
globalStyle(`${root} .seg--react i, ${root} .seg em, ${root} .part i`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .sizebar__beside`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step--1)", paddingLeft: "0.6rem" } },
});
globalStyle(`${root} .sizebar__span`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "var(--step--2)" } },
});
globalStyle(`${root} .sizebar__scale span:nth-child(even)`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .sizebar__key--core, ${root} .sizebar__key--rest`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)", gap: "1rem" } },
});
globalStyle(`${root} .logos`, { "@media": { "(max-width: 59.9375em)": { gap: "0.1rem 0.9rem" } } });
globalStyle(`${root} .logos a`, {
  "@media": { "(max-width: 59.9375em)": { gap: "0.55rem", fontSize: "var(--step--1)" } },
});
globalStyle(`${root} .logos small`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", margin: "0" } },
});
globalStyle(`${root} .matrix thead th:first-child`, {
  "@media": { "(max-width: 59.9375em)": { width: "32%" } },
});
globalStyle(`${root} .matrix thead th`, {
  "@media": { "(max-width: 59.9375em)": { letterSpacing: "-0.01em" } },
});
globalStyle(`${root} .fw`, { "@media": { "(max-width: 59.9375em)": { gap: "0.4rem" } } });
globalStyle(`${root} .moments__note`, {
  "@media": { "(max-width: 59.9375em)": { marginLeft: "2.5778rem" } },
});
globalStyle(`${root} .later__grid, ${root} .origin`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .photo--shelf`, {
  "@media": {
    "(max-width: 59.9375em)": { width: "62%", margin: "2rem 0 0 auto", transform: "none" },
  },
});
globalStyle(`${root} .namenote`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.6rem 0 2.4rem" } },
});
globalStyle(`${root} .shelf__row, ${root} .shelf__row--3`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .shelf__row::after`, {
  "@media": { "(max-width: 59.9375em)": { left: "-0.5rem", right: "-0.5rem" } },
});
globalStyle(`${root} .quote`, { "@media": { "(max-width: 59.9375em)": { marginTop: "2.2rem" } } });
/* Version 5: the lintel and its seal, docked stop labels, a thread that draws with the scroll */
globalStyle(`${root} .opening__text`, {
  "@media": { "(min-width: 60em)": { paddingTop: "clamp(5rem, 7.4vw, 6.1rem)" } },
});
globalStyle(`${root} .opening__text`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingTop: "4.2rem" } },
});
globalStyle(`${root} .opening__text`, {
  "@media": { "(max-width: 59.9375em)": { paddingTop: "2.1rem" } },
});
globalStyle(
  `html:not(.is-still) ${root} :is(.bridge, .bridge__foot, .station, .fired, .crossing, .close__head)`,
  {
    "@supports": {
      "(animation-timeline: view()) and (animation-range: entry-crossing 0% entry-crossing 100%)": {
        "@media": {
          "screen and (prefers-reduced-motion: no-preference)": {
            viewTimeline: "--thread block",
            viewTimelineInset: "0% 42%",
          },
        },
      },
    },
  },
);
globalStyle(
  `html:not(.is-still) ${root} .rail > i, html:not(.is-still) ${root} .bridge__draw, html:not(.is-still) ${root} .bridge__draw > .bridge__line`,
  {
    "@supports": {
      "(animation-timeline: view()) and (animation-range: entry-crossing 0% entry-crossing 100%)": {
        "@media": {
          "screen and (prefers-reduced-motion: no-preference)": {
            willChange: "transform",
            animation: "thread-pull linear both",
            animationTimeline: "--thread",
            animationRange: "entry-crossing 0% entry-crossing 100%",
          },
        },
      },
    },
  },
);
globalStyle(`html:not(.is-still) ${root} .bridge__draw > .bridge__line`, {
  "@supports": {
    "(animation-timeline: view()) and (animation-range: entry-crossing 0% entry-crossing 100%)": {
      "@media": {
        "screen and (prefers-reduced-motion: no-preference)": { animationName: "thread-hold" },
      },
    },
  },
});
/* Version 6: the sentence lives on. Stops VII to XII */
globalStyle(`${root} .arrival`, {
  paddingBottom: "calc(var(--shore) + 0.4rem)",
  WebkitMask:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 70V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v50Z'/%3E%3C/svg%3E\") top center / 100% var(--shore) no-repeat,\n    url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 0V34c130 18 230-12 360 0s210 30 350 16 220-34 350-18 230 10 340 0V0Z'/%3E%3C/svg%3E\") bottom center / 100% var(--shore) no-repeat,\n    linear-gradient(#000, #000) 0 calc(var(--shore) - 1px) / 100% calc(100% - 2 * var(--shore) + 2px) no-repeat",
  mask: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 70V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v50Z'/%3E%3C/svg%3E\") top center / 100% var(--shore) no-repeat,\n    url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 70' preserveAspectRatio='none'%3E%3Cpath d='M0 0V34c130 18 230-12 360 0s210 30 350 16 220-34 350-18 230 10 340 0V0Z'/%3E%3C/svg%3E\") bottom center / 100% var(--shore) no-repeat,\n    linear-gradient(#000, #000) 0 calc(var(--shore) - 1px) / 100% calc(100% - 2 * var(--shore) + 2px) no-repeat",
});
globalStyle(`${root} .station--read`, { paddingBottom: "2.2rem" });
/* The hinge: one sentence is a thread, an app is a cloth */
globalStyle(`${root} .station--hinge`, {
  paddingTop: "0.6rem",
  paddingBottom: "clamp(2.4rem, 5cqw, 4rem)",
});
globalStyle(`${root} .hinge`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 8",
  display: "grid",
  gridTemplateColumns: "minmax(0, 40fr) minmax(0, 44fr)",
  columnGap: "8cqw",
  rowGap: "1.6rem",
  paddingRight: "4cqw",
});
globalStyle(`${root} .hinge__line`, {
  gridColumn: "1 / -1",
  margin: "0",
  maxWidth: "18em",
  font: "400 clamp(1.6rem, 3.1cqw, 2.5rem)/1.14 var(--voice)",
  letterSpacing: "-0.012em",
  textWrap: "balance",
  color: "#fbf7ea",
});
globalStyle(`${root} .hinge__text`, { display: "contents" });
globalStyle(`${root} .hinge__text p`, { margin: "0", color: "#ece7d6" });
globalStyle(`${root} .hinge__turn`, {
  font: "400 var(--step-1)/1.45 var(--voice)",
  color: "#fbf7ea !important",
});
globalStyle(`${root} .hinge__turn span`, {
  display: "block",
  marginTop: "0.7rem",
  font: "400 var(--step--1)/1.5 var(--sans)",
  color: "#dcd8c6",
});
globalStyle(`${root} .crossings`, {
  position: "relative",
  gridColumn: "1 / -1",
  marginTop: "2.2rem",
  paddingTop: "3.6rem",
});
globalStyle(`${root} .crossings__thread`, {
  position: "absolute",
  zIndex: "1",
  left: "0",
  right: "0",
  top: "1.25rem",
  height: "2.2px",
  margin: "0",
  borderRadius: "2px",
  background: "var(--clay-light)",
});
globalStyle(`${root} .tag--small`, {
  width: "max-content",
  whiteSpace: "nowrap",
  position: "absolute",
  right: "0",
  top: "50%",
  padding: "0.3rem 0.8rem 0.36rem 1.7rem",
  transform: "translateY(-50%) rotate(-1.5deg)",
  clipPath: "polygon(0.72rem 0, 100% 0, 100% 100%, 0.72rem 100%, 0 50%)",
});
globalStyle(`${root} .tag--small::before`, {
  left: "0.78rem",
  width: "6px",
  height: "6px",
  marginTop: "-3px",
  background: "var(--green-deep)",
});
globalStyle(`${root} .tag--small b`, { fontSize: "var(--step-0)" });
globalStyle(`${root} .crossings ol`, {
  listStyle: "none",
  margin: "0",
  padding: "0",
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "1.4rem 3cqw",
});
globalStyle(`${root} .crossings li`, {
  position: "relative",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  color: "#ece7d6",
});
globalStyle(`${root} .crossings li::before`, {
  content: '""',
  position: "absolute",
  left: "0.9rem",
  top: "-3.6rem",
  width: "7px",
  height: "2.9rem",
  borderRadius: "3px",
  background: "#7b8960",
  boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.18)",
});
globalStyle(`${root} .crossings li:nth-child(odd)::before`, { zIndex: "2" });
globalStyle(`${root} .crossings li::after`, {
  content: '""',
  position: "absolute",
  left: "calc(0.9rem - 2px)",
  top: "calc(-2.35rem - 4.5px)",
  width: "11px",
  height: "11px",
  borderRadius: "50%",
  background: "#fbd3b8",
  boxShadow: "0 0 0 2.5px var(--green-deep)",
  zIndex: "3",
});
globalStyle(`${root} .crossings strong`, {
  display: "block",
  marginBottom: "0.15rem",
  fontSize: "var(--step-0)",
  fontWeight: "600",
  color: "#fffaf0",
});
globalStyle(`${root} .crossings__note`, {
  maxWidth: "44rem",
  margin: "1.7rem 0 0",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  color: "#dcd8c6",
});
globalStyle(`${root} .crossings__note .sign`, { marginLeft: "0.4rem" });
/* VII: the weave */
globalStyle(`${root} .station--woven`, { paddingBottom: "2.4rem" });
globalStyle(`${root} .woven__count`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "6 / 7",
  gridRow: "1",
  alignSelf: "end",
});
globalStyle(`${root} .woven__count p:last-child`, {
  margin: "0",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  color: "#dcd8c6",
});
globalStyle(`${root} .woven__count .matrix__num`, { marginBottom: "0.7rem" });
globalStyle(`${root} .loom`, {
  position: "relative",
  margin: "0 4cqw 0 6cqw",
  vars: { "--head": "10.4rem", "--row": "7.3rem", "--weft": "#66744b" },
});
globalStyle(`${root} .loom__how`, {
  position: "absolute",
  zIndex: "2",
  left: "0",
  top: "0",
  width: "19cqw",
  height: "var(--head)",
  paddingLeft: "2.2cqw",
});
globalStyle(`${root} .loom__how .signs`, { marginTop: "0.5rem" });
globalStyle(`${root} .loom__how p`, {
  margin: "0",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  color: "#dcd8c6",
});
globalStyle(`${root} .weave`, {
  position: "relative",
  width: "100%",
  display: "grid",
  gridTemplateColumns: "20cqw repeat(10, minmax(0, 1fr))",
  gridTemplateRows: "var(--head) repeat(4, var(--row))",
  gridAutoFlow: "column",
  borderCollapse: "collapse",
});
globalStyle(`${root} .weave thead, ${root} .weave tbody, ${root} .weave tr`, {
  display: "contents",
});
globalStyle(`${root} .weave caption`, { position: "absolute" });
globalStyle(`${root} .weave th, ${root} .weave td`, {
  position: "relative",
  display: "block",
  padding: "0",
  fontWeight: "400",
  textAlign: "left",
});
globalStyle(`${root} .weave::before`, {
  content: '""',
  position: "absolute",
  zIndex: "4",
  left: "-0.5rem",
  right: "-1.2cqw",
  top: "calc(var(--head) - 0.38rem)",
  height: "0.76rem",
  borderRadius: "2px",
  background: "linear-gradient(#a2805a, #7b5c3d 55%, #5a422c)",
  boxShadow: "0 10px 14px -8px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 240, 215, 0.35)",
});
globalStyle(`${root} .weave::after`, {
  content: '""',
  position: "absolute",
  zIndex: "5",
  left: "-7px",
  top: "calc(var(--head) - 7px)",
  width: "14px",
  height: "14px",
  borderRadius: "50%",
  background: "var(--green-deep)",
  border: "2.4px solid var(--clay-light)",
});
globalStyle(`${root} .warp`, {
  display: "flex !important",
  alignItems: "flex-end",
  justifyContent: "center",
  paddingBottom: "1.05rem !important",
});
globalStyle(`${root} .warp a`, {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.4rem",
  color: "#fbf7ea",
  textDecoration: "none",
  font: "500 var(--step--2)/1.2 var(--sans)",
  textAlign: "center",
});
globalStyle(`${root} .warp a > span:last-child`, {
  textDecoration: "underline",
  textDecorationColor: "rgba(251, 247, 234, 0.4)",
  textDecorationThickness: "1px",
  textUnderlineOffset: "0.24em",
  textWrap: "balance",
});
globalStyle(`${root} .warp a:hover > span:last-child`, { textDecorationColor: "currentColor" });
globalStyle(`${root} .weft`, {
  display: "flex !important",
  flexDirection: "column",
  justifyContent: "center",
  gap: "0.2rem",
  paddingLeft: "2.2cqw !important",
  paddingRight: "1.4cqw !important",
});
globalStyle(`${root} .weft__name`, { font: "500 var(--step-0)/1.2 var(--sans)", color: "#fbf7ea" });
globalStyle(`${root} .weft__more`, { display: "block" });
globalStyle(`${root} .loom .weft__more code, ${root} .loom ul.addresses li code`, {
  display: "inline-block",
  padding: "0.12rem 0.6rem 0.16rem",
  borderRadius: "999px",
  background: "#fdfbf5",
  color: "var(--ink)",
  fontSize: "var(--step--2)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .loom .weft__more code b, ${root} .loom ul.addresses li code b`, {
  fontWeight: "500",
  color: "#fff",
  background: "var(--green)",
  padding: "0.02rem 0.2rem",
  borderRadius: "3px",
});
globalStyle(`${root} .weft__more > span, ${root} .addresses span`, {
  display: "block",
  marginTop: "0.25rem",
  fontSize: "var(--step--2)",
  lineHeight: "1.4",
  color: "#dcd8c6",
});
globalStyle(`${root} .weave td::before`, {
  content: '""',
  position: "absolute",
  zIndex: "1",
  left: "calc(50% - 1.2px)",
  top: "0",
  bottom: "0",
  width: "2.4px",
  background: "#eeb190",
});
globalStyle(`${root} .weave td::after`, {
  content: '""',
  position: "absolute",
  zIndex: "2",
  left: "0",
  right: "0",
  top: "calc(50% - 1.15rem)",
  height: "2.3rem",
  background: "var(--weft)",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -1px 0 rgba(0, 0, 0, 0.28)",
});
globalStyle(
  `${root} .weave tr:nth-child(odd) td:nth-child(even)::before, ${root} .weave tr:nth-child(even) td:nth-child(odd)::before`,
  { zIndex: "3" },
);
globalStyle(`${root} .weave td:last-child::before`, { bottom: "-1.2rem" });
globalStyle(`${root} .weave tr:last-child td::after`, {
  right: "-1.2cqw",
  borderRadius: "0 3px 3px 0",
});
globalStyle(`${root} .weave tr:first-child td::after`, { borderRadius: "3px 0 0 3px" });
globalStyle(`${root} .weave td a`, {
  position: "absolute",
  zIndex: "4",
  inset: "0",
  display: "grid",
  placeItems: "center",
});
globalStyle(`${root} .knot`, {
  width: "0.95rem",
  height: "0.95rem",
  borderRadius: "50%",
  background: "#fbd3b8",
  boxShadow: "0 0 0 2.5px #26331f",
  transition: "scale 0.15s ease, background-color 0.15s ease",
});
globalStyle(`${root} .weave td a:hover .knot, ${root} .weave td a:focus-visible .knot`, {
  scale: "1.35",
  background: "#fff",
});
globalStyle(`${root} .weave td a:focus-visible`, {
  outline: "3px solid #fff3e6",
  outlineOffset: "-6px",
  borderRadius: "6px",
});
globalStyle(`${root} .addresses`, { display: "none" });
globalStyle(`${root} .hem`, {
  position: "relative",
  listStyle: "none",
  margin: "0",
  padding: "2.9rem 0 0",
  display: "grid",
  gridTemplateColumns: "20cqw repeat(4, minmax(0, 1fr))",
  columnGap: "1.3cqw",
  alignItems: "stretch",
});
globalStyle(`${root} .hem::before`, {
  content: '""',
  position: "absolute",
  left: "20cqw",
  right: "-1.2cqw",
  top: "1.2rem",
  height: "0.42rem",
  borderRadius: "2px",
  background: "var(--weft)",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -1px 0 rgba(0, 0, 0, 0.28)",
});
globalStyle(`${root} .hem li`, {
  position: "relative",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
});
globalStyle(`${root} .hem p`, { margin: "0" });
globalStyle(`${root} .hem__name`, {
  margin: "0 0 0.35rem",
  font: "500 var(--step--2)/1.3 var(--sans)",
  letterSpacing: "0.13em",
  textTransform: "uppercase",
});
globalStyle(`${root} .hem .signs`, { marginTop: "0.55rem", display: "grid", gap: "0.25rem" });
globalStyle(`${root} .hem li:first-child`, {
  alignSelf: "start",
  padding: "0 1.4cqw 0 2.2cqw",
  color: "#ece7d6",
});
globalStyle(`${root} .hem li:first-child .hem__name`, { color: "var(--green-light)" });
globalStyle(`${root} .hem li:first-child code`, {
  display: "inline-block",
  margin: "0 0 0.35rem",
  padding: "0.12rem 0.6rem 0.16rem",
  border: "0",
  borderRadius: "999px",
  background: "#fdfbf5",
  color: "var(--ink)",
  fontSize: "var(--step--2)",
});
globalStyle(`${root} .hem li:not(:first-child)`, {
  zIndex: "1",
  padding: "2.1rem 1.05rem 1.1rem",
  color: "#fff3e6",
});
globalStyle(`${root} .hem li:not(:first-child)::before`, {
  content: '""',
  position: "absolute",
  zIndex: "-1",
  inset: "0",
  clipPath: "polygon(0 0.95rem, 50% 0, 100% 0.95rem, 100% 100%, 0 100%)",
  background:
    "radial-gradient(circle at 50% 1.2rem, #26331f 0 4px, transparent 4.6px), var(--clay-tex), var(--clay)",
});
globalStyle(`${root} .hem li:not(:first-child)::after`, {
  content: '""',
  position: "absolute",
  left: "calc(50% - 1.1px)",
  top: "-1.4rem",
  width: "2.2px",
  height: "2.55rem",
  background: "#eeb190",
  zIndex: "-1",
});
globalStyle(`${root} .hem li:not(:first-child) .hem__name`, { color: "#ffe9d8" });
globalStyle(`${root} .hem li:not(:first-child) .sign`, {
  color: "#fff8ef",
  textDecorationColor: "rgba(255, 248, 239, 0.55)",
});
globalStyle(`${root} .hem li:not(:first-child) :where(p) code`, {
  background: "rgba(43, 14, 4, 0.34)",
  borderColor: "rgba(255, 236, 220, 0.36)",
  color: "#fff5ea",
});
globalStyle(`${root} .hem li:not(:first-child) .term`, { textDecorationColor: "#fff3e6" });
globalStyle(`${root} .hem li:not(:first-child) .term::after`, {
  background: "#fff3e6",
  color: "var(--clay-deep)",
});
globalStyle(`${root} .bridge--gather`, { height: "clamp(11rem, 17cqw, 14rem)" });
globalStyle(`${root} .bridge.bridge--gather .bridge__say`, {
  left: "44%",
  bottom: "1.2rem",
  maxWidth: "24rem",
});
/* after the cloth: stone again */
globalStyle(`${root} .journey--after`, { paddingTop: "0.2rem" });
/* the thread comes up from under the shore */
globalStyle(`${root} .station--carried > .rail`, { top: "calc(-1 * 3.5556rem - 1rem)" });
globalStyle(`${root} .journey--after .station`, { rowGap: "clamp(2rem, 4cqw, 3rem)" });
globalStyle(
  `${root} .journey--after .station__text .ask__lead, ${root} .journey--after .station__text .later__lead`,
  { maxWidth: "29.3333rem" },
);
/* VIII: one line, four carriers */
globalStyle(`${root} .carried__entry`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "6 / 8",
  gridRow: "1",
  alignSelf: "end",
  justifySelf: "start",
  margin: "0 0 0.6rem",
  transform: "rotate(-1.2deg)",
});
globalStyle(`${root} .carried__entry .tag`, { margin: "0" });
globalStyle(`${root} .carriers`, {
  position: "relative",
  zIndex: "1",
  gridColumn: "3 / 8",
  gridRow: "2",
  containerType: "inline-size",
});
globalStyle(`${root} .carriers__photo`, { position: "relative", margin: "0" });
globalStyle(`${root} .carriers__photo img`, {
  width: "100%",
  aspectRatio: "2 / 1",
  objectFit: "cover",
  objectPosition: "50% 62%",
  boxShadow: "0 22px 32px -24px rgba(40, 26, 12, 0.65)",
});
globalStyle(`${root} .pin`, { display: "none" });
globalStyle(`${root} .carriers__tags`, {
  listStyle: "none",
  margin: "0 0 0 12cqw",
  padding: "0",
  display: "grid",
  gridTemplateColumns: "28fr 20fr 19fr 21fr",
});
globalStyle(`${root} .carrier`, {
  position: "relative",
  marginTop: "1.5rem",
  padding: "0.9rem 1.8cqw 0 0",
  borderTop: "1.5px solid var(--clay-line)",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
});
globalStyle(`${root} .carrier + .carrier`, { marginLeft: "1.2cqw" });
globalStyle(`${root} .carrier:last-child`, { paddingRight: "4cqw" });
globalStyle(`${root} .carrier::before`, {
  content: '""',
  position: "absolute",
  left: "var(--x)",
  bottom: "100%",
  width: "1.5px",
  height: "calc(var(--h) + 1.5rem)",
  background: "var(--clay-line)",
});
globalStyle(`${root} .carrier::after`, {
  content: '""',
  position: "absolute",
  left: "calc(var(--x) - 4.5px)",
  bottom: "calc(100% + var(--h) + 1.5rem - 5px)",
  width: "10.5px",
  height: "10.5px",
  borderRadius: "50%",
  background: "var(--clay)",
  boxShadow: "0 0 0 2.5px #f6f1e6",
});
globalStyle(`${root} .carrier--1`, { vars: { "--x": "10.5cqw", "--h": "15.8cqw" } });
globalStyle(`${root} .carrier--2`, { vars: { "--x": "10cqw", "--h": "18.5cqw" } });
globalStyle(`${root} .carrier--3`, { vars: { "--x": "8cqw", "--h": "20.5cqw" } });
globalStyle(`${root} .carrier--4`, { vars: { "--x": "7.5cqw", "--h": "25.8cqw" } });
globalStyle(`${root} .carrier__name`, {
  margin: "0 0 0.3rem",
  font: "600 var(--step-0)/1.3 var(--sans)",
});
globalStyle(`${root} .carrier .dt-logos`, { margin: "0 0 0.5rem" });
globalStyle(`${root} .carrier p`, { margin: "0" });
globalStyle(`${root} .carrier .signs`, { marginTop: "0.5rem", display: "grid", gap: "0.25rem" });
/* IX: kept */
globalStyle(`${root} .kept__side`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "2 / 5",
  gridRow: "1",
  margin: "0 5cqw 0 4cqw",
  display: "flex",
  alignItems: "flex-end",
  gap: "2.4cqw",
});
globalStyle(`${root} .kept__side .photo--shelf`, {
  flex: "none",
  width: "min(54%, 19rem)",
  margin: "0",
});
globalStyle(`${root} .kept__side .namenote`, { display: "block", margin: "0 0 0.6rem" });
globalStyle(`${root} .kept__side .namenote img`, { marginBottom: "0.8rem" });
globalStyle(`${root} .kept__shelves`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "2 / 8",
  gridRow: "2",
  paddingLeft: "4cqw",
});
globalStyle(`${root} .kept__shelves .shelves`, {
  gridTemplateColumns: "40cqw 38cqw",
  gap: "2.2rem 8cqw",
});
globalStyle(`${root} .kept__shelves .shelf__row--3`, { gap: "1.6rem 2cqw" });
globalStyle(`${root} .kept__origin`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 8",
  gridRow: "3",
});
globalStyle(`${root} .kept__origin .origin`, {
  marginTop: "0.6rem",
  gridTemplateColumns: "40cqw 38cqw",
  columnGap: "8cqw",
});
/* X: the house rules, cut in stone */
globalStyle(`${root} .guard`, { display: "contents" });
globalStyle(`${root} .plaque`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 5",
  gridRow: "2",
  listStyle: "none",
  margin: "0",
  padding: "1.2rem 2.1rem 1.5rem",
  background:
    "linear-gradient(rgba(238, 230, 213, 0.55), rgba(226, 216, 196, 0.62)), var(--stone-tex), #e6dcc7",
  borderRadius: "3px",
  boxShadow:
    "inset 0 2px 0 rgba(255, 255, 255, 0.75), inset 2px 0 0 rgba(255, 255, 255, 0.4), inset 0 -4px 0 rgba(60, 40, 20, 0.2), inset -3px 0 0 rgba(60, 40, 20, 0.1), 0 22px 30px -20px rgba(40, 26, 12, 0.6)",
  transform: "rotate(-0.6deg)",
});
globalStyle(`${root} .plaque li`, {
  padding: "1.15rem 0 1.2rem",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  color: "#3d352b",
});
globalStyle(`${root} .plaque li + li`, {
  borderTop: "1px solid rgba(22, 36, 47, 0.26)",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.6)",
});
globalStyle(`${root} .plaque__rule`, {
  margin: "0 0 0.45rem",
  font: "400 clamp(1.15rem, 1.9cqw, var(--step-2))/1.15 var(--display)",
  letterSpacing: "0.085em",
  textTransform: "uppercase",
  color: "#3a2a1c",
  textShadow: "0 1px 0 rgba(255, 255, 255, 0.8), 0 -1px 0 rgba(60, 40, 20, 0.22)",
});
globalStyle(`${root} .plaque p`, { margin: "0" });
globalStyle(`${root} .plaque .signs`, { marginTop: "0.5rem" });
globalStyle(`${root} .guard__cmds`, {
  position: "relative",
  zIndex: "3",
  gridColumn: "6 / 8",
  gridRow: "2",
  alignSelf: "end",
  margin: "0 6cqw 1.6rem 0",
  transform: "rotate(0.9deg)",
});
/* the longest line needs the room */
globalStyle(`${root} .guard__cmds`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { marginRight: "4cqw" } },
});
globalStyle(`${root} .guard__cmds pre`, { padding: "1.1rem clamp(0.9rem, 1.5cqw, 1.4rem) 1.2rem" });
globalStyle(`${root} .guard .photo--evening`, {
  position: "relative",
  zIndex: "1",
  gridColumn: "6 / 8",
  gridRow: "1 / 3",
  alignSelf: "start",
  width: "auto",
  margin: "0.6rem 6cqw 0 0",
  transform: "rotate(1.6deg)",
});
/* XI: weighed */
globalStyle(`${root} .weighed__band`, {
  position: "relative",
  zIndex: "1",
  gridColumn: "1 / 4",
  gridRow: "1",
  margin: "0 4.5cqw 0 calc((100cqw - 100vw) / 2)",
  alignSelf: "start",
});
globalStyle(`${root} .weighed__band img`, {
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "cover",
  objectPosition: "44% 62%",
});
globalStyle(`${root} .samples`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "1 / 8",
  gridRow: "2",
  padding: "0 4cqw 0 12cqw",
});
globalStyle(`${root} .cards`, {
  listStyle: "none",
  margin: "0",
  padding: "1.5rem 0 0",
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "3.1rem 2.4cqw",
});
globalStyle(`${root} .card`, {
  position: "relative",
  padding: "1.7rem 1.15rem 1.1rem",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  background:
    "radial-gradient(circle at 50% 0.85rem, #efe7d6 0 4px, transparent 4.6px), var(--paper-tex), var(--stone-light)",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.16), 0 16px 22px -16px rgba(40, 26, 12, 0.55)",
  transformOrigin: "50% 0",
});
globalStyle(`${root} .card`, { rotate: "var(--tilt, 0deg)" });
globalStyle(`${root} .card:nth-child(odd)`, { vars: { "--tilt": "-0.9deg" } });
globalStyle(`${root} .card:nth-child(even)`, { vars: { "--tilt": "0.7deg" } });
globalStyle(`${root} .card:nth-child(3n)`, { vars: { "--tilt": "1.3deg" } });
globalStyle(`${root} .card::before`, {
  content: '""',
  position: "absolute",
  left: "calc(50% - 1px)",
  top: "-1.05rem",
  width: "2px",
  height: "1.95rem",
  background: "var(--clay-line)",
});
globalStyle(`${root} .card::after`, {
  content: '""',
  position: "absolute",
  left: "-1.2cqw",
  right: "-1.2cqw",
  top: "-1.5rem",
  height: "0.55rem",
  borderRadius: "1px",
  background: "linear-gradient(#9b7a53, #7b5c3d 52%, #5d452e)",
  boxShadow: "0 8px 10px -7px rgba(40, 26, 12, 0.6)",
  transformOrigin: "50% 1.5rem",
  rotate: "calc(-1 * var(--tilt, 0deg))",
});
globalStyle(`${root} .card__name`, {
  margin: "0 0 0.3rem",
  font: "600 var(--step-0)/1.25 var(--sans)",
});
globalStyle(`${root} .card__name a`, {
  color: "var(--clay-deep)",
  textDecorationColor: "rgba(138, 61, 34, 0.4)",
});
globalStyle(`${root} .card__name a:hover`, { color: "var(--ink)" });
globalStyle(`${root} .card p`, { margin: "0" });
globalStyle(`${root} .samples .others__measured`, { margin: "1.5rem 0 0", maxWidth: "37cqw" });
globalStyle(`${root} .journey--after .moving`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "6 / 7",
  gridRow: "3",
  maxWidth: "none",
  margin: "0",
});
globalStyle(`${root} .journey--after .moving::before`, { display: "none" });
globalStyle(`${root} .journey--after .moving p`, { maxWidth: "34rem" });
/* XII: handed on */
globalStyle(`${root} .handed`, {
  position: "relative",
  zIndex: "1",
  gridColumn: "5 / 8",
  gridRow: "1",
  marginLeft: "3cqw",
});
globalStyle(`${root} .handed .photo--apprentice`, {
  margin: "0 calc((100cqw - 100vw) / 2) 0 0",
  transform: "none",
});
globalStyle(`${root} .handed .photo--apprentice img`, { width: "100%" });
globalStyle(`${root} .handed__cmds`, {
  position: "relative",
  zIndex: "2",
  width: "min(100% + 5cqw, 36rem)",
  margin: "-2.6rem 0 0 -5cqw",
  transform: "rotate(-0.8deg)",
  display: "flex",
  flexDirection: "column-reverse",
});
globalStyle(`${root} .handed__cmds figcaption`, { margin: "0.55rem 0 0" });
globalStyle(`${root} .handed__cmds pre`, { paddingInline: "clamp(0.9rem, 1.5cqw, 1.1556rem)" });
globalStyle(`${root} .bridge--straight`, { height: "6.6rem" });
globalStyle(`${root} .station--handed .station__text > p:not(.stop):not(.ask__lead):not(.signs)`, {
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
});
/* the short questions */
globalStyle(`${root} .station--faq`, { paddingBottom: "clamp(3rem, 7cqw, 5rem)" });
globalStyle(`${root} .faqwrap`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 8",
  paddingRight: "5cqw",
});
globalStyle(`${root} .faqwrap h2`, { marginBottom: "0.6rem" });
globalStyle(`${root} .faqwrap .faq`, { marginTop: "0.8rem", gap: "0 5cqw" });
/* the close: on a wide screen the thread ends in the action */
globalStyle(`${root} .close`, {
  vars: { "--rail-img": "var(--rail-img-light)", "--line": "var(--clay-light)" },
});
globalStyle(`${root} .close__inner`, { containerType: "inline-size" });
globalStyle(`${root} .close__head`, { position: "relative", gridColumn: "1 / -1" });
globalStyle(`${root} .close__head > .rail`, {
  position: "absolute",
  left: "calc(var(--cw) * -0.04 - 7px)",
  top: "calc(-1 * clamp(4rem, 9vw, 7.1111rem))",
  bottom: "-3.75rem",
  width: "14px",
});
globalStyle(`${root} .close__act::before`, {
  content: '""',
  position: "absolute",
  left: "calc(var(--cw) * -0.04)",
  top: "1.42rem",
  width: "calc(var(--cw) * 0.04)",
  height: "2.2px",
  borderRadius: "2px",
  background: "var(--clay-light)",
});
globalStyle(`${root} .close__act::after`, {
  content: '""',
  position: "absolute",
  left: "calc(var(--cw) * -0.04 - 6px)",
  top: "calc(1.42rem - 5px)",
  width: "12px",
  height: "12px",
  borderRadius: "50%",
  background: "var(--clay-light)",
});
globalStyle(`${root} .hinge`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { columnGap: "5cqw" } },
});
globalStyle(`${root} .crossings ol`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { gap: "1.4rem 2.4cqw" } },
});
globalStyle(`${root} .loom`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      vars: { "--head": "13rem", "--row": "8.8rem" },
    },
  },
});
globalStyle(`${root} .warp a`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { fontSize: "max(0.6rem, 10.5px)" } },
});
globalStyle(`${root} .loom .weft__more code, ${root} .hem li:first-child code`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      fontSize: "max(0.56rem, 10px)",
      paddingInline: "0.4rem",
    },
  },
});
globalStyle(`${root} .loom__how, ${root} .weft`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingLeft: "1.4cqw !important" } },
});
globalStyle(`${root} .hem li:first-child`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingLeft: "1.4cqw" } },
});
globalStyle(`${root} .tag--small`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { display: "none" } },
});
globalStyle(`${root} .hem`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      gridTemplateColumns: "20cqw repeat(2, minmax(0, 1fr))",
      rowGap: "1.4rem",
    },
  },
});
globalStyle(`${root} .hem li:first-child`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { gridRow: "1 / 3" } },
});
globalStyle(`${root} .hem li:nth-child(n + 4)::after`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { display: "none" } },
});
globalStyle(`${root} .carriers__tags`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      marginLeft: "6cqw",
      gridTemplateColumns: "31fr 21fr 19fr 23fr",
    },
  },
});
globalStyle(`${root} .carrier--1`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { vars: { "--x": "16.5cqw" } } },
});
globalStyle(`${root} .carrier--2`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { vars: { "--x": "12cqw" } } },
});
globalStyle(`${root} .carrier--3`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { vars: { "--x": "9cqw" } } },
});
globalStyle(`${root} .carrier--4`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { vars: { "--x": "8cqw" } } },
});
globalStyle(`${root} .cards`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
      gap: "3.1rem 1.4cqw",
    },
  },
});
globalStyle(`${root} .card`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingInline: "0.8rem" } },
});
globalStyle(`${root} .station--read`, {
  "@media": { "(max-width: 59.9375em)": { paddingBottom: "2.3529rem" } },
});
globalStyle(`${root} .hinge`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", paddingRight: "0" } },
});
globalStyle(`${root} .hinge__text`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .hinge__text p`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.1rem" } },
});
globalStyle(`${root} .crossings`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0 0 0 2.2rem", marginTop: "2rem" } },
});
globalStyle(`${root} .crossings__thread`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "0.75rem",
      right: "auto",
      top: "0",
      bottom: "3.4rem",
      width: "2.2px",
      height: "auto",
    },
  },
});
globalStyle(`${root} .tag--small`, {
  "@media": {
    "(max-width: 59.9375em)": {
      right: "auto",
      left: "-0.7rem",
      top: "auto",
      bottom: "-3rem",
      transform: "rotate(-1.5deg)",
    },
  },
});
globalStyle(`${root} .crossings ol`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)", gap: "1.3rem" } },
});
globalStyle(`${root} .crossings li::before`, {
  "@media": {
    "(max-width: 59.9375em)": { left: "-2.2rem", top: "0.62rem", width: "1.9rem", height: "7px" },
  },
});
globalStyle(`${root} .crossings li::after`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "calc(-2.2rem + 0.75rem - 4.4px)",
      top: "calc(0.62rem - 2px)",
    },
  },
});
globalStyle(`${root} .crossings__note`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "4.4rem" } },
});
globalStyle(`${root} .woven__count`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.8rem" } },
});
globalStyle(`${root} .loom`, {
  "@media": {
    "(max-width: 59.9375em)": {
      margin: "0 var(--edge)",
    },
  },
});
globalStyle(`${root} .loom ul.addresses li code`, {
  "@media": { "(max-width: 59.9375em)": { border: "0" } },
});
globalStyle(`${root} .loom__how`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      width: "auto",
      height: "auto",
      padding: "0",
      marginBottom: "1.2rem",
    },
  },
});
globalStyle(`${root} .weave`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "table",
      tableLayout: "fixed",
      borderCollapse: "collapse",
    },
  },
});
globalStyle(`${root} .weave thead`, {
  "@media": { "(max-width: 59.9375em)": { display: "table-header-group" } },
});
globalStyle(`${root} .weave tbody`, {
  "@media": { "(max-width: 59.9375em)": { display: "table-row-group" } },
});
globalStyle(`${root} .weave tr`, {
  "@media": { "(max-width: 59.9375em)": { display: "table-row" } },
});
globalStyle(`${root} .weave th, ${root} .weave td`, {
  "@media": { "(max-width: 59.9375em)": { display: "table-cell" } },
});
globalStyle(`${root} .weave::before, ${root} .weave::after`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .weave__corner`, { "@media": { "(max-width: 59.9375em)": { width: "31%" } } });
globalStyle(`${root} .weft`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "table-cell !important",
      padding: "0 0 0.5rem !important",
      textAlign: "center !important" as "center",
    },
  },
});
globalStyle(`${root} .weft__name`, {
  "@media": { "(max-width: 59.9375em)": { fontSize: "0.62rem", letterSpacing: "-0.02em" } },
});
globalStyle(`${root} .weft__more`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "absolute",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    },
  },
});
globalStyle(`${root} .warp`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "table-cell !important",
      padding: "0 0.3rem 0 0 !important",
      verticalAlign: "middle",
    },
  },
});
globalStyle(`${root} .warp a`, {
  "@media": {
    "(max-width: 59.9375em)": {
      flexDirection: "row",
      gap: "0.45rem",
      textAlign: "left",
      fontSize: "0.79rem",
    },
  },
});
globalStyle(`${root} .warp .logo`, {
  "@media": {
    "(max-width: 59.9375em)": { width: "1.6rem", height: "1.6rem", borderRadius: "0.32rem" },
  },
});
globalStyle(`${root} .warp .logo img`, {
  "@media": { "(max-width: 59.9375em)": { width: "1rem", height: "1rem" } },
});
globalStyle(`${root} .weave td`, { "@media": { "(max-width: 59.9375em)": { height: "2.9rem" } } });
globalStyle(`${root} .weave td::before`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "0",
      right: "0",
      top: "calc(50% - 1.1px)",
      bottom: "auto",
      width: "auto",
      height: "2.2px",
    },
  },
});
globalStyle(`${root} .weave td:last-child::before`, {
  "@media": { "(max-width: 59.9375em)": { bottom: "auto" } },
});
globalStyle(`${root} .weave td::after`, {
  "@media": {
    "(max-width: 59.9375em)": {
      top: "0",
      bottom: "0",
      left: "calc(50% - 1rem)",
      right: "auto",
      width: "2rem",
      height: "auto",
      borderRadius: "0 !important",
      boxShadow: "inset 1px 0 0 rgba(255, 255, 255, 0.14), inset -1px 0 0 rgba(0, 0, 0, 0.28)",
    },
  },
});
globalStyle(`${root} .weave tr:last-child td::after`, {
  "@media": { "(max-width: 59.9375em)": { right: "auto" } },
});
globalStyle(`${root} .addresses`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "grid",
      gap: "0.9rem",
      listStyle: "none",
      margin: "1.6rem 0 0",
      padding: "0",
      fontSize: "var(--step--1)",
    },
  },
});
globalStyle(`${root} .addresses li`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "grid",
      gridTemplateColumns: "5.4rem minmax(0, 1fr)",
      gap: "0.1rem 0.6rem",
      alignItems: "baseline",
    },
  },
});
globalStyle(`${root} .addresses b`, {
  "@media": { "(max-width: 59.9375em)": { fontWeight: "500", color: "#fbf7ea" } },
});
globalStyle(`${root} .addresses code`, {
  "@media": { "(max-width: 59.9375em)": { justifySelf: "start", fontSize: "var(--step--1)" } },
});
globalStyle(`${root} .addresses span`, {
  "@media": {
    "(max-width: 59.9375em)": { gridColumn: "2", margin: "0", fontSize: "var(--step--1)" },
  },
});
globalStyle(`${root} .hem`, {
  "@media": {
    "(max-width: 59.9375em)": {
      gridTemplateColumns: "minmax(0, 1fr)",
      paddingTop: "1.6rem",
      rowGap: "1.5rem",
    },
  },
});
globalStyle(`${root} .hem li:first-child`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0" } },
});
globalStyle(`${root} .hem li:not(:first-child)::after`, {
  "@media": { "(max-width: 59.9375em)": { top: "-1.5rem", height: "2.6rem" } },
});
globalStyle(`${root} .loom__signs`, {
  "@media": { "(max-width: 59.9375em)": { marginLeft: "0" } },
});
globalStyle(`${root} .bridge.bridge--gather`, {
  "@media": { "(max-width: 59.9375em)": { height: "auto" } },
});
globalStyle(`${root} .carried__entry`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.6rem 0 0", transform: "none" } },
});
globalStyle(`${root} .carriers`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.8rem calc(-1 * var(--edge)) 0 0" } },
});
globalStyle(`${root} .carriers__photo img`, {
  "@media": { "(max-width: 59.9375em)": { aspectRatio: "3 / 2", objectPosition: "50% 50%" } },
});
globalStyle(`${root} .pin`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "grid",
      placeItems: "center",
      position: "absolute",
      width: "1.5rem",
      height: "1.5rem",
      margin: "-0.75rem 0 0 -0.75rem",
      borderRadius: "50%",
      background: "var(--clay)",
      color: "#fff8ef",
      font: "600 0.78rem/1 var(--sans)",
      boxShadow: "0 0 0 2px #f6f1e6",
    },
  },
});
globalStyle(`${root} .pin--1`, {
  "@media": { "(max-width: 59.9375em)": { left: "22.5%", top: "26%" } },
});
globalStyle(`${root} .pin--2`, {
  "@media": { "(max-width: 59.9375em)": { left: "50%", top: "30%" } },
});
globalStyle(`${root} .pin--3`, {
  "@media": { "(max-width: 59.9375em)": { left: "68%", top: "33%" } },
});
globalStyle(`${root} .pin--4`, {
  "@media": { "(max-width: 59.9375em)": { left: "86.5%", top: "41%" } },
});
globalStyle(`${root} .carriers__tags`, {
  "@media": {
    "(max-width: 59.9375em)": {
      margin: "0",
      paddingRight: "var(--edge)",
      gridTemplateColumns: "minmax(0, 1fr)",
      counterReset: "carrier",
    },
  },
});
globalStyle(`${root} .carrier, ${root} .carrier + .carrier`, {
  "@media": {
    "(max-width: 59.9375em)": {
      margin: "1.4rem 0 0",
      padding: "0.95rem 1.05rem 1.35rem",
      counterIncrement: "carrier",
    },
  },
});
globalStyle(`${root} .carrier::before`, {
  "@media": {
    "(max-width: 59.9375em)": {
      content: "counter(carrier)",
      left: "0",
      bottom: "auto",
      top: "0.85rem",
      width: "1.5rem",
      height: "1.5rem",
      display: "grid",
      placeItems: "center",
      borderRadius: "50%",
      background: "var(--clay)",
      color: "#fff8ef",
      font: "600 0.78rem/1 var(--sans)",
    },
  },
});
globalStyle(`${root} .carrier::after`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .kept__side`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.8rem 0 0" } },
});
globalStyle(`${root} .kept__side .photo--shelf`, {
  "@media": { "(max-width: 59.9375em)": { width: "62%", margin: "0 0 0 auto" } },
});
globalStyle(`${root} .kept__shelves, ${root} .kept__origin`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "2rem", padding: "0" } },
});
globalStyle(`${root} .kept__shelves .shelves`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .kept__side`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .kept__side .namenote`, {
  "@media": { "(max-width: 59.9375em)": { display: "flex", marginTop: "1.4rem" } },
});
globalStyle(`${root} .kept__side .namenote img`, {
  "@media": { "(max-width: 59.9375em)": { marginBottom: "0" } },
});
globalStyle(`${root} .guard`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", marginTop: "1.8rem" } },
});
globalStyle(`${root} .plaque`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0.6rem 1.2rem 0.9rem", transform: "none" } },
});
globalStyle(`${root} .guard__cmds`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.6rem 0 0", transform: "none" } },
});
globalStyle(`${root} .guard__cmds pre`, {
  "@media": { "(max-width: 59.9375em)": { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
});
globalStyle(`${root} .guard .photo--evening`, {
  "@media": {
    "(max-width: 59.9375em)": {
      width: "70%",
      margin: "1.4rem calc(-1 * var(--edge)) 0 auto",
      transform: "none",
    },
  },
});
globalStyle(`${root} .weighed__band`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0 calc(-1 * var(--edge)) 1.8rem 0" } },
});
globalStyle(`${root} .samples`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0", marginTop: "2rem" } },
});
globalStyle(`${root} .cards`, {
  "@media": {
    "(max-width: 59.9375em)": {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gap: "1.5rem 0.9rem",
    },
  },
});
globalStyle(`${root} .card`, {
  "@media": { "(max-width: 59.9375em)": { padding: "1.15rem 0.9rem 1.3rem" } },
});
globalStyle(`${root} .card::after`, {
  "@media": { "(max-width: 59.9375em)": { left: "-0.45rem", right: "-0.45rem" } },
});
globalStyle(`${root} .journey--after .moving`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", marginTop: "2.2rem" } },
});
globalStyle(`${root} .handed`, {
  "@media": { "(max-width: 59.9375em)": { margin: "2rem calc(-1 * var(--edge)) 0 0" } },
});
globalStyle(`${root} .handed .photo--apprentice`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0" } },
});
globalStyle(`${root} .handed__cmds`, {
  "@media": {
    "(max-width: 59.9375em)": {
      width: "auto",
      margin: "-2.4rem var(--edge) 0 0",
      transform: "none",
    },
  },
});
globalStyle(`${root} .faqwrap`, { "@media": { "(max-width: 59.9375em)": { paddingRight: "0" } } });
/* Version 8 */
/* The yarn thread (faden-gl.js): one canvas above the content, the SVG strokes hidden while it runs */
globalStyle(".faden-canvas", {
  position: "absolute",
  zIndex: "5",
  left: "0",
  top: "0",
  display: "none",
  pointerEvents: "none",
  willChange: "transform",
});
globalStyle(
  `html.faden-gl ${root} .rail > i, html.faden-gl ${root} .bridge__draw, html.faden-gl ${root} .bridge__draw > .bridge__line`,
  { "@media": { screen: { animation: "none !important", willChange: "auto !important" } } },
);
globalStyle(`html.faden-gl ${root} .rail > i, html.faden-gl ${root} .bridge__line`, {
  "@media": { screen: { visibility: "hidden" } },
});
globalStyle(`html.faden-gl ${root} .opening__drop`, {
  "@media": { screen: { background: "none" } },
});
globalStyle(".faden-canvas", { "@media": { print: { display: "none !important" } } });
/* A stop label fills when the yarn reaches it (motion.ts sets the class) */
globalStyle(`${root} .stop__tag`, {
  transition: "background-color 0.45s ease, color 0.45s ease, box-shadow 0.45s ease",
});
globalStyle(`${root} .awaits-yarn .stop__tag`, {
  "@media": {
    screen: {
      background: "var(--stone)",
      color: "var(--clay-deep)",
      boxShadow: "inset 0 0 0 2.2px var(--clay-line)",
    },
  },
});
globalStyle(`${root} .awaits-yarn .stop__no`, {
  "@media": { screen: { borderRightColor: "var(--clay-line)" } },
});
globalStyle(`${root} .arrival .awaits-yarn .stop__tag`, {
  "@media": {
    screen: {
      background: "var(--green-deep)",
      color: "var(--green-light)",
      boxShadow: "inset 0 0 0 2.2px var(--green-light)",
    },
  },
});
globalStyle(`${root} .arrival .awaits-yarn .stop__no`, {
  "@media": { screen: { borderRightColor: "var(--green-light)" } },
});
/*
 * Scenes: a few places show once what their text says. motion.ts arms a scene below the window
 * and plays it when it is in view; the start of every animation is the armed state, its end the
 * state of the page without script. Paper and a page without script only know that end.
 */
const scene = (selector: string) => `${root} .scene.is-armed${selector}`;
const play = (animation: string) => ({
  "@media": { screen: { animation, animationPlayState: "var(--play, paused)" } },
});
globalStyle(`${root} .scene.is-playing`, { vars: { "--play": "running" } });
globalKeyframes("scene-appear", { from: { opacity: "0" } });
globalKeyframes("scene-write", {
  from: { clipPath: "inset(-0.3em 100% -0.3em 0)" },
  to: { clipPath: "inset(-0.3em 0 -0.3em 0)" },
});
globalKeyframes("scene-pen", {
  from: { left: "0", opacity: "1" },
  "99%": { left: "100%", opacity: "1" },
  to: { left: "100%", opacity: "0" },
});
/* II: the sentence is written into the catalog, and an empty line stays behind */
globalStyle(`${scene(" .typed")}, ${scene(" .caret")}`, {
  display: "inline-block",
  position: "relative",
});
globalStyle(scene(" .typed__ink"), { display: "inline-block" });
globalStyle(`${scene(" .typed::after")}, ${scene(" .caret::after")}`, {
  content: '""',
  position: "absolute",
  top: "0.05em",
  left: "0",
  width: "1.5px",
  height: "1.15em",
  background: "var(--clay-line)",
  opacity: "0",
});
/* between the two quotes there is no text to hang from */
globalStyle(scene(" .caret::after"), { top: "auto", bottom: "-0.2em" });
globalStyle(scene(".sheet--new .typed__ink"), play("scene-write 1s steps(27) 0.35s both"));
globalStyle(scene(".sheet--new .typed::after"), play("scene-pen 1s steps(27) 0.35s backwards"));
globalStyle(scene(".sheet--new .sheet__empty"), play("scene-appear 0.25s ease 1.5s both"));
globalKeyframes("scene-blink", { "0%, 55%": { opacity: "1" }, "56%, 100%": { opacity: "0" } });
globalStyle(scene(".sheet--new .caret::after"), play("scene-blink 0.9s linear 1.7s 3"));
/* III: the empty line goes, the translation takes its place */
globalKeyframes("scene-untouched", { from: { background: "transparent", color: "var(--ink)" } });
globalKeyframes("scene-unroll", {
  from: { clipPath: "inset(0 100% 0 0)" },
  to: { clipPath: "inset(0 0 0 0)" },
});
globalStyle(scene(".sheet--diff .del"), play("scene-untouched 0.35s ease 0.4s both"));
globalStyle(scene(".sheet--diff .sheet__op"), play("scene-appear 0.35s ease 0.4s both"));
globalStyle(scene(".sheet--diff .add"), play("scene-unroll 0.4s ease-out 0.85s both"));
globalStyle(scene(".sheet--diff .typed__ink"), play("scene-write 1.05s steps(28) 1.3s both"));
globalStyle(scene(".sheet--diff .typed::after"), play("scene-pen 1.05s steps(28) 1.3s backwards"));
/* IV: the sentence in the component shrinks to its ID */
globalKeyframes("scene-narrow", {
  from: { width: "calc(var(--from) * 1ch)" },
  to: { width: "calc(var(--to) * 1ch)" },
});
globalKeyframes("scene-squeeze", {
  from: { opacity: "1", transform: "none" },
  "45%": { opacity: "1" },
  "72%": { opacity: "0" },
  to: { opacity: "0", transform: "scaleX(min(1, calc(var(--to) / var(--from))))" },
});
globalStyle(scene(" .became"), {
  display: "inline-block",
  position: "relative",
  whiteSpace: "pre",
});
globalStyle(scene(" .became"), play("scene-narrow 0.9s cubic-bezier(0.6, 0, 0.2, 1) 0.9s both"));
globalStyle(scene(" .became::before"), {
  "@media": {
    screen: {
      content: "attr(data-from)",
      position: "absolute",
      left: "0",
      top: "0",
      transformOrigin: "left center",
      animation: "scene-squeeze 0.9s cubic-bezier(0.6, 0, 0.2, 1) 0.9s both",
      animationPlayState: "var(--play, paused)",
    },
  },
});
globalStyle(scene(" .became > span"), play("scene-appear 0.35s ease 1.42s both"));
/* VII on a narrow screen: the ten warps are drawn in, one from the left, the next from the right */
globalKeyframes("scene-warp", { from: { transform: "scaleX(0)" } });
globalKeyframes("scene-tie", { from: { opacity: "0", transform: "scale(0.3) rotate(-45deg)" } });
globalStyle(`${root} .weave td:nth-child(2)`, { vars: { "--col": "0" } });
globalStyle(`${root} .weave tr:nth-child(even) td:nth-child(2)`, { vars: { "--col": "3" } });
globalStyle(`${root} .weave td:nth-child(3)`, { vars: { "--col": "1" } });
globalStyle(`${root} .weave tr:nth-child(even) td:nth-child(3)`, { vars: { "--col": "2" } });
globalStyle(`${root} .weave td:nth-child(4)`, { vars: { "--col": "2" } });
globalStyle(`${root} .weave tr:nth-child(even) td:nth-child(4)`, { vars: { "--col": "1" } });
globalStyle(`${root} .weave td:nth-child(5)`, { vars: { "--col": "3" } });
globalStyle(`${root} .weave tr:nth-child(even) td:nth-child(5)`, { vars: { "--col": "0" } });
globalStyle(scene(".weave td::before"), {
  "@media": {
    "screen and (max-width: 59.9375em)": {
      transformOrigin: "left center",
      animation:
        "scene-warp 0.11s linear calc(0.2s + var(--nth) * 0.12s + var(--col) * 0.11s) backwards",
      animationPlayState: "var(--play, paused)",
    },
  },
});
globalStyle(scene(".weave tr:nth-child(even) td::before"), {
  "@media": { "screen and (max-width: 59.9375em)": { transformOrigin: "right center" } },
});
globalStyle(scene(".weave .knot"), {
  "@media": {
    "screen and (max-width: 59.9375em)": {
      animation:
        "scene-tie 0.3s ease-out calc(0.35s + var(--nth) * 0.12s + var(--col) * 0.11s) backwards",
      animationPlayState: "var(--play, paused)",
    },
  },
});
/* The close: the thread crosses from one language to the other */
globalStyle(scene(".close__pair svg"), play("scene-write 0.7s ease-in-out 0.3s both"));
globalStyle(scene(".close__pair span:last-child"), play("scene-appear 0.6s ease 0.95s both"));
/* Header: a plain stone bar, emblem and wordmark on one axis on the left, the other pages, GitHub
   and the language on the right. The lower edge runs across the whole width. */
globalStyle(`${root} .ico`, { flex: "none", width: "1.05rem", height: "1.05rem" });
globalStyle(`${root} .opening__photo`, { top: "0" });
globalStyle(`${root} .opening__photo`, { "@media": { "(max-width: 59.9375em)": { top: "auto" } } });
globalStyle(`${root} .opening__text`, {
  "@media": { "(min-width: 60em)": { paddingTop: "clamp(1.8rem, 4.2vw, 3.5556rem)" } },
});
globalStyle(`${root} .opening__text`, {
  "@media": { "(max-width: 59.9375em)": { paddingTop: "1.5rem" } },
});
/* Hinge: four numbered moments, no thread of their own */
globalStyle(`${root} .crossings`, { paddingTop: "0" });
globalStyle(`${root} .crossings ol`, { counterReset: "moment" });
globalStyle(`${root} .crossings li`, { counterIncrement: "moment", paddingTop: "2.5rem" });
globalStyle(`${root} .crossings li::before`, {
  content: "counter(moment)",
  left: "0",
  top: "0",
  width: "1.75rem",
  height: "1.75rem",
  display: "grid",
  placeItems: "center",
  zIndex: "auto",
  border: "1.5px solid var(--clay-light)",
  borderRadius: "50%",
  background: "none",
  boxShadow: "none",
  color: "var(--clay-light)",
  font: "500 var(--step--2)/1 var(--sans)",
});
globalStyle(`${root} .crossings li::after`, {
  left: "2.3rem",
  right: "-2cqw",
  top: "0.86rem",
  width: "auto",
  height: "0",
  borderRadius: "0",
  background: "none",
  boxShadow: "none",
  borderTop: "1.5px dotted rgba(243, 183, 147, 0.55)",
  zIndex: "auto",
});
globalStyle(`${root} .crossings li:last-child::after`, { display: "none" });
/* VII: the yarn opens into ten warps above the rod and closes into one below the cloth */
globalStyle(`${root} .station--woven`, { paddingBottom: "0.4rem" });
globalStyle(`${root} .bridge--fan`, { height: "clamp(7.5rem, 12cqw, 10.5rem)" });
globalStyle(`${root} .loom`, {
  paddingBottom: "var(--fifth)",
  vars: { "--head": "10.4rem", "--row": "7.3rem", "--air": "1.4rem", "--fifth": "12.6rem" },
});
globalStyle(`${root} .loom__how`, { paddingLeft: "2.2cqw" });
globalStyle(`${root} .weave`, {
  gridTemplateRows: "var(--head) calc(var(--row) + var(--air)) repeat(3, var(--row))",
});
globalStyle(`${root} .weave::before`, {
  left: "20.6cqw",
  right: "-0.6cqw",
  top: "calc(var(--head) - 0.27rem)",
  height: "0.54rem",
  borderRadius: "999px",
  background: "linear-gradient(#b08d63, #7b5c3d 58%, #58402a)",
  boxShadow: "0 6px 9px -5px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 240, 215, 0.4)",
});
globalStyle(`${root} .weave::after`, { content: "none" });
globalStyle(`${root} .warp::before`, {
  content: '""',
  position: "absolute",
  left: "calc(50% - 1.2px)",
  top: "0",
  bottom: "0",
  width: "2.4px",
  background: "#eeb190",
});
globalStyle(`${root} .warp::after`, {
  content: '""',
  position: "absolute",
  zIndex: "5",
  left: "calc(50% - 0.36rem)",
  bottom: "-0.66rem",
  width: "0.72rem",
  height: "1.2rem",
  border: "2.3px solid #eeb190",
  borderRadius: "50%",
});
globalStyle(`${root} .warp`, { paddingBottom: "1.25rem !important" });
globalStyle(`${root} .warp a`, {
  position: "relative",
  zIndex: "1",
  padding: "0.3rem 0.15rem 0.25rem",
  background: "var(--green-tex), var(--green-deep)",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .weft:nth-child(2)`, { paddingTop: "var(--air)" });
globalStyle(`${root} .weave td:nth-child(2)::after`, {
  top: "calc(50% + var(--air) / 2 - 1.15rem)",
});
globalStyle(`${root} .weave td:nth-child(2) a`, { top: "var(--air)" });
globalStyle(`${root} .weave td:last-child::before`, { bottom: "calc(-1 * var(--fifth))" });
globalStyle(`${root} .fifth`, {
  position: "absolute",
  left: "0",
  top: "calc(100% - var(--fifth) + 1.2rem)",
  width: "20cqw",
  padding: "0 1.4cqw 0 2.2cqw",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  color: "#ece7d6",
});
globalStyle(`${root} .fifth p`, { margin: "0" });
globalStyle(`${root} .fifth .behind__title`, { marginBottom: "0.4rem" });
globalStyle(`${root} .fifth code`, {
  display: "inline-block",
  margin: "0 0 0.35rem",
  padding: "0.12rem 0.6rem 0.16rem !important",
  border: "0 !important",
  borderRadius: "999px !important",
  background: "#fdfbf5 !important",
  color: "var(--ink) !important",
  fontSize: "var(--step--2) !important",
});
globalStyle(`${root} .fifth .signs`, { marginTop: "0.5rem" });
globalStyle(`${root} .knot`, {
  position: "relative",
  width: "1.3rem",
  height: "1.3rem",
  borderRadius: "0",
  background: "none",
  boxShadow: "none",
});
globalStyle(`${root} .knot::before, ${root} .knot::after`, {
  content: '""',
  position: "absolute",
  left: "50%",
  top: "50%",
  width: "1.3rem",
  height: "3.4px",
  margin: "-1.7px 0 0 -0.65rem",
  borderRadius: "2px",
  background: "#fbd3b8",
  boxShadow: "0 0 0 1.6px #26331f",
  transform: "rotate(45deg)",
});
globalStyle(`${root} .knot::after`, { transform: "rotate(-45deg)" });
globalStyle(`${root} .weave td a:hover .knot, ${root} .weave td a:focus-visible .knot`, {
  scale: "1.18",
  background: "none",
});
globalStyle(`${root} .weave td a::after`, {
  content: "attr(data-tip)",
  position: "absolute",
  zIndex: "6",
  left: "50%",
  bottom: "calc(50% + 1rem)",
  translate: "-50% 4px",
  padding: "0.32rem 0.62rem",
  whiteSpace: "nowrap",
  pointerEvents: "none",
  borderRadius: "0.35rem",
  background: "#fdfbf5",
  color: "var(--ink)",
  font: "500 var(--step--2)/1.2 var(--sans)",
  boxShadow: "0 8px 14px -8px rgba(0, 0, 0, 0.75)",
  opacity: "0",
  transition: "opacity 0.15s ease, translate 0.15s ease",
});
globalStyle(`${root} .weave td:nth-child(2) a::after`, {
  bottom: "calc(50% + 1rem - var(--air) / 2)",
});
globalStyle(`${root} .weave td a:hover::after, ${root} .weave td a:focus-visible::after`, {
  opacity: "1",
  translate: "-50% 0",
});
globalStyle(`${root} .arrival`, { paddingBottom: "0" });
globalStyle(`${root} .bridge--gather`, {
  height: "calc(clamp(17rem, 25cqw, 21rem) + var(--shore))",
});
globalStyle(`${root} .gather__notes`, {
  position: "absolute",
  left: "44%",
  right: "4%",
  top: "36%",
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "3cqw",
  fontSize: "var(--step--1)",
  lineHeight: "1.55",
  color: "#dcd8c6",
});
globalStyle(`${root} .gather__notes p`, { margin: "0" });
globalStyle(`${root} .gather__notes .behind__title`, { marginBottom: "0.4rem" });
globalStyle(`${root} .gather__notes .signs`, { marginTop: "0.5rem" });
globalStyle(`${root} .bridge.bridge--gather .bridge__say`, {
  left: "12%",
  bottom: "calc(var(--shore) + 1.1rem)",
  maxWidth: "27cqw",
});
/* IX: two groups side by side without boards; each has its text beneath */
globalStyle(`${root} .shelf__row::after`, { display: "none" });
globalStyle(`${root} .shelf__row`, { paddingBottom: "0" });
globalStyle(`${root} .kept__cols`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "2 / 8",
  gridRow: "2",
  display: "grid",
  gridTemplateColumns: "40cqw 38cqw",
  columnGap: "8cqw",
  alignItems: "start",
  paddingLeft: "4cqw",
});
globalStyle(`${root} .kept__col`, {
  display: "grid",
  gap: "clamp(2rem, 4cqw, 3rem)",
  alignContent: "start",
});
globalStyle(`${root} .kept__col .origin__text p`, { margin: "0", maxWidth: "31rem" });
globalStyle(`${root} .kept__cols .shelf__row--3`, { gap: "1.6rem 2cqw" });
globalStyle(`${root} .kept__side`, { display: "block" });
globalStyle(`${root} .kept__side .photo--shelf`, {
  width: "min(62%, 21rem)",
  margin: "0 0 0 auto",
});
globalStyle(`${root} .quote__link`, {
  display: "flex",
  alignItems: "center",
  gap: "1.15rem",
  color: "inherit",
  textDecoration: "none",
});
globalStyle(`${root} .quote__face`, { width: "7rem", height: "7rem" });
globalStyle(`${root} .quote__link b`, {
  textDecoration: "underline",
  textDecorationColor: "rgba(22, 36, 47, 0.35)",
  textDecorationThickness: "1px",
  textUnderlineOffset: "0.24em",
});
globalStyle(`${root} .quote__link:hover b`, { textDecorationColor: "currentColor" });
/* XI: the eight samples lie on the stone as paper slips; with a wrong-choice tag */
globalStyle(`${root} .card::before, ${root} .card::after`, { display: "none" });
globalStyle(`${root} .cards`, { paddingTop: "0.4rem", gap: "1.7rem 2.4cqw" });
globalStyle(`${root} .card`, {
  padding: "1.15rem 1.2rem 1.1rem",
  background: "var(--paper-tex), var(--stone-light)",
});
/* The short questions: a quiet list, answers in bubbles */
globalStyle(`${root} .askqs`, {
  listStyle: "none",
  margin: "0.9rem 0 0",
  padding: "0",
  maxWidth: "37rem",
});
globalStyle(`${root} .askqs li`, { borderBottom: "1.5px dotted rgba(68, 81, 90, 0.4)" });
globalStyle(`${root} .askq.term`, {
  display: "block",
  width: "100%",
  padding: "0.62rem 0 0.66rem",
  textAlign: "left",
  textDecoration: "none",
  font: "400 var(--step-0)/1.36 var(--voice)",
  color: "var(--ink)",
  cursor: "pointer",
});
globalStyle(`${root} .askq.term:hover`, { color: "var(--clay-deep)" });
globalStyle(`${root} .bubble--faq .sign`, { display: "table", marginTop: "0.45rem" });
/* II: four commands, each with one line beneath */
globalStyle(`${root} .checks dl > div`, { display: "block", padding: "0.5rem 0" });
globalStyle(`${root} .checks dt code`, { fontSize: "var(--step-0)" });
globalStyle(`${root} .checks dd`, { margin: "0.1rem 0 0" });
globalStyle(`${root} .close__inner`, {
  paddingInline: "calc(var(--cw) * 0.1) calc(var(--cw) * 0.06)",
  vars: { "--cw": "min(100vw, 77.7778rem)" },
});
/* The race: six rows built alike; how it was measured sits behind one quiet trigger */
globalStyle(`${root} .race-more`, { margin: "1.1rem 0 0", fontSize: "var(--step--1)" });
globalStyle(`${root} .race-how`, { color: "#f8f2e4" });
globalStyle(`${root} .race-live`, {
  marginTop: "0.5rem",
  fontSize: "var(--step--2)",
  color: "var(--small)",
});
globalStyle(`${root} .race-live button`, {
  fontSize: "inherit",
  fontWeight: "400",
  color: "inherit",
});
globalStyle(`${root} .bubble--wide`, {
  width: "min(38rem, calc(100% - 1.7778rem))",
  maxHeight: "88vh",
});
globalStyle(`${root} .bubble--wide .bubble__close`, {
  position: "absolute",
  right: "1.1rem",
  top: "0.75rem",
});
globalStyle(`${root} .measured`, {
  margin: "0 0 0.8rem",
  fontSize: "var(--step--1)",
  lineHeight: "1.45",
});
globalStyle(`${root} .measured > div`, {
  display: "grid",
  gridTemplateColumns: "9.2rem minmax(0, 1fr)",
  gap: "0 0.8rem",
  padding: "0.32rem 0",
  borderBottom: "1px dotted rgba(47, 38, 32, 0.3)",
});
globalStyle(`${root} .measured dt`, { fontWeight: "600" });
globalStyle(`${root} .measured dd`, { margin: "0" });
globalStyle(`${root} .measured dd span`, { display: "block", color: "var(--ink-2)" });
globalStyle(`${root} .measured code`, {
  fontSize: "0.86em",
  padding: "0.05em 0.3em",
  border: "1px solid rgba(47, 38, 32, 0.26)",
  borderRadius: "3px",
  background: "rgba(47, 38, 32, 0.08)",
});
globalStyle(`${root} .bubble--wide p`, { fontSize: "var(--step--1)" });
globalStyle(`${root} .measured > div`, {
  "@media": { "(max-width: 30em)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${root} .shelf__fact`, {
  display: "flex",
  flexDirection: "column",
  margin: "0 0 0.25rem !important",
});
globalStyle(`${root} .shelf__fact--rev`, { flexDirection: "column-reverse" });
globalStyle(`${root} .shelf__fact .shelf__key`, { display: "block", margin: "0 0 0.55rem" });
globalStyle(`${root} .shelf__fact .shelf__name`, { display: "block", margin: "0" });
globalStyle(`${root} .shelf__fact .shelf__name::first-letter`, { textTransform: "uppercase" });
/* Header edge: a short warm shadow instead of the double rule; the photograph keeps its distance */
globalStyle(`${root} .opening__photo`, {
  "@media": { "(min-width: 60em)": { top: "0.9rem", height: "calc(var(--photo-h) - 0.9rem)" } },
});
/* V: what the core is made of, as a ring with a line from every part to its words */
globalStyle(`${root} .fired--weight .measure-claim`, { gridColumn: "3 / 5", gridRow: "1" });
globalStyle(`${root} .fired--weight .measure-claim p`, { maxWidth: "33rem" });
globalStyle(`${root} .size-say`, { font: "400 var(--step-1)/1.45 var(--voice)" });
globalStyle(`${root} .size-also`, { marginBottom: "0" });
globalStyle(`${root} .pie`, {
  position: "relative",
  gridColumn: "2 / 8",
  gridRow: "2",
  margin: "0 2cqw 2.6rem 0",
  containerType: "inline-size",
});
globalStyle(`${root} .pie__svg`, {
  display: "block",
  width: "100%",
  height: "auto",
  overflow: "visible",
});
globalStyle(`${root} .pie__lead path`, {
  stroke: "#fbece0",
  strokeWidth: "1.3",
  vectorEffect: "non-scaling-stroke",
});
globalStyle(`${root} .pie__dots circle`, { fill: "#fbece0" });
globalStyle(`${root} .pie__mid`, {
  position: "absolute",
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  margin: "0",
  textAlign: "center",
  lineHeight: "1",
  whiteSpace: "nowrap",
});
globalStyle(`${root} .pie__mid b`, {
  font: "400 clamp(2rem, 5.6cqw, var(--step-6))/1 var(--display)",
});
globalStyle(`${root} .pie__mid span`, { font: "italic 400 var(--step-1)/1 var(--voice)" });
globalStyle(`${root} .pie__mid small`, {
  display: "block",
  marginTop: "0.5rem",
  font: "400 var(--step--2)/1.3 var(--sans)",
  color: "var(--small)",
});
globalStyle(`${root} .pie__parts`, { listStyle: "none", margin: "0", padding: "0" });
globalStyle(`${root} .pie__p`, {
  position: "absolute",
  width: "22.6cqw",
  fontSize: "var(--step--1)",
  lineHeight: "1.45",
  transform: "translateY(-0.75em)",
});
globalStyle(`${root} .pie__p strong`, {
  display: "block",
  fontSize: "var(--step-0)",
  fontWeight: "600",
});
globalStyle(`${root} .pie__share`, {
  display: "block",
  font: "400 var(--step--2)/1.5 var(--mono)",
  color: "var(--small)",
});
globalStyle(`${root} .pie__p p`, { margin: "0.15rem 0 0" });
globalStyle(`${root} .pie__p--1`, { left: "77.2cqw", top: "7cqw" });
globalStyle(`${root} .pie__p--2`, { left: "77.2cqw", top: "37cqw" });
globalStyle(`${root} .pie__p--3`, { right: "77.2cqw", top: "40cqw", textAlign: "right" });
globalStyle(`${root} .pie__p--4`, { right: "77.2cqw", top: "22cqw", textAlign: "right" });
globalStyle(`${root} .pie__p--5`, { right: "77.2cqw", top: "5cqw", textAlign: "right" });
globalStyle(`${root} .fired--weight .size-small`, { gridColumn: "3 / 5", gridRow: "3" });
globalStyle(`${root} .pie.is-armed .pie__seg`, { opacity: "0", transition: "opacity 0.5s ease" });
globalStyle(
  `${root} .pie.is-armed .pie__lead, ${root} .pie.is-armed .pie__dots, ${root} .pie.is-armed .pie__p`,
  { opacity: "0", transition: "opacity 0.5s ease 0.75s" },
);
globalStyle(
  `${root} .pie.is-armed.is-in .pie__seg, ${root} .pie.is-armed.is-in .pie__lead, ${root} .pie.is-armed.is-in .pie__dots, ${root} .pie.is-armed.is-in .pie__p`,
  { opacity: "1" },
);
globalStyle(`${root} .pie.is-armed .pie__seg--2`, { transitionDelay: "0.12s" });
globalStyle(`${root} .pie.is-armed .pie__seg--3`, { transitionDelay: "0.24s" });
globalStyle(`${root} .pie.is-armed .pie__seg--4`, { transitionDelay: "0.36s" });
globalStyle(`${root} .pie.is-armed .pie__seg--5`, { transitionDelay: "0.48s" });
globalStyle(`${root} .pie`, { "@media": { "(max-width: 59.9375em)": { margin: "2.2rem 0 0" } } });
globalStyle(`${root} .pie__svg`, {
  "@media": { "(max-width: 59.9375em)": { width: "min(100%, 22rem)", marginInline: "auto" } },
});
globalStyle(`${root} .pie__svg`, {
  "@media": { "(max-width: 59.9375em)": { aspectRatio: "440 / 440" } },
});
globalStyle(`${root} .pie__lead, ${root} .pie__dots`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .pie__mid`, {
  "@media": {
    "(max-width: 59.9375em)": {
      top: "0",
      left: "0",
      right: "0",
      transform: "none",
      height: "min(100cqw, 22rem)",
      display: "grid",
      placeContent: "center",
    },
  },
});
globalStyle(`${root} .pie__parts`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.4rem", display: "grid", gap: "1rem" } },
});
globalStyle(`${root} .pie__p, ${root} .pie__p--3, ${root} .pie__p--4, ${root} .pie__p--5`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "relative",
      left: "auto",
      right: "auto",
      top: "auto",
      width: "auto",
      transform: "none",
      textAlign: "left",
      paddingLeft: "1.7rem",
    },
  },
});
globalStyle(`${root} .pie__p::before`, {
  "@media": {
    "(max-width: 59.9375em)": {
      content: '""',
      position: "absolute",
      left: "0",
      top: "0.5em",
      width: "1.1rem",
      height: "0.42rem",
      borderRadius: "1px",
      background: "var(--seg)",
    },
  },
});
globalStyle(`${root} .pie__p--1`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--seg": "#fbf5e8" } } },
});
globalStyle(`${root} .pie__p--2`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--seg": "#f1e5cb" } } },
});
globalStyle(`${root} .pie__p--3`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--seg": "#e7d6b4" } } },
});
globalStyle(`${root} .pie__p--4`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--seg": "#dcc79f" } } },
});
globalStyle(`${root} .pie__p--5`, {
  "@media": { "(max-width: 59.9375em)": { vars: { "--seg": "#d1b88a" } } },
});
/* Who it comes from */
globalStyle(`${root} .company`, {
  display: "inline-block",
  padding: "0.75rem 1rem",
  borderRadius: "0.5rem",
  background: "#fff",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.16), 0 12px 18px -14px rgba(40, 26, 12, 0.5)",
});
globalStyle(`${root} .company img`, { display: "block", height: "1.9rem", width: "auto" });
/* Why Palamedes? */
globalStyle(`${root} .why`, {
  background: "var(--green-darker)",
  color: "#e7e3d3",
  padding: "clamp(3rem, 7vw, 4.6rem) 6% 0.6rem",
});
globalStyle(`${root} .why__inner`, {
  maxWidth: "68.4rem",
  marginInline: "auto",
  display: "grid",
  gridTemplateColumns: "minmax(0, 46fr) minmax(0, 44fr)",
  columnGap: "7%",
  alignItems: "center",
});
globalStyle(`${root} .why__relief`, { margin: "0", transform: "rotate(-1.2deg)" });
globalStyle(`${root} .why__relief img`, {
  width: "100%",
  boxShadow: "0 24px 34px -22px rgba(0, 0, 0, 0.85)",
});
globalStyle(`${root} .why h2`, { marginBottom: "1rem", color: "#fbf7ea" });
globalStyle(`${root} .why p`, { maxWidth: "31rem" });
globalStyle(`${root} .why .sign`, {
  color: "#f9cbb0",
  textDecorationColor: "rgba(249, 203, 176, 0.5)",
});
globalStyle(`${root} .why .sign:hover`, { color: "#fff8ef" });
globalStyle(`${root} .why :focus-visible`, { outlineOffset: "3px" });
globalStyle(`${root} .why :focus-visible`, { outlineColor: "var(--clay-light)" });
globalStyle(`${root} .term--cranes`, {
  position: "absolute",
  zIndex: "3",
  left: "calc(70% + 12.4rem)",
  top: "calc(10% + 4.4rem)",
  textDecoration: "none",
});
globalStyle(`${root} .term--cranes::after`, { marginLeft: "0" });
globalStyle(`${root} .loom`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      vars: { "--head": "13rem", "--row": "8.8rem", "--fifth": "16.5rem" },
    },
  },
});
globalStyle(`${root} .fifth`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { paddingLeft: "1.4cqw" } },
});
globalStyle(`${root} .fifth code`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      fontSize: "max(0.56rem, 10px) !important",
      paddingInline: "0.4rem !important",
    },
  },
});
globalStyle(`${root} .gather__notes`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { left: "40%" } },
});
globalStyle(`${root} .cards`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { gap: "1.6rem 1.4cqw" } },
});
globalStyle(`${root} .term--cranes`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { left: "calc(70% + 10.6rem)" } },
});
globalStyle(`${root} .crossings`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0", marginTop: "2rem" } },
});
globalStyle(`${root} .crossings li`, {
  "@media": { "(max-width: 59.9375em)": { padding: "0 0 0 2.5rem" } },
});
globalStyle(`${root} .crossings li::before`, {
  "@media": {
    "(max-width: 59.9375em)": { left: "0", top: "0.1rem", width: "1.75rem", height: "1.75rem" },
  },
});
globalStyle(`${root} .crossings li::after`, {
  "@media": {
    "(max-width: 59.9375em)": {
      left: "0.86rem",
      right: "auto",
      top: "2.1rem",
      bottom: "-1.1rem",
      width: "0",
      height: "auto",
      borderTop: "0",
      borderLeft: "1.5px dotted rgba(243, 183, 147, 0.55)",
    },
  },
});
globalStyle(`${root} .crossings__note`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "1.7rem" } },
});
globalStyle(`${root} .bridge.bridge--fan`, {
  "@media": { "(max-width: 59.9375em)": { height: "auto", paddingBlock: "1.2rem" } },
});
globalStyle(`${root} .loom`, { "@media": { "(max-width: 59.9375em)": { paddingBottom: "0" } } });
globalStyle(`${root} .weave`, {
  "@media": { "(max-width: 59.9375em)": { gridTemplateRows: "none" } },
});
globalStyle(`${root} .warp::before, ${root} .warp::after`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .warp`, {
  "@media": { "(max-width: 59.9375em)": { paddingBottom: "0 !important" } },
});
globalStyle(`${root} .warp a`, {
  "@media": {
    "(max-width: 59.9375em)": { padding: "0", background: "none", whiteSpace: "normal" },
  },
});
globalStyle(`${root} .weft:nth-child(2)`, {
  "@media": { "(max-width: 59.9375em)": { paddingTop: "0" } },
});
globalStyle(`${root} .weave td:nth-child(2)::after`, {
  "@media": { "(max-width: 59.9375em)": { top: "0" } },
});
globalStyle(`${root} .weave td:nth-child(2) a`, {
  "@media": { "(max-width: 59.9375em)": { top: "0" } },
});
globalStyle(`${root} .weave td a::after`, {
  "@media": { "(max-width: 59.9375em)": { display: "none" } },
});
globalStyle(`${root} .fifth`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      top: "auto",
      width: "auto",
      padding: "0",
      marginTop: "1.5rem",
    },
  },
});
globalStyle(`${root} .gather__notes`, {
  "@media": {
    "(max-width: 59.9375em)": {
      position: "static",
      gridTemplateColumns: "minmax(0, 1fr)",
      gap: "1.4rem",
      marginBottom: "1.6rem",
    },
  },
});
globalStyle(`${root} .bridge.bridge--gather`, {
  "@media": {
    "(max-width: 59.9375em)": { height: "auto", paddingBottom: "calc(var(--shore) + 1.4rem)" },
  },
});
globalStyle(`${root} .bridge.bridge--gather .bridge__say`, {
  "@media": { "(max-width: 59.9375em)": { maxWidth: "none" } },
});
globalStyle(`${root} .kept__cols`, {
  "@media": { "(max-width: 59.9375em)": { display: "block", padding: "0", marginTop: "2rem" } },
});
globalStyle(`${root} .kept__cols .kept__col + .kept__col`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "2.4rem" } },
});
globalStyle(`${root} .quote__face`, {
  "@media": { "(max-width: 59.9375em)": { width: "5.6rem", height: "5.6rem" } },
});
globalStyle(`${root} .why__inner`, {
  "@media": { "(max-width: 59.9375em)": { display: "block" } },
});
globalStyle(`${root} .why__relief`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0 0 1.8rem", transform: "none" } },
});
globalStyle(`${root} .term--cranes`, {
  "@media": { "(max-width: 59.9375em)": { left: "auto", right: "0.6rem", top: "3.4rem" } },
});
globalStyle(`${root} .close__inner`, {
  "@media": {
    "(max-width: 59.9375em)": {
      paddingInline: "var(--edge)",
    },
  },
});
/* Version 9: the end of the page; object labels in VIII */
globalStyle(`${root} .why`, {
  background: "none",
  color: "var(--ink)",
  padding: "clamp(3.4rem, 7vw, 5rem) 6% clamp(3rem, 6vw, 4.4rem)",
});
globalStyle(`${root} .why h2`, { color: "var(--ink)" });
globalStyle(`${root} .why .sign`, {
  color: "var(--clay-deep)",
  textDecorationColor: "rgba(138, 61, 34, 0.38)",
});
globalStyle(`${root} .why .sign:hover`, { color: "var(--ink)" });
globalStyle(`${root} .why :focus-visible`, { outlineColor: "var(--blue)" });
globalStyle(`${root} .why__relief img`, { boxShadow: "0 22px 32px -22px rgba(40, 26, 12, 0.65)" });
/* VIII: each place is an object label, a paper slip laid beside its carrier */
globalStyle(`${root} .carriers`, {
  display: "grid",
  gridTemplateColumns: "19fr 3fr 56fr 3fr 19fr",
  gridTemplateRows: "auto auto",
  alignItems: "start",
});
globalStyle(`${root} .carriers__photo`, { gridColumn: "3", gridRow: "1" });
globalStyle(`${root} .carriers__photo img`, { aspectRatio: "2 / 1" });
globalStyle(`${root} .carriers__tags`, { display: "contents" });
globalStyle(`${root} .carriers__lines`, {
  position: "absolute",
  zIndex: "2",
  left: "0",
  top: "0",
  width: "100%",
  height: "36cqw",
  overflow: "visible",
  pointerEvents: "none",
});
globalStyle(`${root} .carriers__lines path`, {
  stroke: "var(--clay-line)",
  strokeWidth: "1.6",
  strokeLinecap: "round",
});
globalStyle(`${root} .dot`, {
  position: "absolute",
  zIndex: "2",
  width: "10px",
  height: "10px",
  margin: "-5px 0 0 -5px",
  borderRadius: "50%",
  background: "var(--clay)",
  boxShadow: "0 0 0 2.5px #f6f1e6",
});
globalStyle(`${root} .dot--1`, { left: "26.2cqw", top: "12.9cqw" });
globalStyle(`${root} .dot--2`, { left: "50cqw", top: "17.9cqw" });
globalStyle(`${root} .dot--3`, { left: "60.1cqw", top: "16.8cqw" });
globalStyle(`${root} .dot--4`, { left: "74.6cqw", top: "13.2cqw" });
globalStyle(`${root} .carrier, ${root} .carrier + .carrier`, {
  position: "relative",
  zIndex: "3",
  margin: "0",
  padding: "0.95rem 1.05rem 1rem",
  border: "0",
  fontSize: "var(--step--1)",
  lineHeight: "1.5",
  background: "var(--paper-tex), var(--stone-light)",
  boxShadow: "0 1px 0 rgba(60, 40, 20, 0.16), 0 16px 22px -16px rgba(40, 26, 12, 0.55)",
});
globalStyle(`${root} .carrier:last-child`, { paddingRight: "1.05rem" });
globalStyle(`${root} .carrier::before, ${root} .carrier::after`, { display: "none" });
globalStyle(`${root} .carrier .dt-logos`, { margin: "0 0 0.6rem" });
globalStyle(`${root} .carrier__name`, { whiteSpace: "nowrap" });
globalStyle(`${root} .carrier__mark`, {
  position: "absolute",
  right: "0.8rem",
  top: "0.95rem",
  margin: "0",
});
globalStyle(`${root} .carriers .carrier--1`, {
  gridColumn: "1",
  gridRow: "1",
  marginTop: "3.4cqw",
  rotate: "-1.1deg",
});
globalStyle(`${root} .carriers .carrier--4`, {
  gridColumn: "5",
  gridRow: "1",
  marginTop: "1.6cqw",
  rotate: "1.2deg",
});
globalStyle(`${root} .carriers .carrier--2`, {
  gridColumn: "3",
  gridRow: "2",
  justifySelf: "start",
  width: "23cqw",
  margin: "2.5cqw 0 0 7cqw",
  rotate: "0.8deg",
});
globalStyle(`${root} .carriers .carrier--3`, {
  gridColumn: "3 / 6",
  gridRow: "2",
  justifySelf: "start",
  width: "20cqw",
  margin: "4.5cqw 0 0 34cqw",
  rotate: "-0.9deg",
});
globalStyle(`${root} .carriers`, {
  "@media": {
    "(max-width: 73.75em)": {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      columnGap: "3cqw",
      rowGap: "1.6rem",
    },
  },
});
globalStyle(`${root} .carriers__photo`, {
  "@media": { "(max-width: 73.75em)": { gridColumn: "1 / -1" } },
});
globalStyle(`${root} .carriers__lines, ${root} .dot`, {
  "@media": { "(max-width: 73.75em)": { display: "none" } },
});
globalStyle(`${root} .pin`, {
  "@media": {
    "(max-width: 73.75em)": {
      display: "grid",
      placeItems: "center",
      position: "absolute",
      width: "1.5rem",
      height: "1.5rem",
      margin: "-0.75rem 0 0 -0.75rem",
      borderRadius: "50%",
      background: "var(--clay)",
      color: "#fff8ef",
      font: "600 0.78rem/1 var(--sans)",
      boxShadow: "0 0 0 2px #f6f1e6",
    },
  },
});
globalStyle(`${root} .pin--1`, {
  "@media": { "(max-width: 73.75em)": { left: "22.5%", top: "16%" } },
});
globalStyle(`${root} .pin--2`, {
  "@media": { "(max-width: 73.75em)": { left: "50%", top: "22%" } },
});
globalStyle(`${root} .pin--3`, {
  "@media": { "(max-width: 73.75em)": { left: "68%", top: "26%" } },
});
globalStyle(`${root} .pin--4`, {
  "@media": { "(max-width: 73.75em)": { left: "86.5%", top: "36%" } },
});
globalStyle(`${root} .carriers__tags`, {
  "@media": { "(max-width: 73.75em)": { counterReset: "carrier" } },
});
globalStyle(
  `${root} .carriers .carrier, ${root} .carriers .carrier--1, ${root} .carriers .carrier--2, ${root} .carriers .carrier--3, ${root} .carriers .carrier--4`,
  {
    "@media": {
      "(max-width: 73.75em)": {
        gridColumn: "auto",
        gridRow: "auto",
        width: "auto",
        margin: "0",
        paddingLeft: "3.2rem",
        counterIncrement: "carrier",
      },
    },
  },
);
globalStyle(`${root} .carriers .carrier:nth-child(even)`, {
  "@media": { "(min-width: 60em) and (max-width: 73.75em)": { marginTop: "1.4rem" } },
});
globalStyle(`${root} .carrier::before`, {
  "@media": {
    "(max-width: 73.75em)": {
      content: "counter(carrier)",
      display: "grid",
      placeItems: "center",
      position: "absolute",
      left: "0.95rem",
      top: "0.95rem",
      bottom: "auto",
      width: "1.5rem",
      height: "1.5rem",
      borderRadius: "50%",
      background: "var(--clay)",
      color: "#fff8ef",
      font: "600 0.78rem/1 var(--sans)",
    },
  },
});
globalStyle(`${root} .why`, {
  "@media": { "(max-width: 59.9375em)": { paddingInline: "var(--edge)" } },
});
globalStyle(`${root} .carriers`, { "@media": { "(max-width: 59.9375em)": { display: "block" } } });
globalStyle(`${root} .carriers__photo img`, {
  "@media": { "(max-width: 59.9375em)": { aspectRatio: "3 / 2" } },
});
globalStyle(`${root} .pin--1`, { "@media": { "(max-width: 59.9375em)": { top: "26%" } } });
globalStyle(`${root} .pin--2`, { "@media": { "(max-width: 59.9375em)": { top: "30%" } } });
globalStyle(`${root} .pin--3`, { "@media": { "(max-width: 59.9375em)": { top: "33%" } } });
globalStyle(`${root} .pin--4`, { "@media": { "(max-width: 59.9375em)": { top: "41%" } } });
globalStyle(`${root} .carriers__tags`, {
  "@media": {
    "(max-width: 59.9375em)": {
      display: "grid",
      gap: "1.1rem",
      margin: "1.4rem 0 0",
      paddingRight: "var(--edge)",
    },
  },
});
globalStyle(`${root} .carriers .carrier, ${root} .carriers .carrier:nth-child(even)`, {
  "@media": { "(max-width: 59.9375em)": { margin: "0" } },
});
globalStyle(`${root} .carriers .carrier:nth-child(odd)`, {
  "@media": { "(max-width: 59.9375em)": { rotate: "-0.6deg" } },
});
globalStyle(`${root} .carriers .carrier:nth-child(even)`, {
  "@media": { "(max-width: 59.9375em)": { rotate: "0.5deg" } },
});
/* Bubbles as tooltips at their trigger (draft.js sets html.tips; without it they stay click popovers) */
globalStyle(`html.tips ${root} .bubble`, {
  position: "fixed",
  inset: "auto",
  left: "0",
  top: "0",
  margin: "0",
  transform: "none",
  translate: "var(--bx, 0px) var(--by, 0px)",
  width: "min(24rem, calc(100vw - 1.4rem))",
  maxHeight: "var(--bh, 70vh)",
});
globalStyle(`html.tips ${root} .bubble--wide`, { width: "min(38rem, calc(100vw - 1.4rem))" });
globalStyle(`html.tips ${root} .bubble::backdrop`, { background: "transparent" });
globalStyle(`html.tips ${root} .bubble__close`, { display: "none" });
globalStyle(`html.tips ${root} .bubble.is-pinned .bubble__close`, { display: "inline" });
globalStyle(`html.tips ${root} .bubble`, {
  "@media": {
    "(prefers-reduced-motion: no-preference)": { transition: "opacity 0.14s ease", opacity: "0" },
  },
});
globalStyle(`html.tips ${root} .bubble:popover-open`, {
  "@media": {
    "(prefers-reduced-motion: no-preference)": {
      opacity: "1",
      translate: "var(--bx, 0px) var(--by, 0px)",
    },
  },
});
globalStyle(`html.tips ${root} .bubble:popover-open`, {
  "@starting-style": { opacity: "0", translate: "var(--bx, 0px) var(--by, 0px)" },
});
globalStyle(`${root} .slip__pause`, { "@media": { print: { display: "none" } } });
/* Header stands free on the page ground: no bar, no shadow, more air above. The photograph hangs
      level with the first line of the headline (the top of its capitals). */
globalStyle(`${root} .opening`, {
  "@media": {
    "(min-width: 60em)": {
      vars: {
        "--text-top": "clamp(1.8rem, 4.2vw, 3.5556rem)",
        "--photo-top":
          "calc(var(--text-top) + var(--step--2) * 1.3 + 1.2444rem + 0.139 * min(var(--step-5), 3.6vw))",
        "--photo-h": "clamp(29rem, 45vw + 4.6rem, 40.2rem)",
      },
    },
  },
});
globalStyle(`${root} .opening__text`, {
  "@media": { "(min-width: 60em)": { paddingTop: "var(--text-top)" } },
});
globalStyle(`${root} .opening__photo`, {
  "@media": {
    "(min-width: 60em)": {
      top: "var(--photo-top)",
      height: "calc(var(--photo-h) - var(--photo-top))",
    },
  },
});
globalStyle(`${root} .opening`, {
  "@media": {
    "(min-width: 60em) and (max-width: 73.75em)": {
      vars: { "--photo-h": "clamp(31.3rem, 45vw + 4.6rem, 40.2rem)" },
    },
  },
});
/* Emblem flush with the text edge. The header's side padding used to be 6 % of the window while the
      text below sits 6 % into the page column, so above 1400 px the emblem drifted to the right.
      A disc set flush with a straight edge also reads as indented (and this one has a hair of margin
      inside its file), so it is pushed out by a few per cent of its own width. */
/* Version 11 — XI ends after the cards; the "no" cases are short questions */
globalStyle(`${root} .station--weighed > .others__measured`, {
  position: "relative",
  zIndex: "2",
  gridColumn: "3 / 4",
  gridRow: "3",
  alignSelf: "start",
  margin: "1.6rem 0 0 2cqw",
  maxWidth: "36cqw",
});
globalStyle(`${root} .journey--after .station--weighed > .moving`, {
  gridRow: "3",
  alignSelf: "start",
  marginTop: "1.6rem",
});
globalStyle(`${root} .askqs__no`, {
  margin: "2.1rem 0 0",
  font: "italic 400 var(--step-1)/1.35 var(--voice)",
  letterSpacing: "0",
  textTransform: "none",
  color: "var(--ink-2)",
});
globalStyle(`${root} .askqs--no`, { marginTop: "0.35rem" });
globalStyle(`${root} #weight`, { scrollMarginTop: "1.5rem" });
globalStyle(`${root} .station--weighed > .others__measured`, {
  "@media": { "(max-width: 59.9375em)": { margin: "1.5rem 0 0", maxWidth: "none" } },
});
globalStyle(`${root} .journey--after .station--weighed > .moving`, {
  "@media": { "(max-width: 59.9375em)": { marginTop: "2rem" } },
});
/* Version 12 — a sign-up form in the footer; it is a placeholder and says so */
/* Version 13 — Italian and Greek join the slip; its list keeps three rows and moves along */
globalStyle(`${root} .slip__all`, { display: "block", vars: { "--row": "1.715em" } });
globalStyle(`${root} .slip__all li`, {
  height: "var(--row)",
  lineHeight: "var(--row)",
  overflow: "hidden",
  textOverflow: "ellipsis",
});
globalStyle(`${root} .slip.is-run .slip__all`, {
  height: "calc(3 * var(--row))",
  overflow: "hidden",
});
globalStyle(`${root} .slip.is-run .slip__all li`, {
  transform: "translateY(calc(var(--at, 0) * -1 * var(--row)))",
  transition: "transform 0.5s cubic-bezier(0.3, 0.1, 0.2, 1)",
});
globalStyle(`${root} .slip.is-run .slip__all`, { vars: { "--dim": "rgba(0, 0, 0, 0.38)" } });
globalStyle(`${root} .slip.is-run .slip__all.has-below`, {
  WebkitMaskImage: "linear-gradient(#000 80%, var(--dim))",
  maskImage: "linear-gradient(#000 80%, var(--dim))",
});
globalStyle(`${root} .slip.is-run .slip__all.has-above`, {
  WebkitMaskImage: "linear-gradient(var(--dim), #000 20%)",
  maskImage: "linear-gradient(var(--dim), #000 20%)",
});
globalStyle(`${root} .slip.is-run .slip__all.has-above.has-below`, {
  WebkitMaskImage: "linear-gradient(var(--dim), #000 20%, #000 80%, var(--dim))",
  maskImage: "linear-gradient(var(--dim), #000 20%, #000 80%, var(--dim))",
});
globalStyle(`${root} .slip.is-run .slip__all`, {
  "@media": { print: { height: "auto", WebkitMaskImage: "none", maskImage: "none" } },
});
globalStyle(`${root} .slip.is-run .slip__all li`, { "@media": { print: { transform: "none" } } });
