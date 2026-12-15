import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { BENCH_REALISTIC, displayBenchmarkTime } from "../../../site/app/data/bench";
import scribe from "../../../site/public/storyline/action-2000.jpg";
import crossing from "../../../site/public/storyline/ueberfahrt-2000.jpg";
import { C, FONT } from "../space/brand";
import { useBrandFonts } from "../ui";
import { FRAMEWORKS, GLUE, KEYS } from "./content";
import {
  Code,
  Ground,
  GROUND,
  Inscription,
  Place,
  Plate,
  Sans,
  Sheet,
  useTextures,
} from "./materials";
import { Beam } from "./Thread";
import { tangle } from "./tangle";
import { type Thread, Yarn2D } from "./yarn2d";

/*
 * Direction 2, "chapters": every scene has the full ground of a chapter of the home
 * page (photograph, wax, forest, fired clay, the crossing), and the yarn runs from
 * one into the next.
 */
function Chapter({ children }: { children: ReactNode }) {
  useBrandFonts();
  useTextures();
  return <AbsoluteFill style={{ background: C.stone }}>{children}</AbsoluteFill>;
}

export function ChapterOpening() {
  return (
    <Chapter>
      <Img
        src={scribe}
        style={{ position: "absolute", width: 1990, left: -40, top: -128, maxWidth: "none" }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, rgba(40, 24, 10, 0) 45%, rgba(40, 24, 10, 0.28)), linear-gradient(0deg, rgba(40, 24, 10, 0.35), rgba(40, 24, 10, 0) 40%)",
        }}
      />
      <Yarn2D
        threads={[
          {
            d: "M985 905 C 1040 1010 1180 1010 1290 930 C 1440 820 1560 900 1660 800 C 1720 740 1800 640 1990 660",
            width: 14,
          },
        ]}
      />
      <Place x={1450} y={505} r={-1.4}>
        <Sheet width={800} style={{ padding: "38px 50px 48px" }}>
          <Sans
            size={22}
            weight={500}
            color="#8a3d22"
            style={{ letterSpacing: "0.13em", textTransform: "uppercase", marginBottom: 10 }}
          >
            To your agent
          </Sans>
          <Sans size={58} weight={500} style={{ lineHeight: 1.2, letterSpacing: "-0.01em" }}>
            Translate the booking page into German.
          </Sans>
        </Sheet>
      </Place>
    </Chapter>
  );
}

export function ChapterProblem() {
  const rows = Array.from({ length: 13 }, (_, i) =>
    Array.from({ length: 5 }, (__, j) => `t("${KEYS[(i * 3 + j * 5) % KEYS.length] ?? ""}")`).join(
      "  ",
    ),
  );
  return (
    <Chapter>
      <Ground of="wax" />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 260px rgba(0, 0, 0, 0.75)" }} />
      <Code
        size={40}
        color="rgba(240, 228, 208, 0.2)"
        style={{ position: "absolute", left: -70, top: 8, lineHeight: 2.05 }}
      >
        {rows.join("\n")}
      </Code>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(60% 75% at 27% 52%, rgba(38, 30, 25, 0.96) 30%, rgba(38, 30, 25, 0) 100%)",
        }}
      />
      <div style={{ position: "absolute", left: 150, top: 300 }}>
        <Inscription size={400} color="#f8b995" style={{ letterSpacing: 0, lineHeight: 0.9 }}>
          153
        </Inscription>
        <Sans size={56} color={C.waxInk} style={{ marginTop: 10 }}>
          lines of glue code
        </Sans>
        <Sans size={34} color="#b9a68c" style={{ marginTop: 4 }}>
          8 files changed, for one page
        </Sans>
      </div>
      {GLUE.map((file, i) =>
        i < 2 ? (
          <Place
            key={file.name}
            x={[1260, 1560, 1290, 1590][i] ?? 0}
            y={[250, 420, 660, 850][i] ?? 0}
            r={[-4, 3, 2.4, -3][i]}
          >
            <Sheet
              name={file.name}
              badge={<b style={{ color: C.clay }}>+{file.added}</b>}
              width={590}
            >
              <Code size={21}>{file.code}</Code>
            </Sheet>
          </Place>
        ) : null,
      )}
      <Yarn2D
        threads={[
          {
            d: tangle({
              x: 1390,
              y: 600,
              rx: 440,
              ry: 400,
              turns: 16,
              seed: 29,
              from: [-60, 1200],
              to: [1990, 130],
            }),
            width: 17,
            tone: "light",
          },
        ]}
      />
      {GLUE.map((file, i) =>
        i >= 2 ? (
          <Place
            key={file.name}
            x={[1260, 1560, 1290, 1590][i] ?? 0}
            y={[250, 420, 660, 850][i] ?? 0}
            r={[-4, 3, 2.4, -3][i]}
          >
            <Sheet
              name={file.name}
              badge={<b style={{ color: C.clay }}>+{file.added}</b>}
              width={590}
            >
              <Code size={21}>{file.code}</Code>
            </Sheet>
          </Place>
        ) : null,
      )}
    </Chapter>
  );
}

const BANDS = [520, 640, 760, 880];
const BAND = 66;
const band = {
  position: "absolute",
  height: BAND,
  background: "#5f6d3a",
  boxShadow: "0 12px 16px -10px rgba(8, 14, 4, 0.7), inset 0 1px 0 rgba(255, 255, 220, 0.16)",
} as const;

