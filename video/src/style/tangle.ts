/** A seeded tangle: one thread that comes in, wanders over itself, and leaves again. */
export function tangle({
  x,
  y,
  rx,
  ry,
  turns,
  seed,
  from,
  to,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  turns: number;
  seed: number;
  from: readonly [number, number];
  to: readonly [number, number];
}): string {
  let s = seed;
  const next = () => {
    s = (s * 16_807) % 2_147_483_647;
    return s / 2_147_483_647;
  };
  const points: (readonly [number, number])[] = [from, [(from[0] + x - rx) / 2, (from[1] + y) / 2]];
  let angle = Math.PI;
  for (let i = 0; i < turns; i++) {
    // Uneven steps and changes of direction, so the loops cross instead of coiling.
    angle += (next() < 0.3 ? -1 : 1) * (1.5 + next() * 1.5);
    const reach = 0.35 + 0.7 * next();
    points.push([x + Math.cos(angle) * rx * reach, y + Math.sin(angle) * ry * reach]);
  }
  points.push([(to[0] + x + rx) / 2, (to[1] + y) / 2], to);
  const n = (v: number) => v.toFixed(1);
  let d = `M${n(points[0]?.[0] ?? 0)} ${n(points[0]?.[1] ?? 0)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i] as readonly [number, number];
    const p2 = points[i + 1] as readonly [number, number];
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const k = 5.2;
    d += ` C${n(p1[0] + (p2[0] - p0[0]) / k)} ${n(p1[1] + (p2[1] - p0[1]) / k)} ${n(p2[0] - (p3[0] - p1[0]) / k)} ${n(p2[1] - (p3[1] - p1[1]) / k)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}
