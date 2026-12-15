import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";

import { H, toScreen, type View, W } from "./camera";

/*
 * The film's yarn, as on the home page: three twisted strands with fibres and stray
 * hairs, drawn to a front that is still loose fleece and closes into the twist once
 * it stops. A thread is a list of knots in world coordinates, each with the frame
 * at which the front passes it; `until` holds the front there.
 */
export type Pt = readonly [number, number];

export interface Knot {
  p: Pt;
  f: number;
  until?: number;
}

export interface Strand {
  knots: readonly Knot[];
  /** Thickness in world pixels. */
  width: number;
}

interface Sample {
  x: number;
  y: number;
  s: number;
}

/** Centripetal Catmull-Rom, so uneven knots never loop. */
function curve(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): [number, number] {
  const next = (a: Pt, b: Pt, ti: number) =>
    ti + Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  const t0 = 0;
  const t1 = next(p0, p1, t0);
  const t2 = next(p1, p2, t1);
  const t3 = next(p2, p3, t2);
  const u = t1 + (t2 - t1) * t;
  const lerp = (a: Pt, b: Pt, ta: number, tb: number): Pt => [
    ((tb - u) / (tb - ta)) * a[0] + ((u - ta) / (tb - ta)) * b[0],
    ((tb - u) / (tb - ta)) * a[1] + ((u - ta) / (tb - ta)) * b[1],
  ];
  const a1 = lerp(p0, p1, t0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2);
  const b2 = lerp(a2, a3, t1, t3);
  const c = lerp(b1, b2, t1, t2);
  return [c[0], c[1]];
}

function sample(knots: readonly Knot[], step: number): { samples: Sample[]; at: number[] } {
  const points = knots.map((knot) => knot.p);
  const samples: Sample[] = [];
  const at: number[] = [];
  let s = 0;
  const push = (x: number, y: number) => {
    const last = samples.at(-1);
    if (last) s += Math.hypot(x - last.x, y - last.y);
    samples.push({ x, y, s });
  };
  for (let i = 0; i < points.length - 1; i++) {
    const b = points[i] as Pt;
    const c = points[i + 1] as Pt;
    const a = points[i - 1] ?? ([2 * b[0] - c[0], 2 * b[1] - c[1]] as const);
    const d = points[i + 2] ?? ([2 * c[0] - b[0], 2 * c[1] - b[1]] as const);
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < n; j++) {
      push(...curve(a, b, c, d, j / n));
      if (j === 0) at.push(s);
    }
  }
  const end = points.at(-1);
  if (end) push(end[0], end[1]);
  at.push(s);
  return { samples, at };
}

/** How far the front has come, and how long it has rested. */
function frontOf(knots: readonly Knot[], at: readonly number[], frame: number) {
  const events: { f: number; s: number; hold: boolean }[] = [];
  knots.forEach((knot, k) => {
    events.push({ f: knot.f, s: at[k] ?? 0, hold: knot.until !== undefined });
    if (knot.until !== undefined) events.push({ f: knot.until, s: at[k] ?? 0, hold: false });
  });
  const first = events[0];
  const last = events.at(-1);
  if (!first || !last || frame < first.f) return { front: -1, settle: 0 };
  if (frame >= last.f) return { front: last.s, settle: Math.min(1, (frame - last.f) / 24) };
  const i = events.findIndex((event, n) => n > 0 && frame < event.f) - 1;
  const a = events[i] as (typeof events)[number];
  const b = events[i + 1] as (typeof events)[number];
  if (a.s === b.s) return { front: a.s, settle: Math.min(1, (frame - a.f) / 24) };
  const t = (frame - a.f) / (b.f - a.f);
  const startsFromRest = i > 0 && events[i - 1]?.s === a.s;
  const eased = b.hold
    ? startsFromRest
      ? t * t * (3 - 2 * t)
      : 1 - (1 - t) ** 2
    : startsFromRest
      ? t * t
      : t;
  return { front: a.s + (b.s - a.s) * eased, settle: 0 };
}

