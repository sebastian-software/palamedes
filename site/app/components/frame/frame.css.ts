import { globalStyle, style } from "@vanilla-extract/css";
import { ios, media, vars } from "kerameikos/ui";

/*
 * The site's header is the family's floating island (`<Header island>`), docked at the top edge on
 * iOS. This file holds what the site adds: the room below it and the tools of the document pages.
 */

const { surface } = vars;

/**
 * The room Ardo leaves above every page and every sticky rail: the island and air below it.
 * `app/ardo-theme.ts` sets the same length as Ardo's header height.
 */
export const HEADER_ROOM = "5.3rem";

/**
 * The room the home page's bold island needs beyond the compact island's, so the page's
 * opening starts where it did under the full-size header.
 */
export const homeRoom = style({
  height: `calc(7.7056rem - ${HEADER_ROOM})`,
  "@media": { [media.narrow]: { height: "0.8rem" } },
});

/*
 * On document pages the island also carries Ardo's search and, on narrow screens, the way to
 * the document sidebar that Ardo's own header held.
 */
export const docsTools = style({
  display: "flex",
  alignItems: "center",
  gap: "0.6rem",
  paddingRight: "0.6rem",
  "@media": {
    [media.narrow]: {
      flex: "1 1 100%",
      padding: "0 0.6rem 0.35rem 1.1rem",
      marginTop: "-0.35rem",
    },
  },
  "@supports": {
    // Docked, the header has no paper of its own around them: they end on the text's lines.
    [ios]: { paddingInline: 0 },
  },
});

export const docsMenu = style({
  font: `${vars.weight.medium} ${vars.step["-1"]}/1.2 ${vars.font.information}`,
  color: surface.ink,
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

/* Two rows on narrow document pages: the island is taller, and Ardo keeps more clear. */
globalStyle(`html:has(${docsTools})`, {
  "@media": { [media.narrow]: { vars: { "--ardo-layout-headerHeight": "7.4rem" } } },
});
