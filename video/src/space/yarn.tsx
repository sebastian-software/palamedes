import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";

import { fog, LENS, poseAt, type Shot, type Vec, viewOf } from "./camera";

/*
 * The home page's spun yarn, laid through the film's space: three twisted strands
 * that run from scene to scene ahead of the camera, loose fleece at the drawing
 * front, closing into the twist behind it. It lies behind every card.
 */
export interface Knot {
  p: Vec;
  /** The film frame at which the front of the yarn passes this point. */
  f: number;
  /** The frame at which the yarn's end is drawn past this point; without one, the yarn stays. */
  tail?: number;
}

const W = 1920;
const H = 1080;
/** The canvas holds twice the film's pixels, so a supersampled master stays sharp. */
const DENSITY = 2;
/** World units between samples, per full twist, and from the axis to a strand. */
const STEP = 6;
const TWIST = 64;
const AMP = 2.6;
const STRAND = 3.1;
/** World units over which the fleece closes into the twist. */
const FLEECE = 420;
const CLAY: Vec = [181, 82, 46];
const STONE: Vec = [243, 238, 227];

interface Sample {
  p: Vec;
  s: number;
  /** Frame at which the front is here. */
  f: number;
  tail: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Catmull-Rom through the knots, sampled at about equal steps. */
function samplesOf(knots: readonly Knot[]): Sample[] {
  const samples: Sample[] = [];
  let s = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const b = knots[i] as Knot;
    const c = knots[i + 1] as Knot;
    const a = knots[i - 1] ?? b;
    const d = knots[i + 2] ?? c;
    const span = Math.hypot(c.p[0] - b.p[0], c.p[1] - b.p[1], c.p[2] - b.p[2]);
    const count = Math.max(2, Math.round(span / STEP));
    for (let j = 0; j < count; j++) {
      const t = j / count;
      const at = (k: 0 | 1 | 2) =>
        0.5 *
        (2 * b.p[k] +
          (c.p[k] - a.p[k]) * t +
          (2 * a.p[k] - 5 * b.p[k] + 4 * c.p[k] - d.p[k]) * t * t +
          (3 * b.p[k] - a.p[k] - 3 * c.p[k] + d.p[k]) * t * t * t);
      const p: Vec = [at(0), at(1), at(2)];
      const last = samples.at(-1);
      if (last) s += Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]);
      const tail = b.tail === undefined || c.tail === undefined ? Infinity : mix(b.tail, c.tail, t);
      samples.push({ p, s, f: mix(b.f, c.f, t), tail });
    }
  }
  return samples;
}

interface Stroke {
  from: [number, number];
  to: [number, number];
  depth: number;
  width: number;
  color: string;
  alpha: number;
}

export function Yarn({
  shots,
  frame,
  strand,
}: {
  shots: readonly Shot[];
  frame: number;
  strand: readonly Knot[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    context.clearRect(0, 0, W, H);
    const pose = poseAt(shots, frame);
    const roll = (pose.roll * Math.PI) / 180;
    const samples = samplesOf(strand).filter((sample) => sample.f <= frame && sample.tail > frame);
    const front = samples.at(-1)?.s ?? 0;
    // Once the yarn has arrived, the last of the fleece closes into the twist too.
    const settled = Math.min(1, Math.max(0, (frame - (strand.at(-1)?.f ?? 0)) / 30));
    const strokes: Stroke[] = [];
    let before: { at: [number, number][]; lift: number[]; depth: number } | null = null;
    for (let i = 0; i < samples.length - 1; i++) {
      const here = samples[i] as Sample;
      const next = samples[i + 1] as Sample;
      const [vx, vy, depth] = viewOf(pose, here.p);
      const [nx, ny, nextDepth] = viewOf(pose, next.p);
      const k = LENS / Math.max(1, depth);
      const x = vx * k;
      const y = vy * k;
      if (depth < 130 || nextDepth < 130 || Math.hypot(x, y) > 1500 || next.s - here.s > STEP * 4) {
        before = null;
        continue;
      }
      const kn = LENS / nextDepth;
      const heading = Math.atan2(ny * kn - y, nx * kn - x);
      const loose = (1 - Math.min(1, (front - here.s) / FLEECE)) * (1 - settled);
      const amp = AMP * (1 + 3.4 * loose * loose) * k;
      const phase = (here.s / TWIST) * Math.PI * 2;
      const at: [number, number][] = [];
      const lift: number[] = [];
      for (let j = 0; j < 3; j++) {
        const turn = phase + (j * Math.PI * 2) / 3;
        const off = Math.sin(turn) * amp;
        const px = x - Math.sin(heading) * off;
        const py = y + Math.cos(heading) * off;
        at.push([
          W / 2 + px * Math.cos(roll) - py * Math.sin(roll),
          H / 2 + px * Math.sin(roll) + py * Math.cos(roll),
        ]);
        lift.push(Math.cos(turn));
      }
      if (before) {
        // Far yarn fades into the stone by color, so overlapping strokes never show as beads.
        const far = fog(Math.max(depth, 600));
        const near = Math.min(1, Math.max(0, (depth - 130) / 260));
        for (let j = 0; j < 3; j++) {
          const light = 0.8 + 0.2 * ((lift[j] as number) * 0.5 + 0.5);
          const channel = (c: 0 | 1 | 2) => Math.round(mix(STONE[c], CLAY[c] * light, far));
          strokes.push({
            from: before.at[j] as [number, number],
            to: at[j] as [number, number],
            depth: depth - (lift[j] as number) * AMP,
            width: STRAND * k * (1 - 0.35 * loose),
            color: `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`,
            alpha: near * Math.max(settled, Math.min(1, (front - here.s) / 60)),
          });
        }
      }
      before = { at, lift, depth };
    }
    strokes.sort((a, b) => b.depth - a.depth);
    context.lineCap = "round";
    for (const stroke of strokes) {
      context.globalAlpha = stroke.alpha;
      context.strokeStyle = stroke.color;
      context.lineWidth = Math.max(0.5, stroke.width);
      context.beginPath();
      context.moveTo(...stroke.from);
      context.lineTo(...stroke.to);
      context.stroke();
    }
  }, [shots, frame, strand]);
  return (
    <AbsoluteFill>
      <canvas
        ref={canvas}
        width={W * DENSITY}
        height={H * DENSITY}
        style={{ width: W, height: H }}
      />
    </AbsoluteFill>
  );
}
