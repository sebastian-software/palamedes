import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";

import { fog, LENS, poseAt, type Shot, type Vec, viewOf } from "../space/camera";

/*
 * The thread of the depth film: a fine twisted cord, as thin as the line on the home
 * page, laid through the space. It narrows with distance, fades into the stone, and
 * is drawn up to a front that moves on from knot to knot; `until` holds it there.
 */
export interface Knot {
  p: Vec;
  f: number;
  until?: number;
}

export interface Cord {
  knots: readonly Knot[];
  /** Thickness in world pixels. */
  width: number;
  /** Fades the whole cord, with the scene it belongs to. */
  alpha?: number;
}

interface Sample {
  p: Vec;
  s: number;
}

const W = 1920;
const H = 1080;
/** The sway: world pixels of lift, world pixels per wave, radians per frame. */
const SWAY = { height: 11, length: 1600, speed: 0.07 };

function curve(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const gap = (a: Vec, b: Vec) =>
    Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) ** 0.5);
  const t1 = gap(p0, p1);
  const t2 = t1 + gap(p1, p2);
  const t3 = t2 + gap(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const lerp = (a: Vec, b: Vec, ta: number, tb: number): Vec => {
    const k = (u - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const a1 = lerp(p0, p1, 0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  return lerp(lerp(a1, a2, 0, t2), lerp(a2, a3, t1, t3), t1, t2);
}

function sample(knots: readonly Knot[], step: number) {
  const pts = knots.map((knot) => knot.p);
  const samples: Sample[] = [];
  const at: number[] = [];
  let s = 0;
  const push = (p: Vec) => {
    const last = samples.at(-1);
    if (last) s += Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]);
    samples.push({ p, s });
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const b = pts[i] as Vec;
    const c = pts[i + 1] as Vec;
    const a = pts[i - 1] ?? ([2 * b[0] - c[0], 2 * b[1] - c[1], 2 * b[2] - c[2]] as const);
    const d = pts[i + 2] ?? ([2 * c[0] - b[0], 2 * c[1] - b[1], 2 * c[2] - b[2]] as const);
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / step));
    for (let j = 0; j < n; j++) {
      push(curve(a, b, c, d, j / n));
      if (j === 0) at.push(s);
    }
  }
  const end = pts.at(-1);
  if (end) push(end);
  at.push(s);
  return { samples, at };
}

function frontOf(knots: readonly Knot[], at: readonly number[], frame: number): number {
  const events: { f: number; s: number; hold: boolean }[] = [];
  knots.forEach((knot, k) => {
    events.push({ f: knot.f, s: at[k] ?? 0, hold: knot.until !== undefined });
    if (knot.until !== undefined) events.push({ f: knot.until, s: at[k] ?? 0, hold: false });
  });
  const first = events[0];
  const last = events.at(-1);
  if (!first || !last || frame < first.f) return -1;
  if (frame >= last.f) return last.s;
  const i = events.findIndex((event, n) => n > 0 && frame < event.f) - 1;
  const a = events[i] as (typeof events)[number];
  const b = events[i + 1] as (typeof events)[number];
  if (a.s === b.s) return a.s;
  const t = (frame - a.f) / (b.f - a.f);
  const fromRest = i > 0 && events[i - 1]?.s === a.s;
  const eased = b.hold ? (fromRest ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2) : fromRest ? t * t : t;
  return a.s + (b.s - a.s) * eased;
}

function draw(c: CanvasRenderingContext2D, cord: Cord, shots: readonly Shot[], frame: number) {
  if ((cord.alpha ?? 1) < 0.005) return;
  const pose = poseAt(shots, frame);
  const { samples, at } = sample(cord.knots, 9);
  const front = frontOf(cord.knots, at, frame);
  if (front < 0) return;
  const pts: { x: number; y: number; w: number; a: number; s: number }[] = [];
  const flush = () => {
    if (pts.length > 1) stroke(c, pts, cord.width, front);
    pts.length = 0;
  };
  for (const point of samples) {
    if (point.s > front) break;
    // A slow wave runs along the whole cord, so it hangs in the air and never jumps.
    const wave = Math.sin((point.s / SWAY.length) * Math.PI * 2 - frame * SWAY.speed);
    const [vx, vy, depth] = viewOf(pose, [point.p[0], point.p[1] + wave * SWAY.height, point.p[2]]);
    if (depth < 140) {
      flush();
      continue;
    }
    const k = LENS / depth;
    const x = W / 2 + vx * k;
    const y = H / 2 + vy * k;
    if (x < -400 || x > W + 400 || y < -400 || y > H + 400) {
      flush();
      continue;
    }
    // Close to the lens the cord stays fine and fades, instead of swelling into a rope.
    const near = Math.min(1, Math.max(0, (depth - 300) / 700));
    pts.push({
      x,
      y,
      w: Math.min(cord.width * k, 9),
      a: fog(depth, 12_000) * near * (cord.alpha ?? 1),
      s: point.s,
    });
  }
  flush();
}

/** One visible run: a dark core, the clay body, and light twists across it. */
function stroke(
  c: CanvasRenderingContext2D,
  pts: readonly { x: number; y: number; w: number; a: number; s: number }[],
  width: number,
  front: number,
) {
  c.lineCap = "round";
  const tail = (s: number) => Math.min(1, (front - s) / (width * 14));
  const pass = (style: string, scale: number, dy: number) => {
    c.strokeStyle = style;
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i] as (typeof pts)[number];
      const q = pts[i + 1] as (typeof pts)[number];
      c.globalAlpha = p.a * (0.35 + 0.65 * tail(p.s));
      c.lineWidth = Math.max(0.6, p.w * scale * (0.55 + 0.45 * tail(p.s)));
      c.beginPath();
      c.moveTo(p.x, p.y + p.w * dy);
      c.lineTo(q.x, q.y + q.w * dy);
      c.stroke();
    }
  };
  // A faint shadow below, as if the cord were lifted off the stone.
  pass("rgba(60, 34, 16, 0.18)", 1.1, 1.4);
  pass("rgb(124, 48, 24)", 1, 0);
  pass("rgb(184, 84, 48)", 0.7, -0.06);
  // The twist: short light strokes across the cord, at the spinning angle.
  c.strokeStyle = "rgb(232, 150, 112)";
  const pitch = width * 1.7;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i] as (typeof pts)[number];
    const prev = pts[i - 1] as (typeof pts)[number];
    if (Math.floor(p.s / pitch) === Math.floor(prev.s / pitch)) continue;
    const q = pts[i + 1] as (typeof pts)[number];
    const angle = Math.atan2(q.y - prev.y, q.x - prev.x) + 0.95;
    const half = p.w * 0.42;
    c.globalAlpha = p.a * 0.85 * tail(p.s);
    c.lineWidth = Math.max(0.5, p.w * 0.22);
    c.beginPath();
    c.moveTo(p.x - Math.cos(angle) * half, p.y - Math.sin(angle) * half);
    c.lineTo(p.x + Math.cos(angle) * half, p.y + Math.sin(angle) * half);
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function Cords({
  shots,
  frame,
  cords,
}: {
  shots: readonly Shot[];
  frame: number;
  cords: readonly Cord[];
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
    for (const cord of cords) draw(c, cord, shots, frame);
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
