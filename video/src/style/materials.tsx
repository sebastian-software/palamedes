import type { CSSProperties, ReactNode } from "react";
import { useEffect, useMemo } from "react";
import { AbsoluteFill, continueRender, delayRender, Img, staticFile } from "remotion";

import forest from "../../../site/public/storyline/gruen.jpg";
import stone from "../../../site/public/storyline/kalkstein.jpg";
import papyrus from "../../../site/public/storyline/papyrus.jpg";
import clay from "../../../site/public/storyline/ton.jpg";
import wax from "../../../site/public/storyline/wachs.jpg";
import { C, CAPS, FONT } from "../space/brand";

const TILES = [forest, stone, papyrus, clay, wax];

/** Wait for every texture once; CSS backgrounds do not hold a render back. */
export function useTextures() {
  const handle = useMemo(() => delayRender("textures"), []);
  useEffect(() => {
    void Promise.all(
      TILES.map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }),
    ).then(() => continueRender(handle));
  }, [handle]);
}

const veil = (rgba: string) => `linear-gradient(${rgba}, ${rgba})`;

export const GROUND = {
  stone: `${veil("rgba(250, 246, 238, 0.42)")}, url(${stone}) 0 0 / 1920px`,
  clay: `${veil("rgba(122, 44, 20, 0.6)")}, url(${clay}) 0 0 / 760px`,
  forest: `${veil("rgba(44, 58, 37, 0.74)")}, url(${forest}) 0 0 / 520px`,
  wax: `${veil("rgba(47, 38, 32, 0.3)")}, url(${wax}) 0 0 / 1300px`,
};

export const Ground = ({ of, style }: { of: keyof typeof GROUND; style?: CSSProperties }) => (
  <AbsoluteFill style={{ background: GROUND[of], ...style }} />
);

export const Place = ({
  x,
  y,
  r = 0,
  children,
  style,
}: {
  x: number;
  y: number;
  r?: number;
  children: ReactNode;
  style?: CSSProperties;
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      transform: `translate(-50%, -50%) rotate(${r}deg)`,
      width: "max-content",
      ...style,
    }}
  >
    {children}
  </div>
);

