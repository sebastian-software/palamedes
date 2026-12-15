import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { BENCH_REALISTIC } from "../../../site/app/data/bench";
import craneA from "../../../site/public/storyline/crane-1-blue.png";
import craneB from "../../../site/public/storyline/crane-2-blue.png";
import { C, FONT } from "../space/brand";
import { useBrandFonts } from "../ui";
import { FRAMEWORKS, GLUE, LOCALES } from "./content";
import {
  Code,
  Ground,
  Inscription,
  Place,
  Plate,
  Sans,
  Sheet,
  Tablet,
  Tag,
  useTextures,
} from "./materials";
import { tangle } from "./tangle";
import { type Thread, Yarn2D } from "./yarn2d";

/*
 * Direction 1, "one thread": everything lies on one stone table, seen from above,
 * and the yarn itself tells the story. It carries the order, knots in the problem,
 * spreads over the frameworks, runs the race, and underlines the claim.
 */
function Table({ children }: { children: ReactNode }) {
  useBrandFonts();
  useTextures();
  return (
    <AbsoluteFill>
      <Ground of="stone" />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(120% 95% at 34% 22%, rgba(255, 250, 238, 0.5), rgba(255, 250, 238, 0) 46%, rgba(86, 62, 34, 0.2) 100%)",
        }}
      />
      {children}
    </AbsoluteFill>
  );
}

export function ThreadOpening() {
  return (
    <Table>
      <Yarn2D
        threads={[
          {
            d: "M-80 250 C 260 120 420 420 690 470 S 1300 700 1500 560 S 1730 250 2000 330",
            width: 30,
          },
        ]}
      />
      <Place x={905} y={560} r={-2.2}>
        <Tablet padding="78px 96px 92px" frame={30}>
          <Code size={62} style={{ lineHeight: 1.5 }}>
            {"Translate the booking\npage into "}
            <span style={{ color: "#f8b995", borderBottom: "4px solid #cf7049" }}>German</span>.
          </Code>
        </Tablet>
      </Place>
      <Place x={455} y={226} r={-5}>
        <Tag size={34}>to your agent</Tag>
      </Place>
    </Table>
  );
}

const KNOT = tangle({
  x: 985,
  y: 580,
  rx: 330,
  ry: 235,
  turns: 17,
  seed: 11,
  from: [-60, 660],
  to: [1990, 470],
});

export function ThreadProblem() {
  const at = [
    { x: 330, y: 235, r: -5 },
    { x: 1530, y: 830, r: 4 },
    { x: 1600, y: 230, r: -3 },
    { x: 350, y: 880, r: 4 },
  ];
  return (
    <Table>
      {GLUE.map((file, i) => (
        <Place key={file.name} x={at[i]?.x ?? 0} y={at[i]?.y ?? 0} r={at[i]?.r}>
          <Sheet
            name={file.name}
            badge={<b style={{ color: C.clay }}>+{file.added}</b>}
            width={560}
          >
            <Code size={20}>{file.code}</Code>
          </Sheet>
        </Place>
      ))}
      {LOCALES.map((file, i) => (
        <Place key={file.name} x={800 + i * 170} y={170 + i * 28} r={[-7, 2, 8][i]}>
          <Sheet note name={file.name} width={400}>
            <Code size={18}>{file.code}</Code>
          </Sheet>
        </Place>
      ))}
      <Yarn2D threads={[{ d: KNOT, width: 20 }]} />
      <Place x={705} y={742} r={9}>
        <Tag size={30}>cta.book</Tag>
      </Place>
      <Place x={1290} y={600} r={-8}>
        <Tag size={30}>booking.checkin_lbl</Tag>
      </Place>
      <Place x={800} y={455} r={-13}>
        <Tag size={30}>total_v2</Tag>
      </Place>
      <Place x={960} y={985}>
        <Sans size={44} weight={600}>
          8 files changed for one page
        </Sans>
      </Place>
    </Table>
  );
}

export function ThreadFrameworks() {
  const left = 270;
  const step = 138;
  const threads: Thread[] = FRAMEWORKS.map((_, i) => {
    const x = left + i * step;
    // One shared run before and after, so eleven threads read as a single one.
    return {
      d: `M-60 150 C 0 150 40 150 90 150 C ${90 + (x - 90) * 0.75} 150 ${x} 190 ${x} 370 L ${x} 760 C ${x} 910 ${1830 - (1830 - x) * 0.75} 950 1830 950 C 1880 950 1920 950 1990 950`,
      width: 13,
    };
  });
  return (
    <Table>
      <Yarn2D threads={threads} />
      <Beam y={372} from={170} to={1750} />
      {FRAMEWORKS.map((mark, i) => (
        <Place key={mark.name} x={left + i * step} y={i % 2 ? 715 : 540}>
          <Plate {...mark} size={112} color={C.ink} label="#f2ece0" />
        </Place>
      ))}
    </Table>
  );
}