const TONES = {
  clay: { dark: [122, 46, 22], mid: [190, 86, 48], light: [236, 146, 104] },
  light: { dark: [168, 98, 68], mid: [240, 178, 144], light: [255, 226, 204] },
} as const;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43_758.5453;
  return s - Math.floor(s);
};
const rgb = (a: readonly number[], b: readonly number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t)).join(",")})`;

function draw(
  c: CanvasRenderingContext2D,
  strand: Strand,
  view: View,
  frame: number,
  light: (x: number, y: number) => boolean,
) {
  const z = view.z;
  const step = Math.min(6, Math.max(1.2, 1.6 / z));
  const { samples, at } = sample(strand.knots, step);
  const { front, settle } = frontOf(strand.knots, at, frame);
  if (front < 0) return;
  const w0 = strand.width;
  const w = w0 * z;
  const fleece = w0 * 9;
  const twist = w0 * 3.4;
  const margin = w * 4 + 40;
  // Runs of samples that are drawn and on screen.
  const runs: Sample[][] = [];
  let run: Sample[] = [];
  for (const p of samples) {
    if (p.s > front) break;
    const [sx, sy] = toScreen(view, p.x, p.y);
    if (sx < -margin || sx > W + margin || sy < -margin || sy > H + margin) {
      if (run.length > 1) runs.push(run);
      run = [];
    } else run.push(p);
  }
  if (run.length > 1) runs.push(run);

  const loose = (s: number) => Math.max(0, 1 - (front - s) / fleece) * (1 - settle);
  c.lineCap = "round";
  for (const pts of runs) {
    const screen = pts.map((p) => toScreen(view, p.x, p.y));
    const angle = screen.map((_, i) => {
      const a = screen[Math.max(0, i - 1)] as [number, number];
      const b = screen[Math.min(screen.length - 1, i + 1)] as [number, number];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
    // A soft shadow on the stone, in three widening passes.
    for (const [k, alpha] of [
      [1.3, 0.06],
      [1, 0.08],
      [0.7, 0.12],
    ] as const) {
      c.globalAlpha = alpha;
      c.strokeStyle = "rgb(40, 22, 10)";
      c.lineWidth = w * k;
      c.beginPath();
      screen.forEach(([x, y], i) => {
        const p = pts[i] as Sample;
        if (loose(p.s) > 0.7) return;
        if (i === 0) c.moveTo(x + w * 0.2, y + w * 0.55);
        else c.lineTo(x + w * 0.2, y + w * 0.55);
      });
      c.stroke();
    }
    c.globalAlpha = 1;
    const strandAt = (i: number, j: number) => {
      const p = pts[i] as Sample;
      const [x, y] = screen[i] as [number, number];
      const a = angle[i] as number;
      const l = loose(p.s);
      const u = l > 0 ? 1 - (front - p.s) / fleece : 0;
      const wound = l > 0 ? front - fleece + fleece * (u - u * u * 0.5) : p.s;
      const turn = (wound / twist) * Math.PI * 2 + (j * Math.PI * 2) / 3;
      const off = (Math.sin(turn) * (0.24 + 0.3 * l * l) + l * l * (j - 1) * 0.55) * w;
      return { x: x - Math.sin(a) * off, y: y + Math.cos(a) * off, d: Math.cos(turn), l, a, p };
    };
    const every = w < 7 ? 2 : 1;
    for (let i = 0; i < pts.length - every; i += every) {
      const tone = light((pts[i] as Sample).x, (pts[i] as Sample).y) ? TONES.light : TONES.clay;
      const order = [0, 1, 2]
        .map((j) => ({ a: strandAt(i, j), b: strandAt(i + every, j) }))
        .sort((m, n) => m.a.d - n.a.d);
      for (const { a, b } of order) {
        const lit = a.d * 0.5 + 0.5;
        const thin = 1 - 0.45 * a.l;
        c.globalAlpha = a.l > 0.75 ? Math.max(0, 1 - (a.l - 0.75) * 4) : 1;
        const seg = (dx: number, width: number, style: string) => {
          c.strokeStyle = style;
          c.lineWidth = width;
          c.beginPath();
          c.moveTo(a.x - Math.sin(a.a) * dx, a.y + Math.cos(a.a) * dx);
          c.lineTo(b.x - Math.sin(b.a) * dx, b.y + Math.cos(b.a) * dx);
          c.stroke();
        };
        seg(0, w * 0.56 * thin, rgb(tone.dark, tone.mid, 0.15 + lit * 0.45));
        seg(-w * 0.03, w * 0.4 * thin, rgb(tone.dark, tone.mid, 0.5 + lit * 0.5));
        seg(-w * 0.1, w * 0.15 * thin, rgb(tone.mid, tone.light, lit * 0.75));
      }
    }
    // Stray hairs, seeded by arc length so they stay put while the camera moves.
    c.globalAlpha = 0.45;
    const gap = Math.max(4, w0 * 0.45);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as Sample;
      const cell = Math.floor(p.s / gap);
      if (Math.floor(((pts[i - 1] as Sample | undefined)?.s ?? -1) / gap) === cell) continue;
      const h = hash(cell * 0.913);
      if (h < 0.45) continue;
      const [x, y] = screen[i] as [number, number];
      const a = angle[i] as number;
      const side = hash(cell * 2.3) > 0.5 ? 1 : -1;
      const nx = -Math.sin(a) * side;
      const ny = Math.cos(a) * side;
      const reach = w * (0.5 + h * 0.7);
      const lean = (hash(cell * 3.1) - 0.3) * w;
      const tone = light(p.x, p.y) ? TONES.light : TONES.clay;
      c.strokeStyle = rgb(tone.mid, tone.light, h);
      c.lineWidth = Math.max(0.5, w * 0.035);
      c.beginPath();
      c.moveTo(x + nx * w * 0.35, y + ny * w * 0.35);
      c.quadraticCurveTo(
        x + nx * reach * 0.9,
        y + ny * reach * 0.9,
        x + nx * reach + Math.cos(a) * lean,
        y + ny * reach + Math.sin(a) * lean,
      );
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}

/** Where a thread lies at a frame, for things that hang from it. */
export function pointOn(knots: readonly Knot[], index: number): Pt {
  return (knots[index] as Knot).p;
}

export function Yarn({
  view,
  frame,
  strands,
  light,
}: {
  view: View;
  frame: number;
  strands: readonly Strand[];
  light: (x: number, y: number) => boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const density = Math.min(
    2,
    Math.max(1, typeof window === "undefined" ? 1 : window.devicePixelRatio),
  );
  useLayoutEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(density, 0, 0, density, 0, 0);
    c.clearRect(0, 0, W, H);
    for (const strand of strands) draw(c, strand, view, frame, light);
  });
  return (
    <AbsoluteFill>
      <canvas
        ref={canvas}
        width={W * density}
        height={H * density}
        style={{ width: W, height: H }}
      />
    </AbsoluteFill>
  );
}
