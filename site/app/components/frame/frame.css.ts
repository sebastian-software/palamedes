import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/*
 * The family header's row is 7px wider than a 320px screen: the lockup, the
 * language menu, and the menu button do not fit with the default gap, and the
 * menu button and its list end past the edge. Until the family header handles
 * this itself, the gap narrows on the smallest screens.
 */
export const header = style({});

globalStyle(`${header} > div`, {
  "@media": { "(max-width: 22em)": { gap: "0.5rem" } },
});

/*
 * The strip under the family header on document pages. The family header has
 * no search and no way to the document sidebar on narrow screens, which Ardo's
 * own header carried; this strip holds Ardo's search field and its mobile
 * navigation, nothing else, on the page's ground.
 */
export const docsBar = style({
  position: "relative",
  zIndex: 5,
  borderBottom: `1px solid ${vars.surface.rule}`,
});

export const docsBarInner = style({
  boxSizing: "border-box",
  maxWidth: vars.layout.page,
  marginInline: "auto",
  paddingInline: vars.layout.edge,
  paddingBlock: "0.5rem",
  display: "flex",
  alignItems: "center",
  gap: "0.9rem",
  "@media": {
    [media.wide]: { paddingInline: vars.layout.inset },
  },
});

export const docsMenu = style({
  font: `${vars.weight.medium} ${vars.step["-1"]}/1.2 ${vars.font.information}`,
  color: vars.surface.ink,
});

export const docsMenuTrigger = style({
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45rem",
});

export const docsSearch = style({
  marginLeft: "auto",
  display: "flex",
  alignItems: "center",
});
