import { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

import { C } from "./brand";

/*
 * The detailed Palamedes mark, drawn rather than shown: the ring runs round
 * first, the scribe's outlines trace themselves, the fills follow, and the three
 * cranes come last. The drawing reads the family's own mark.svg at render time,
 * so the mark has one source.
 */
interface Part {
  fill: string;
  /** The compound path, filled as a whole so its holes stay open. */
  d: string;
  /** The same path, one outline at a time, for tracing. */
  outlines: string[];
}
interface Mark {
  scribe: Part;
  gold: Part;
  cranes: Part;
}

/** Split a compound path into outlines that each start with an absolute move. */
function outlinesOf(d: string): { start: [number, number]; d: string }[] {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  let x = 0;
  let y = 0;
  return (d.match(/[Mm][^Mm]*/gu) ?? []).map((piece) => {
    const move = /^([Mm])\s*(-?(?:\d+\.?\d*|\.\d+))[\s,]*(-?(?:\d+\.?\d*|\.\d+))/u.exec(piece);
    if (!move) throw new Error("Unexpected path data in the mark.");
    const [head, kind, dx, dy] = move;
    x = kind === "M" ? Number(dx) : x + Number(dx);
    y = kind === "M" ? Number(dy) : y + Number(dy);
    const rest = piece.slice(head.length);
    // Numbers right after a move are line segments, in the move's own mode.
    const line = /^[\s,\-.\d]/u.test(rest) ? (kind === "M" ? "L" : "l") : "";
    const outline = { start: [x, y] as [number, number], d: `M${x} ${y}${line}${rest}` };
    // The next relative move counts from where this outline ends.
    path.setAttribute("d", outline.d);
    ({ x, y } = path.getPointAtLength(path.getTotalLength()));
    return outline;
  });
}

/** The cranes fly in the upper right of the mark, over the laurel and the scribe. */
const isCrane = ([x, y]: [number, number]) => x > 128 && y < 92;

function readMark(text: string): Mark {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const paths = [...doc.querySelectorAll("g path")];
  const part = (fill: string, keep: (start: [number, number]) => boolean): Part => {
    const path = paths.find((candidate) => candidate.getAttribute("fill") === fill);
    const outlines = outlinesOf(path?.getAttribute("d") ?? "")
      .filter(({ start }) => keep(start))
      .map((outline) => outline.d);
    return { fill, d: outlines.join(""), outlines };
  };
  return {
    scribe: part("#0e2a4d", () => true),
    gold: part("#bc8a45", (start) => !isCrane(start)),
    cranes: part("#bc8a45", isCrane),
  };
}

let cached: Mark | null = null;

function useMark(): Mark | null {
  const [mark, setMark] = useState<Mark | null>(cached);
  const handle = useMemo(() => (cached ? null : delayRender("palamedes-mark.svg")), []);
  useEffect(() => {
    if (cached || handle === null) return;
    void fetch(staticFile("palamedes-mark.svg"))
      .then((response) => response.text())
      .then((text) => {
        cached = readMark(text);
        setMark(cached);
        continueRender(handle);
      });
  }, [handle]);
  return mark;
}

const ramp = (t: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));

/** One part of the mark: its outlines trace between `from` and `to`, then it fills. */
function Drawn({ part, t, from, to }: { part: Part; t: number; from: number; to: number }) {
  const span = to - from;
  return (
    <>
      {t < 1
        ? part.outlines.map((d, index) => {
            const start = from + (index / part.outlines.length) * span * 0.5;
            return (
              <path
                key={d.slice(0, 24)}
                d={d}
                pathLength={1}
                fill="none"
                stroke={part.fill}
                strokeWidth={0.7}
                strokeDasharray={1}
                strokeDashoffset={1 - ramp(t, start, start + span * 0.5)}
              />
            );
          })
        : null}
      <path d={part.d} fill={part.fill} fillOpacity={ramp(t, from + span * 0.55, to)} />
    </>
  );
}

/** Draw the mark; `t` runs 0 → 1 over the whole drawing. */
export function DrawnLogo({ t, size }: { t: number; size: number }) {
  const mark = useMark();
  if (!mark) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      fillRule="evenodd"
      style={{ display: "block" }}
    >
      <clipPath id="palamedes-window">
        <circle cx="120" cy="120" r="97" />
      </clipPath>
      {/* The paper disc the mark stands on over a textured ground, as in the site's header. */}
      <circle cx="120" cy="120" r="112" fill={C.slip} opacity={ramp(t, 0, 0.25)} />
      <g clipPath="url(#palamedes-window)">
        <Drawn part={mark.scribe} t={t} from={0.08} to={0.75} />
        <Drawn part={mark.gold} t={t} from={0.45} to={0.85} />
        <Drawn part={mark.cranes} t={t} from={0.65} to={1} />
      </g>
      <circle
        cx="120"
        cy="120"
        r="112"
        fill="none"
        stroke="#bc8a45"
        strokeWidth="10"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - ramp(t, 0, 0.3)}
        transform="rotate(-90 120 120)"
      />
    </svg>
  );
}
