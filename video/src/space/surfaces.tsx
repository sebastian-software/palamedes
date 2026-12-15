import { createContext, useContext, useEffect, useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";

import stone from "../../../site/public/storyline/kalkstein.jpg";
import wax from "../../../site/public/storyline/wachs.jpg";
import { C, shadow } from "./brand";

/*
 * The two materials the film shares with the home page: the limestone ground and
 * the wax tablet code is written on. The tiles are the site's own files.
 */
function useTile(src: string) {
  const handle = useMemo(() => delayRender(`tile ${src}`), [src]);
  useEffect(() => {
    const image = new Image();
    image.src = src;
    void image.decode().then(() => continueRender(handle));
  }, [handle, src]);
}

/** One tile wide, so no seam crosses the picture; lightened to the page's measured ground. */
export function StoneGround() {
  useTile(stone);
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(rgba(250, 246, 238, 0.42), rgba(250, 246, 238, 0.42)), url(${stone}) 0 0 / 1920px, ${C.stone}`,
      }}
    />
  );
}

/**
 * `plain` keeps the film as it was and changes colors, type, and emblem only.
 * `woven` also replaces the drifting dust with the home page's yarn and writes
 * code on its wax tablets.
 */
export type Look = "plain" | "woven";
export const LookContext = createContext<Look>("plain");

/** The colors for marking code on the current look's surface. */
export function useCodeTone(): { accent: string; mark: string } {
  return useContext(LookContext) === "woven"
    ? { accent: "#f8b995", mark: C.clayLight }
    : { accent: C.clay, mark: C.clayLine };
}

/** The surface code is written on. `marked` draws attention to its edge. */
export function Code({
  marked = false,
  ...surface
}: {
  children: ReactNode;
  width?: number;
  padding: string;
  marked?: boolean;
  style?: CSSProperties;
}) {
  if (useContext(LookContext) === "woven") return <Tablet {...surface} />;
  const { children, width, padding, style } = surface;
  return (
    <div
      style={{
        position: "relative",
        width,
        padding,
        color: C.ink,
        background: C.slip,
        border: `2.5px solid ${marked ? C.clayLine : C.hair}`,
        boxShadow: shadow(18, 30),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Code on a wax tablet in a wooden frame, like the listings on the home page. */
function Tablet({
  children,
  width,
  padding,
  style,
}: {
  children: ReactNode;
  width?: number;
  padding: string;
  style?: CSSProperties;
}) {
  useTile(wax);
  return (
    <div
      style={{
        position: "relative",
        width,
        padding,
        color: C.waxInk,
        background: `linear-gradient(rgba(47, 38, 32, 0.3), rgba(47, 38, 32, 0.3)), url(${wax}) 0 0 / 580px, ${C.wax}`,
        border: `14px solid ${C.wood}`,
        borderColor: "#96754f #7b5c3d #6c5035 #8a6a47",
        borderRadius: 5,
        boxShadow: "inset 0 5px 24px rgba(0, 0, 0, 0.6), 0 30px 50px -30px rgba(40, 26, 12, 0.7)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
