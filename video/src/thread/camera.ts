/*
 * A flat camera over one wide table: a key names the world point at the middle of
 * the frame and the zoom. Keys are joined by monotone cubic curves (zoom in log
 * space), so the camera flows through a key without overshooting it and rests
 * where two keys agree.
 */
export interface Key {
  f: number;
  x: number;
  y: number;
  z: number;
}

export interface View {
  x: number;
  y: number;
  z: number;
}

export const W = 1920;
export const H = 1080;

const channels = (key: Key) => [key.x, key.y, Math.log(key.z)];

export function viewAt(keys: readonly Key[], frame: number): View {
  const first = keys[0];
  const last = keys.at(-1);
  if (!first || !last) throw new Error("A camera needs a key.");
  const view = (v: number[]): View => ({ x: v[0] ?? 0, y: v[1] ?? 0, z: Math.exp(v[2] ?? 0) });
  if (frame <= first.f) return view(channels(first));
  if (frame >= last.f) return view(channels(last));
  const i = keys.findIndex((key, n) => n > 0 && frame <= key.f) - 1;
  const a = keys[i] as Key;
  const b = keys[i + 1] as Key;
  const span = b.f - a.f;
  const t = (frame - a.f) / span;
  const tangent = (key: Key, prev: Key | undefined, next: Key | undefined, c: number) => {
    if (!prev || !next) return 0;
    const here = channels(key)[c] ?? 0;
    const into = (here - (channels(prev)[c] ?? 0)) / (key.f - prev.f);
    const out = ((channels(next)[c] ?? 0) - here) / (next.f - key.f);
    return into * out <= 0 ? 0 : 2 / (1 / into + 1 / out);
  };
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
  const h10 = t ** 3 - 2 * t ** 2 + t;
  const h01 = -2 * t ** 3 + 3 * t ** 2;
  const h11 = t ** 3 - t ** 2;
  return view(
    channels(a).map(
      (value, c) =>
        h00 * value +
        h10 * span * tangent(a, keys[i - 1], b, c) +
        h01 * (channels(b)[c] ?? 0) +
        h11 * span * tangent(b, a, keys[i + 2], c),
    ),
  );
}

/** A world point on screen. */
export const toScreen = (view: View, x: number, y: number): [number, number] => [
  (x - view.x) * view.z + W / 2,
  (y - view.y) * view.z + H / 2,
];
