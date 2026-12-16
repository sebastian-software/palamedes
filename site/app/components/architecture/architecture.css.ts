import { globalStyle, style } from "@vanilla-extract/css";
import { media, vars } from "kerameikos/ui";

/* The architecture page: the five layers of the machine and the boundary under two of them. */

const { color, font, step, surface, weight, caps } = vars;

export const notes = style({ display: "grid", gap: "1.4rem" });

export const layers = style({
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  borderTop: `1.5px solid ${surface.rule}`,
  borderBottom: `1.5px solid ${surface.rule}`,
  "@media": { [media.narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
export const layer = style({
  padding: "1rem 1rem 1.2rem",
  fontSize: step["-1"],
  lineHeight: 1.5,
  selectors: { "& + &": { borderLeft: "1.5px dotted rgba(68, 81, 90, 0.4)" } },
  "@media": {
    [media.narrow]: {
      selectors: {
        "& + &": { borderLeft: 0, borderTop: "1.5px dotted rgba(68, 81, 90, 0.4)" },
      },
    },
  },
});
/** The native core: the layer the others hand their work to. */
export const layerCore = style([layer, { background: color.clayWash }]);
globalStyle(`${layer} + ${layerCore}, ${layerCore} + ${layer}`, {
  borderLeft: "1.5px dotted rgba(68, 81, 90, 0.4)",
});
export const layerNumber = style({
  display: "block",
  font: `400 ${step["-2"]}/1 ${font.code}`,
  color: surface.inkSoft,
});
export const layerName = style({
  margin: "1.2rem 0 0.3rem",
  font: `400 ${step["1"]}/1.25 ${font.voice}`,
});

/** The typed boundary, under the toolchain and the native core. */
export const boundary = style({
  width: "40%",
  marginLeft: "20%",
  padding: "0.6rem 1rem",
  background: color.sageLight,
  font: `${weight.medium} ${step["-2"]}/1.4 ${font.information}`,
  letterSpacing: caps.label,
  textTransform: "uppercase",
  "@media": { [media.narrow]: { width: "auto", marginLeft: 0 } },
});

export const mechanismNumber = style({
  display: "block",
  marginBottom: "0.2rem",
  font: `400 ${step["-2"]}/1 ${font.code}`,
  color: surface.inkSoft,
});
