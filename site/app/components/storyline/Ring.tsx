/*
 * The ring of stop V: what the core runtime carries, in two quarters and three sixths. The
 * shares are the ones the words beside it name, so the cuts stand where a reader expects them.
 */

const CENTER = { x: 500, y: 220 };
const OUTER = 178;
const INNER = 122;
/** The gap between two pieces. It is as wide at the inner edge as at the outer one. */
const GAP = 6;
/** How far from the center a leader starts. */
const DOT = 186;

/** Clockwise from the top; `lead` is the rest of the leader, out to the words. */
const PIECES = [
  { from: 0, to: 90, color: "#fbf5e8", lead: "L690,70 H760" },
  { from: 90, to: 180, color: "#f1e5cb", lead: "L690,370 H760" },
  { from: 180, to: 240, color: "#e7d6b4", lead: "L340,400 H240" },
  { from: 240, to: 300, color: "#dcc79f", lead: "H240" },
  { from: 300, to: 360, color: "#d1b88a", lead: "L330,50 H240" },
];

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function at(radius: number, angle: number): [string, string] {
  return [
    (CENTER.x + radius * Math.sin(angle)).toFixed(2),
    (CENTER.y - radius * Math.cos(angle)).toFixed(2),
  ];
}

/** A piece whose two straight edges run parallel to the cut, half a gap beside it. */
function piece(from: number, to: number): string {
  const inset = (radius: number) => Math.asin(GAP / 2 / radius);
  const start = (radius: number) => at(radius, radians(from) + inset(radius)).join();
  const end = (radius: number) => at(radius, radians(to) - inset(radius)).join();
  return [
    `M${start(OUTER)}`,
    `A${OUTER},${OUTER} 0 0 1 ${end(OUTER)}`,
    `L${end(INNER)}`,
    `A${INNER},${INNER} 0 0 0 ${start(INNER)}`,
    "Z",
  ].join(" ");
}

export function Ring() {
  const dots = PIECES.map(({ from, to }) => at(DOT, radians((from + to) / 2)));
  return (
    <svg
      className="pie__svg"
      viewBox="0 0 1000 440"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <g>
        {PIECES.map(({ from, to, color }, index) => (
          <path
            key={color}
            className={`pie__seg pie__seg--${index + 1}`}
            d={piece(from, to)}
            fill={color}
          />
        ))}
      </g>
      <g className="pie__lead" fill="none">
        {PIECES.map(({ color, lead }, index) => (
          <path key={color} d={`M${dots[index]?.join()} ${lead}`} />
        ))}
      </g>
      <g className="pie__dots">
        {PIECES.map(({ color }, index) => (
          <circle key={color} cx={dots[index]?.[0]} cy={dots[index]?.[1]} r="3.4" />
        ))}
      </g>
    </svg>
  );
}
