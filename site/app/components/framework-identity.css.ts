import { style } from "@vanilla-extract/css";

/* A framework's unmodified mark in a fixed slot, then its name. */
export const identity = style({
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--pmds-identity-gap, 0.7rem)",
  minHeight: "2rem",
  verticalAlign: "middle",
  whiteSpace: "nowrap",
});
export const slot = style({
  display: "inline-flex",
  flexShrink: 0,
  alignItems: "center",
  height: "2rem",
});
export const mark = style({ flexShrink: 0, objectFit: "contain", objectPosition: "right" });