export function Tablet({
  children,
  padding = "44px 56px",
  frame = 22,
  style,
}: {
  children: ReactNode;
  padding?: string;
  frame?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        padding,
        color: C.waxInk,
        background: GROUND.wax,
        border: `${frame}px solid ${C.wood}`,
        borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
        borderRadius: 7,
        boxShadow:
          "inset 0 8px 36px rgba(0, 0, 0, 0.65), 0 2px 2px rgba(40, 26, 12, 0.4), 0 44px 60px -30px rgba(40, 26, 12, 0.75)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** A sheet of papyrus; `note` is the yellower kind the page writes remarks on. */
export function Sheet({
  name,
  badge,
  note = false,
  width,
  children,
  style,
}: {
  name?: ReactNode;
  badge?: ReactNode;
  note?: boolean;
  width?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        boxSizing: "border-box",
        width,
        padding: "22px 28px 26px",
        color: C.ink,
        background: note
          ? `${veil("rgba(247, 234, 208, 0.62)")}, url(${papyrus}) 0 0 / 620px`
          : `${veil("rgba(250, 246, 238, 0.5)")}, url(${papyrus}) 0 0 / 620px`,
        boxShadow:
          "0 1px 0 rgba(60, 40, 20, 0.25), 0 3px 6px rgba(40, 26, 12, 0.18), 0 34px 44px -26px rgba(40, 26, 12, 0.6)",
        ...style,
      }}
    >
      {name ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 30,
            paddingBottom: 12,
            marginBottom: 14,
            borderBottom: "2px dotted rgba(68, 81, 90, 0.45)",
            fontFamily: FONT.mono,
            fontSize: 22,
            color: C.inkSoft,
          }}
        >
          <span>{name}</span>
          {badge}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export const Code = ({
  size = 21,
  color = "inherit",
  children,
  style,
}: {
  size?: number;
  color?: string;
  children: ReactNode;
  style?: CSSProperties;
}) => (
  <pre
    style={{ margin: 0, fontFamily: FONT.mono, fontSize: size, lineHeight: 1.62, color, ...style }}
  >
    {children}
  </pre>
);

/** A clay label on a string: the page's sentence tag. `left` is where its hole points. */
export function Tag({
  label,
  children,
  size = 30,
  style,
}: {
  label?: string;
  children: ReactNode;
  size?: number;
  style?: CSSProperties;
}) {
  const cut = size * 1.05;
  return (
    <div style={{ filter: "drop-shadow(0 14px 12px rgba(40, 22, 10, 0.42))", ...style }}>
      <div
        style={{
          position: "relative",
          padding: `${size * 0.5}px ${size * 0.95}px ${size * 0.56}px ${size * 2}px`,
          background: `${veil("rgba(146, 60, 30, 0.6)")}, url(${clay}) 0 0 / 420px`,
          color: "#fff3e6",
          clipPath: `polygon(${cut}px 0, 100% 0, 100% 100%, ${cut}px 100%, 0 50%)`,
          fontFamily: FONT.mono,
          fontSize: size,
          lineHeight: 1.25,
          whiteSpace: "pre",
        }}
      >
        <span
          style={{
            position: "absolute",
            left: size * 0.95,
            top: "50%",
            width: size * 0.42,
            height: size * 0.42,
            marginTop: -size * 0.21,
            borderRadius: 999,
            background: "#f3e4d2",
            boxShadow: "inset 0 2px 3px rgba(40, 16, 6, 0.55)",
          }}
        />
        {label ? (
          <span
            style={{
              display: "block",
              fontFamily: FONT.sans,
              fontWeight: 500,
              fontSize: size * 0.56,
              letterSpacing: "0.15em",
              textTransform: "uppercase",
              color: "#ffe9d8",
            }}
          >
            {label}
          </span>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export const Inscription = ({
  size,
  color = C.ink,
  children,
  style,
}: {
  size: number;
  color?: string;
  children: ReactNode;
  style?: CSSProperties;
}) => (
  <div
    style={{
      fontFamily: FONT.display,
      fontSize: size,
      lineHeight: 1.08,
      letterSpacing: CAPS.inscription,
      color,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Sans = ({
  size,
  color = C.ink,
  weight = 400,
  children,
  style,
}: {
  size: number;
  color?: string;
  weight?: number;
  children: ReactNode;
  style?: CSSProperties;
}) => (
  <div
    style={{
      fontFamily: FONT.sans,
      fontSize: size,
      fontWeight: weight,
      lineHeight: 1.4,
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

/** A framework's mark on its white plate, with its name, as in the page's weave. */
export function Plate({
  asset,
  name,
  w,
  h,
  size = 78,
  color,
  label,
}: {
  asset: string;
  name: string;
  w: number;
  h: number;
  size?: number;
  color: string;
  /** What lies behind the name, so the thread passes under it. */
  label: string;
}) {
  const k = (size * 0.62) / Math.max(w, h);
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: size * 0.16 }}>
      <div
        style={{
          width: size,
          height: size,
          display: "grid",
          placeItems: "center",
          background: "#fff",
          borderRadius: size * 0.16,
          boxShadow: "0 12px 18px -8px rgba(20, 14, 6, 0.6)",
        }}
      >
        <Img src={staticFile(`logos/${asset}`)} style={{ width: w * k, height: h * k }} />
      </div>
      <Sans
        size={size * 0.25}
        weight={600}
        color={color}
        style={{
          maxWidth: size * 1.3,
          padding: `${size * 0.04}px ${size * 0.1}px`,
          lineHeight: 1.15,
          textAlign: "center",
          background: label,
        }}
      >
        {name}
      </Sans>
    </div>
  );
}
