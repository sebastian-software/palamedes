import { useEffect, useMemo } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";

import stone from "../../../site/public/storyline/kalkstein.jpg";
import { C } from "./brand";

/**
 * The home page's limestone ground, one tile wide so no seam crosses the picture, and
 * lightened to the page's measured ground. The tile is the site's own file.
 */
export function StoneGround() {
  const handle = useMemo(() => delayRender("stone"), []);
  useEffect(() => {
    const image = new Image();
    image.src = stone;
    void image.decode().then(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(rgba(250, 246, 238, 0.42), rgba(250, 246, 238, 0.42)), url(${stone}) 0 0 / 1920px, ${C.stone}`,
      }}
    />
  );
}
