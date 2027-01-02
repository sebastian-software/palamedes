import type { CSSProperties, ReactNode } from "ardo/react";

/*
 * Parts of a scene: a place that shows once what its text says (see `scenes` in motion.ts).
 * At rest they are plain text in their final state; only an armed scene gives them a start.
 */

/** Text that is written from left to right. */
export function Typed({ children }: { children: ReactNode }) {
  return (
    <span className="typed">
      <span className="typed__ink">{children}</span>
    </span>
  );
}

/** Code that replaces other code: the former text shrinks to the width of the new one. */
export function Became({ from, to }: { from: string; to: string }) {
  return (
    <span
      className="became"
      data-from={from}
      style={{ "--from": from.length, "--to": to.length } as CSSProperties}
    >
      <span>{to}</span>
    </span>
  );
}
