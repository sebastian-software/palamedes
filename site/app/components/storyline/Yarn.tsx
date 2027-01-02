/*
 * The marks the thread is drawn from (thread.ts reads their geometry; without WebGL the
 * stylesheet draws them as they are). On a wide screen the thread runs down the margin of a stop
 * and crosses over to the other side before the next one. A narrow screen has no margin to spare:
 * there the thread leaves a label at the right edge and comes back in before the next label.
 */

/** A straight run down the margin. Wide screens only, except where a place says otherwise. */
export function Rail() {
  return (
    <span className="rail" aria-hidden="true">
      <i />
    </span>
  );
}

const ACROSS = {
  l: "M54,0 C54,36 6,8 6,54 L6,100",
  r: "M6,0 C6,36 54,8 54,54 L54,100",
  on: "M6,0 L6,100",
};

/**
 * The way to the next label on a wide screen: over to the side it stands on, or straight on.
 * `ashore` starts the line above the bridge, where the wave of the green section begins.
 */
export function Across({ to, ashore = false }: { to: keyof typeof ACROSS; ashore?: boolean }) {
  return (
    <span
      className={`bridge__draw bridge__draw--wide${ashore ? " bridge__draw--ashore" : ""}`}
      aria-hidden="true"
    >
      <svg
        className="bridge__line"
        viewBox={ashore ? "0 -22 100 122" : "0 0 100 100"}
        preserveAspectRatio="none"
      >
        <path
          d={ashore ? ACROSS[to].replace(",0", ",-22 L6,0") : ACROSS[to]}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

/** In from the right edge and down to the next label. Narrow screens only. */
export function SwingIn() {
  return (
    <span className="bridge__draw bridge__draw--narrow" aria-hidden="true">
      <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none" data-run="">
        <path
          d="M112,10 C92,0 84,24 62,22 C38,20 6,16 6,58 L6,100"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

/** From the label out to the right edge. Narrow screens only. */
export function Leave() {
  return (
    <span className="stop__yarn" aria-hidden="true">
      <svg className="bridge__line" viewBox="0 0 100 100" preserveAspectRatio="none" data-run="120">
        <path d="M20,50 C44,50 56,92 74,74 C88,60 94,24 108,30" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}