export function ChapterFrameworks() {
  const left = 190;
  const step = 154;
  const threads: Thread[] = FRAMEWORKS.map((_, i) => {
    const x = left + i * step;
    return {
      d: `M960 -60 C 960 100 ${x} 10 ${x} 220 L ${x} 960 C ${x} 1060 960 1030 960 1150`,
      width: 12,
      tone: "light",
    };
  });
  return (
    <Chapter>
      <Ground of="forest" />
      {BANDS.map((y) => (
        <div key={y} style={{ ...band, left: 90, right: 90, top: y }} />
      ))}
      <Yarn2D threads={threads} />
      {/* A plain weave: the cloth passes over every other thread. */}
      {BANDS.flatMap((y, row) =>
        FRAMEWORKS.map((mark, i) =>
          (i + row) % 2 ? (
            <div
              key={`${mark.name}-${y}`}
              style={{
                ...band,
                left: left + i * step - 30,
                width: 60,
                top: y,
                background:
                  "linear-gradient(90deg, #5f6d3a00, #64733e 25%, #6a7942 50%, #64733e 75%, #5f6d3a00)",
                boxShadow: "none",
              }}
            />
          ) : null,
        ),
      )}
      <Beam y={424} from={80} to={1840} />
      {FRAMEWORKS.map((mark, i) => (
        <Place
          key={mark.name}
          x={left + i * step}
          y={210}
          style={{ transform: "translateX(-50%)" }}
        >
          <Plate {...mark} size={104} color="#f4efe1" label="#303d28" />
        </Place>
      ))}
    </Chapter>
  );
}

const JOB = BENCH_REALISTIC.rows
  .filter((row) => row.accent || row.sameScope)
  .sort((a, b) => a.medianMs - b.medianMs);

export function ChapterSpeed({ elapsed = 5100 }: { elapsed?: number }) {
  const scale = 1000 / 8600;
  return (
    <Chapter>
      <Ground of="clay" />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(40, 12, 4, 0.55)" }} />
      <div style={{ position: "absolute", left: 130, top: 150 }}>
        <Sans
          size={26}
          weight={500}
          color="#fbece0"
          style={{ letterSpacing: "0.13em", textTransform: "uppercase" }}
        >
          1,500 files
        </Sans>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
          <Inscription size={430} color="#f8f2e4" style={{ letterSpacing: 0, lineHeight: 1 }}>
            92
          </Inscription>
          <Sans size={84} color="#f8f2e4">
            ms
          </Sans>
        </div>
        <Sans size={42} color="#f8f2e4" weight={600} style={{ marginTop: 18 }}>
          Four other tools take
          <br />
          4× to 100× as long.
        </Sans>
        <Sans size={24} color="#fbece0" style={{ marginTop: 22, lineHeight: 1.5 }}>
          Cold extract and catalog update, in real time.
          <br />
          Median of 7 runs, GitHub-hosted runner,
          <br />
          December 2026.
        </Sans>
      </div>
      <Yarn2D
        threads={JOB.map((row, i) => ({
          d: `M860 ${250 + i * 148} L ${860 + Math.max(12, Math.min(elapsed, row.medianMs) * scale)} ${250.5 + i * 148}`,
          width: 26,
          tone: "light",
          drawn: row.medianMs > elapsed ? 0.999 : 1,
        }))}
      />
      {JOB.map((row, i) => {
        const end = 860 + Math.min(elapsed, row.medianMs) * scale;
        return (
          <Sans
            key={row.tool}
            size={row.accent ? 46 : 36}
            weight={row.accent ? 600 : 400}
            color="#f8f2e4"
            style={{
              position: "absolute",
              left: end + 34,
              top: 250 + i * 148 - (row.accent ? 33 : 26),
              whiteSpace: "nowrap",
            }}
          >
            {row.accent
              ? "Palamedes"
              : `${displayBenchmarkTime(Math.min(elapsed, row.medianMs))}${row.medianMs > elapsed ? " …" : ""}`}
          </Sans>
        );
      })}
    </Chapter>
  );
}

/** The shoreline between the water and the last chapter, as on the page. */
const SHORE =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1400 379' preserveAspectRatio='none'><path d='M0 379V40c120-16 210 14 340 2S560 8 700 24s230 30 360 12 230-6 340-16v359Z'/></svg>";

export function ChapterEnd() {
  return (
    <Chapter>
      <Img
        src={crossing}
        style={{ position: "absolute", width: 1920, left: 0, top: -120, maxWidth: "none" }}
      />
      <div
        style={{
          position: "absolute",
          inset: "560px 0 0",
          background: GROUND.forest,
          maskImage: `url("data:image/svg+xml,${encodeURIComponent(SHORE)}")`,
          maskSize: "100% 100%",
        }}
      />
      <div style={{ position: "absolute", left: 150, top: 700 }}>
        <Inscription size={104} color="#f4efe1">
          JUST WRITE
          <br />
          <span style={{ color: "#c8d4a2" }}>THE SENTENCE.</span>
        </Inscription>
      </div>
      <Yarn2D
        threads={[
          {
            d: "M-60 600 C 60 640 70 760 84 960 C 92 1010 260 962 620 972 S 1000 968 1180 960",
            width: 14,
            tone: "light",
            drawn: 0.985,
          },
        ]}
      />
      <div
        style={{
          position: "absolute",
          right: 130,
          bottom: 62,
          display: "flex",
          gap: 24,
          alignItems: "center",
        }}
      >
        <Img src={staticFile("palamedes-mark-disc.svg")} style={{ width: 112 }} />
        <div>
          <Inscription size={44} color="#f4efe1" style={{ letterSpacing: "0.16em" }}>
            PALAMEDES
          </Inscription>
          <Sans size={28} color="#c8d4a2" style={{ fontFamily: FONT.mono }}>
            palamedes.dev
          </Sans>
        </div>
      </div>
    </Chapter>
  );
}
