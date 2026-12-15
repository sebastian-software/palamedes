import { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill } from "remotion";

/*
 * Spun yarn drawn close up: three shaded strands with fibres, stray hairs and a
 * soft shadow on the ground. Threads are SVG paths in film pixels; later pieces
 * lie over earlier ones, so a path that crosses itself reads as a real tangle.
 */
export interface Thread {
  d: string;
  /** Overall thickness in pixels. */
  width: number;
  tone?: "clay" | "light" | "dim";
  /** How much of the path is laid, 0 to 1; the front is loose fleece. */
  drawn?: number;
}

const W = 1920;
const H = 1080;
const D = 2;
const TONES = {
  clay: { dark: [122, 46, 22], mid: [196, 90, 50], light: [238, 148, 106] },
  light: { dark: [150, 92, 66], mid: [236, 172, 138], light: [255, 222, 198] },
  dim: { dark: [92, 78, 58], mid: [150, 132, 104], light: [196, 180, 152] },
} as const;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43_758.5453;
  return s - Math.floor(s);
};
const mix = (a: readonly number[], b: readonly number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t)).join(",")})`;

interface P {
  x: number;
  y: number;
  a: number;
}

function sample(d: string): { pts: P[]; length: number } {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  const pts: P[] = [];
  for (let s = 0; s <= length; s += 1.5) {
    const p = path.getPointAtLength(s);
    const q = path.getPointAtLength(Math.min(length, s + 1));
    const r = path.getPointAtLength(Math.max(0, s - 1));
    pts.push({ x: p.x, y: p.y, a: Math.atan2(q.y - r.y, q.x - r.x) });
  }
  return { pts, length };
}

function draw(c: CanvasRenderingContext2D, thread: Thread, seed: number) {
  const { pts } = sample(thread.d);
  const tone = TONES[thread.tone ?? "clay"];
  const w = thread.width;
  const last = Math.floor((pts.length - 1) * (thread.drawn ?? 1));
  const loose = (i: number) =>
    (thread.drawn ?? 1) < 1 ? Math.max(0, 1 - ((last - i) * 1.5) / (w * 9)) : 0;
  const twist = w * 3.4;
  const strandAt = (i: number, j: number) => {
    const p = pts[i] as P;
    const l = loose(i);
    // The twist runs out toward a loose end, so the strands splay instead of coiling on.
    const tail = (w * 9) / 1.5;
    const u = l > 0 ? 1 - (last - i) / tail : 0;
    const wound = l > 0 ? last - tail + tail * (u - u * u * 0.5) : i;
    const turn = ((wound * 1.5) / twist) * Math.PI * 2 + (j * Math.PI * 2) / 3;
    const off = Math.sin(turn) * w * (0.24 + 0.3 * l * l) + l * l * (j - 1) * w * 0.55;
    return { x: p.x - Math.sin(p.a) * off, y: p.y + Math.cos(p.a) * off, z: Math.cos(turn), p };
  };
  const piece = Math.max(40, Math.round((w * 5) / 1.5));
  const lay = (from: number, to: number) => {
    for (let i = from; i < to; i += 1) {
      const order = [0, 1, 2]
        .map((j) => ({ a: strandAt(i, j), b: strandAt(Math.min(last, i + 2), j) }))
        .sort((m, n) => m.a.z - n.a.z);
      const l = loose(i);
      c.globalAlpha = l > 0.75 ? Math.max(0, 1 - (l - 0.75) * 4) : 1;
      for (const { a, b } of order) {
        const lit = a.z * 0.5 + 0.5;
        const seg = (dx: number, width: number, style: string) => {
          c.strokeStyle = style;
          c.lineWidth = width;
          c.beginPath();
          c.moveTo(a.x - Math.sin(a.p.a) * dx, a.y + Math.cos(a.p.a) * dx);
          c.lineTo(b.x - Math.sin(b.p.a) * dx, b.y + Math.cos(b.p.a) * dx);
          c.stroke();
        };
        const thin = 1 - 0.45 * l;
        seg(0, w * 0.56 * thin, mix(tone.dark, tone.mid, 0.15 + lit * 0.45));
        seg(-w * 0.03, w * 0.42 * thin, mix(tone.dark, tone.mid, 0.45 + lit * 0.55));
        seg(-w * 0.1, w * 0.16 * thin, mix(tone.mid, tone.light, lit * 0.75));
        // Fibres: fine lines that run a little against the strand.
        if (w > 8 && i % 3 === 0) {
          const f = (hash(i * 0.37 + a.z) - 0.5) * w * 0.36;
          seg(f, 0.7, mix(tone.dark, tone.light, hash(i * 1.3 + seed)));
        }
      }
    }
    c.globalAlpha = 1;
  };
  c.lineCap = "round";
  for (let from = 0; from < last; from += piece) {
    const to = Math.min(last, from + piece);
    c.save();
    c.shadowColor = "rgba(40, 22, 10, 0.5)";
    c.shadowBlur = w * 0.9 * D;
    c.shadowOffsetX = w * 0.18 * D;
    c.shadowOffsetY = w * 0.5 * D;
    c.strokeStyle = mix(tone.dark, tone.mid, 0.3);
    c.lineWidth = w * 0.7 * (1 - 0.8 * loose(to));
    c.beginPath();
    for (let i = from; i <= to; i += 2) {
      const p = pts[i] as P;
      if (i === from) c.moveTo(p.x, p.y);
      else c.lineTo(p.x, p.y);
    }
    if (loose(to) < 0.95) c.stroke();
    c.restore();
    lay(Math.max(0, from - Math.round(w * 1.6)), to);
  }
  // Stray hairs along the edge.
  for (let i = 0; i < last; i += Math.max(4, Math.round(w * 0.35))) {
    const h = hash(i * 0.91 + seed);
    if (h < 0.35) continue;
    const p = pts[i] as P;
    const side = hash(i * 2.3) > 0.5 ? 1 : -1;
    const nx = -Math.sin(p.a) * side;
    const ny = Math.cos(p.a) * side;
    const reach = w * (0.5 + h * 0.75);
    const lean = (hash(i * 3.1) - 0.3) * w * 1.1;
    c.globalAlpha = 0.5;
    c.strokeStyle = mix(tone.mid, tone.light, h);
    c.lineWidth = Math.max(0.6, w * 0.035);
    c.beginPath();
    c.moveTo(p.x + nx * w * 0.35, p.y + ny * w * 0.35);
    c.quadraticCurveTo(
      p.x + nx * reach * 0.9,
      p.y + ny * reach * 0.9,
      p.x + nx * reach + Math.cos(p.a) * lean,
      p.y + ny * reach + Math.sin(p.a) * lean,
    );
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function Yarn2D({ threads }: { threads: readonly Thread[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = useMemo(() => JSON.stringify(threads), [threads]);
  useLayoutEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(D, 0, 0, D, 0, 0);
    c.clearRect(0, 0, W, H);
    (JSON.parse(key) as Thread[]).forEach((thread, index) => draw(c, thread, index * 7.7));
  }, [key]);
  return (
    <AbsoluteFill>
      <canvas ref={canvas} width={W * D} height={H * D} style={{ width: W, height: H }} />
    </AbsoluteFill>
  );
}