/** The loom's beam: the wooden bar the warp hangs from. */
export function Beam({ y, from = 150, to = 1770 }: { y: number; from?: number; to?: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: from,
        width: to - from,
        top: y,
        height: 26,
        borderRadius: 13,
        background: "linear-gradient(#b48d60, #8a6a47 45%, #5d432b)",
        boxShadow: "0 18px 18px -8px rgba(40, 24, 8, 0.5)",
      }}
    />
  );
}

const JOB = BENCH_REALISTIC.rows
  .filter((row) => row.accent || row.sameScope)
  .sort((a, b) => a.medianMs - b.medianMs);

export function ThreadSpeed({ elapsed = 5100 }: { elapsed?: number }) {
  const top = 300;
  const gap = 132;
  return (
    <Table>
      <Place x={960} y={130}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
          <Inscription size={120} style={{ letterSpacing: "0.01em" }}>
            {(elapsed / 1000).toFixed(1)}
          </Inscription>
          <Sans size={44}>seconds, in real time</Sans>
        </div>
      </Place>
      <Yarn2D
        threads={JOB.map((row, i) => {
          const y = top + i * gap;
          return {
            d: `M150 ${y} C 500 ${y - 7} 1000 ${y + 9} 1640 ${y}`,
            width: row.accent ? 30 : 15,
            tone: row.accent ? "clay" : "dim",
            drawn: Math.min(1, elapsed / row.medianMs),
          };
        })}
      />
      <Peg x={150} top={top - 60} height={gap * 4 + 120} />
      <Peg x={1640} top={top - 60} height={gap * 4 + 120} />
      {JOB.filter((row) => row.medianMs <= elapsed).map((row) => (
        <Place
          key={row.tool}
          x={row.accent ? 1620 : 1655}
          y={top + JOB.indexOf(row) * gap}
          r={row.accent ? -3 : 2}
        >
          <Tag size={row.accent ? 54 : 28} label={row.accent ? "Palamedes" : undefined}>
            {row.accent ? "92 ms" : "0.3 s"}
          </Tag>
        </Place>
      ))}
      <Place x={960} y={978}>
        <Sans size={40} weight={600} style={{ textAlign: "center" }}>
          The other four take 4× to 100× as long.
          <div style={{ fontSize: 24, fontWeight: 400, color: C.inkSoft, marginTop: 6 }}>
            1,500 files, cold extract and catalog update. Median of 7 runs, GitHub-hosted runner,
            December 2026.
          </div>
        </Sans>
      </Place>
    </Table>
  );
}

const Peg = ({ x, top, height }: { x: number; top: number; height: number }) => (
  <div
    style={{
      position: "absolute",
      left: x - 14,
      top,
      width: 28,
      height,
      borderRadius: 14,
      background: "linear-gradient(90deg, #b48d60, #8a6a47 45%, #5d432b)",
      boxShadow: "14px 16px 18px -8px rgba(40, 24, 8, 0.5)",
    }}
  />
);

export function ThreadEnd() {
  return (
    <Table>
      <Img src={craneA} style={{ position: "absolute", left: 1490, top: 120, width: 210 }} />
      <Img src={craneB} style={{ position: "absolute", left: 1300, top: 250, width: 150 }} />
      <Img src={craneB} style={{ position: "absolute", left: 1690, top: 310, width: 120 }} />
      <Place x={960} y={510}>
        <Inscription size={112}>
          JUST WRITE <span style={{ color: C.clay }}>THE SENTENCE.</span>
        </Inscription>
      </Place>
      <Yarn2D
        threads={[
          {
            d: "M-80 900 C 60 760 120 640 300 618 C 620 586 1100 628 1800 602",
            width: 24,
            drawn: 0.985,
          },
        ]}
      />
      <div
        style={{
          position: "absolute",
          left: 240,
          top: 770,
          display: "flex",
          gap: 30,
          alignItems: "center",
        }}
      >
        <Img src={staticFile("palamedes-mark.svg")} style={{ width: 150 }} />
        <div>
          <Inscription size={58} style={{ letterSpacing: "0.16em" }}>
            PALAMEDES
          </Inscription>
          <Sans size={32} style={{ fontFamily: FONT.mono, marginTop: 6 }}>
            palamedes.dev
          </Sans>
        </div>
      </div>
    </Table>
  );
}
