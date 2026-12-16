import type { ArdoThemeProps } from "ardo/ui";
import { palette } from "kerameikos/ui";

/*
 * Ardo's document layout and the older marketing pages read these tokens, so
 * they take the Kerameikos family's ground, ink, clay accent, and type roles
 * without being restyled one by one. The values come from the family's
 * palette; the few mixed values below are the family's hairline (ink at 14 %)
 * and its paper and wash tints, written out as solid colours for Ardo.
 */
const FONT_INFORMATION = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const FONT_VOICE = '"Elena", "Elena Greek", "Elena Fallback", ui-serif, Georgia, serif';
const FONT_CODE = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const PALAMEDES_THEME = {
  color: "orange",
  accent: "orange",
  neutral: "amber",
  chroma: { neutral: 0.3 },
  fonts: {
    body: FONT_INFORMATION,
    heading: FONT_VOICE,
    mono: FONT_CODE,
  },
  tokens: {
    // The site's header floats over the page (components/frame/frame.css.ts,
    // HEADER_ROOM): Ardo keeps this much clear above the page and its sticky
    // sidebar and outline, and scrolls anchors below it.
    layout: { headerHeight: "5.3rem" },
  },
  light: {
    color: {
      brand: palette.clayDeep,
      brandDark: "#6f3119",
      brandSubtle: palette.clayWash,
      brandInk: "#fff8ef",
      accent: palette.clay,
      ring: palette.blue,
      bg: palette.stone,
      bgSoft: palette.stoneLight,
      bgMute: "#e8e1d2",
      text: palette.ink,
      textLight: palette.ink2,
      textLighter: "#56626a",
      border: "#d4d2ca",
      borderLight: "#e2ddd1",
      divider: "#d4d2ca",
      headerBg: "transparent",
      sidebarBg: "transparent",
      sidebarRailBg: palette.stoneLight,
    },
  },
} satisfies ArdoThemeProps;
