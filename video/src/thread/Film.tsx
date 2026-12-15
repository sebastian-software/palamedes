import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

import cueSheet from "../../audio/cues/space.json";
import {
  BENCH_META,
  BENCH_REALISTIC,
  CATALOG_UPDATE_KEYS,
  displayBenchmarkTime,
  displayFactorRange,
} from "../../../site/app/data/bench";
import craneA from "../../../site/public/storyline/crane-1-light.png";
import craneB from "../../../site/public/storyline/crane-2-light.png";
import forest from "../../../site/public/storyline/gruen.jpg";
import stone from "../../../site/public/storyline/kalkstein.jpg";
import { pop, scramble } from "../flight/motion";
import { snap, typedAt } from "../launch/parts";
import { ROWS } from "../scenes/Wiring";
import { C, CAPS, FONT } from "../space/brand";
import { DrawnLogo } from "../space/DrawnLogo";
import { at, SCENES, SPACE_DURATION, WORDS } from "../space/timeline";
import { GLUE, LOCALES } from "../style/content";
import {
  Code,
  GROUND,
  Inscription,
  Place,
  Plate,
  Sans,
  Sheet,
  Tablet,
  Tag,
  useTextures,
} from "../style/materials";
import { RELEASE, useBrandFonts } from "../ui";
import { type Key, viewAt } from "./camera";
import { type Knot, type Pt, type Strand, Yarn } from "./yarn";

/*
 * The launch film on one long stone table, in the home page's materials. One spun
 * thread runs through it from the first prompt to the last line: it carries the
 * agent's task to the page, is dragged through every file a key-based setup
 * writes, is pulled straight when Palamedes takes over, hangs the frameworks it is
 * wired into, runs the race at real speed, and underlines the claim. Story, voice
 * cues and bars are those of the space film (src/space/timeline.ts).
 */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---- cues, in film frames ---------------------------------------------------- */
const SEND = 84;
const KEY = at(WORDS.key);
const COPIES = at(WORDS.copies);
const LOADERS = at(WORDS.loaders);
const LOT = at(WORDS.lot);
const SHOULDERS = at(WORDS.shoulders);
const PALAMEDES = at(WORDS.palamedes);
const ERASE = at(WORDS.keys);
const WRITE = at(WORDS.writesSentence) - 6;
const SETTLE = at(WORDS.sentence) + 6;
const LIB = {
  react: at(WORDS.react),
  vue: at(WORDS.vue),
  svelte: at(WORDS.svelte),
  solid: at(WORDS.solid),
} as Record<string, number>;
const HOSTS = at(WORDS.frameworks);
const WRONG_AT = SCENES.check.from + 12;
const SCAN = at(WORDS.wrong) - 6;
const FLAG = at(WORDS.hears);
const FIX = at(WORDS.notUsers) - 6;
const CLEAN = at(WORDS.notUsers) + 16;
const RACE = at(WORDS.files) + 6;
const CLAIM = at(WORDS.seconds) + 8;
const COMMAND = at(WORDS.skill) - 18;
const ASK = at(WORDS.ask) - 4;
const ASK_SEND = at(WORDS.ask) + 46;
const END = SCENES.end.from;
const MAKERS = SCENES.makers.from;

/* ---- the table ----------------------------------------------------------------- */
const HOOK: Pt = [0, 0];
const PAGE: Pt = [2600, 0];
const TABLET: Pt = [5700, 400];
const LINE_Y = -120;
const CHECK: Pt = [11_800, 330];
const CLAY = { from: 13_100, to: 16_900 };
const LANES = { from: 13_650, to: 15_950, top: -330, gap: 165 };
const SKILL: Pt = [18_300, 0];
const GREEN = 19_750;
const CLAIM_AT: Pt = [21_300, 20];
const MAKERS_AT: Pt = [21_300, 1350];

/** Thread colors follow the ground, as on the page: light on clay and on the forest. */
const light = (x: number) => (x > CLAY.from && x < CLAY.to) || x > GREEN + 40;

/* The detour a key-based setup takes, from the page out to every file and back. */
const DETOUR_FROM: Pt = [3150, -180];
const DETOUR_TO: Pt = [4700, 600];
const DETOUR: readonly Knot[] = [
  { p: [3700, -470], f: COPIES + 2 },
  { p: [3880, -120], f: COPIES + 10 },
  { p: [3760, 250], f: COPIES + 18, until: LOADERS - 4 },
  { p: [3450, 860], f: LOADERS + 2 },
  { p: [2650, 980], f: LOADERS + 11 },
  { p: [1900, 860], f: LOADERS + 20 },
  { p: [1200, 560], f: LOADERS + 29 },
  { p: [1300, 1100], f: LOADERS + 43 },
  { p: [2650, 1250], f: LOADERS + 61 },
  { p: [3600, 1180], f: LOADERS + 76 },
  { p: [4300, 1000], f: LOADERS + 88 },
];

/** The main thread at a frame: the detour is pulled taut once Palamedes takes over. */
function mainThread(frame: number): Knot[] {
  const taut = interpolate(frame, [SHOULDERS + 4, SHOULDERS + 40], [0, 1], {
    ...clamp,
    easing: (t) => 1 - (1 - t) ** 3,
  });
  const detour = DETOUR.map((knot, i) => {
    const u = (i + 1) / (DETOUR.length + 1);
    const line: Pt = [lerp(DETOUR_FROM[0], DETOUR_TO[0], u), lerp(DETOUR_FROM[1], DETOUR_TO[1], u)];
    return { ...knot, p: [lerp(knot.p[0], line[0], taut), lerp(knot.p[1], line[1], taut)] as Pt };
  });
  return [
    { p: [-1600, 520], f: -40 },
    { p: [-760, 300], f: 0 },
    { p: [0, 80], f: 32 },
    { p: [720, -80], f: 70, until: SEND + 6 },
    { p: [1550, -330], f: 104 },
    { p: [2050, -60], f: 112 },
    { p: PAGE, f: 120 },
    { p: DETOUR_FROM, f: 128, until: COPIES - 6 },
    ...detour,
    { p: DETOUR_TO, f: LOADERS + 97, until: SHOULDERS + 12 },
    { p: [5200, 480], f: SHOULDERS + 24 },
    { p: [TABLET[0], TABLET[1]], f: SHOULDERS + 32 },
    { p: [6350, 300], f: SHOULDERS + 40, until: (LIB.react ?? 0) - 46 },
    { p: [6900, -40], f: (LIB.react ?? 0) - 32 },
    { p: [7300, LINE_Y], f: (LIB.react ?? 0) - 24 },
    { p: [10_700, LINE_Y], f: (LIB.react ?? 0) + 8 },
    { p: [11_000, 0], f: SCENES.ring.from + 78, until: SCENES.check.from + 6 },
    { p: [11_300, 300], f: SCENES.check.from + 16 },
    { p: CHECK, f: SCENES.check.from + 24 },
    { p: [12_500, 220], f: SCENES.check.from + 32, until: SCENES.check.to - 20 },
    { p: [13_200, -220], f: RACE - 20 },
    { p: [LANES.from, LANES.top], f: RACE },
    { p: [LANES.to, LANES.top], f: RACE + 3, until: SCENES.skill.from - 20 },
    { p: [16_900, -100], f: SCENES.skill.from },
    { p: [17_600, 300], f: SCENES.skill.from + 15 },
    { p: [SKILL[0], 240], f: ASK, until: ASK_SEND + 2 },
    { p: [19_200, 80], f: ASK_SEND + 40 },
    { p: [19_900, 90], f: END - 15 },
    { p: [20_300, 112], f: END + 8 },
    { p: [21_300, 110], f: END + 26 },
    { p: [22_320, 112], f: END + 42 },
  ];
}

/* Same job, other tools, in the order they finish. */
const JOB = BENCH_REALISTIC.rows
  .filter((row) => row.accent || row.sameScope)
  .sort((a, b) => a.medianMs - b.medianMs);
const laneY = (i: number) => LANES.top + i * LANES.gap;
const otherLanes: Strand[] = JOB.slice(1).map((row, i) => ({
  width: 12,
  knots: [
    { p: [LANES.from, laneY(i + 1)], f: RACE },
    { p: [LANES.to, laneY(i + 1)], f: RACE + (row.medianMs / 1000) * 30 },
  ],
}));

/* ---- the camera ---------------------------------------------------------------- */
const CAMERA: readonly Key[] = [
  { f: 0, x: 0, y: 40, z: 1.22 },
  { f: SEND + 4, x: 0, y: 40, z: 1.16 },
  { f: 104, x: 1300, y: 60, z: 0.82 },
  { f: 124, x: PAGE[0], y: 40, z: 1 },
  { f: KEY - 8, x: PAGE[0], y: 20, z: 1 },
  { f: KEY + 30, x: 2700, y: 0, z: 0.86 },
  { f: COPIES + 24, x: 3000, y: 40, z: 0.66 },
  { f: LOADERS - 4, x: 2850, y: 280, z: 0.56 },
  { f: LOADERS + 56, x: 2700, y: 400, z: 0.49 },
  { f: SHOULDERS, x: 2860, y: 440, z: 0.53 },
  { f: SHOULDERS + 22, x: 4300, y: 420, z: 0.55 },
  { f: SHOULDERS + 44, x: TABLET[0], y: 380, z: 0.88 },
  { f: (LIB.react ?? 0) - 40, x: 5780, y: 380, z: 0.93 },
  { f: (LIB.react ?? 0) - 20, x: 7300, y: 250, z: 0.62 },
  { f: (LIB.react ?? 0) + 2, x: 8800, y: 110, z: 0.82 },
  { f: HOSTS - 12, x: 8800, y: 140, z: 0.85 },
  { f: HOSTS + 28, x: 8800, y: 300, z: 0.58 },
  { f: SCENES.check.from - 2, x: 8800, y: 300, z: 0.57 },
  { f: SCENES.check.from + 16, x: 10_300, y: 260, z: 0.66 },
  { f: SCENES.check.from + 36, x: CHECK[0], y: 260, z: 0.98 },
  { f: SCENES.check.to - 20, x: CHECK[0], y: 260, z: 1.02 },
  { f: SCENES.check.to + 6, x: 13_400, y: 180, z: 0.62 },
  { f: RACE - 6, x: 14_900, y: 170, z: 0.62 },
  { f: SCENES.fast.to - 12, x: 14_900, y: 180, z: 0.6 },
  { f: SCENES.skill.from + 8, x: 16_700, y: 140, z: 0.7 },
  { f: SCENES.skill.from + 28, x: SKILL[0], y: 80, z: 0.95 },
  { f: SCENES.skill.to - 20, x: SKILL[0], y: 80, z: 0.98 },
  { f: END + 2, x: 19_900, y: 40, z: 0.72 },
  { f: END + 22, x: CLAIM_AT[0], y: 20, z: 0.95 },
  { f: MAKERS - 6, x: CLAIM_AT[0], y: 20, z: 0.99 },
  { f: MAKERS + 34, x: MAKERS_AT[0], y: MAKERS_AT[1], z: 1 },
  { f: SPACE_DURATION, x: MAKERS_AT[0], y: MAKERS_AT[1], z: 1.03 },
];

export function PalamedesThread({ script = false }: { script?: boolean }) {
  useBrandFonts();
  useTextures();
  const frame = useCurrentFrame();
  const view = viewAt(CAMERA, frame);
  const out = interpolate(frame, [SPACE_DURATION - 18, SPACE_DURATION], [0, 1], clamp);
  const ground = (tile: string, size: number, veil: string, base: string) =>
    `linear-gradient(${veil}, ${veil}), url(${tile}) ${(-view.x * view.z + 960).toFixed(1)}px ${(-view.y * view.z + 540).toFixed(1)}px / ${size * view.z}px, ${base}`;
  return (
    <AbsoluteFill style={{ background: C.stone }}>
      <AbsoluteFill
        style={{ background: ground(stone, 1920, "rgba(250, 246, 238, 0.42)", C.stone) }}
      />
      <World view={view}>
        <ClayBand />
        <Forest />
      </World>
      <Yarn
        view={view}
        frame={frame}
        strands={[{ width: 13, knots: mainThread(frame) }, ...otherLanes]}
        light={light}
      />
      <World view={view}>
        <Hook frame={frame} />
        <Pains frame={frame} />
        <Reveal frame={frame} />
        <Wiring frame={frame} />
        <Check frame={frame} />
        <Race frame={frame} />
        <Skill frame={frame} />
        <Claim frame={frame} />
        <Makers frame={frame} />
      </World>
      {script ? <Script frame={frame} /> : null}
      <AbsoluteFill
        style={{
          opacity: out,
          background: ground(forest, 520, "rgba(44, 58, 37, 0.74)", C.greenDeep),
        }}
      />
    </AbsoluteFill>
  );
}

function World({
  view,
  children,
}: {
  view: { x: number; y: number; z: number };
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transformOrigin: "0 0",
        transform: `translate(960px, 540px) scale(${view.z}) translate(${-view.x}px, ${-view.y}px)`,
      }}
    >
      {children}
    </div>
  );
}

/** Arrive: a short rise and fade, eased. */
const arrive = (frame: number, from: number, rise = 26): CSSProperties => {
  const t = interpolate(frame, [from, from + 12], [0, 1], {
    ...clamp,
    easing: (x) => 1 - (1 - x) ** 3,
  });
  return { opacity: t, translate: `0 ${(1 - t) * rise}px` };
};

const Label = ({
  children,
  color = C.clay,
  size = 22,
}: {
  children: ReactNode;
  color?: string;
  size?: number;
}) => (
  <Sans
    size={size}
    weight={500}
    color={color}
    style={{ letterSpacing: "0.13em", textTransform: "uppercase", marginBottom: 12 }}
  >
    {children}
  </Sans>
);

/** A clay tag that hangs from a point on the thread by a short string. */
function HangTag({
  from,
  hole,
  size = 26,
  r = 0,
  label,
  style,
  children,
}: {
  from: Pt;
  hole: Pt;
  size?: number;
  r?: number;
  label?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const dx = hole[0] - from[0];
  const dy = hole[1] - from[1];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, ...style }}>
      <div
        style={{
          position: "absolute",
          left: from[0],
          top: from[1] - 1.5,
          width: Math.hypot(dx, dy),
          height: 3,
          background: "#6c5035",
          transformOrigin: "0 50%",
          rotate: `${Math.atan2(dy, dx)}rad`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: hole[0],
          top: hole[1],
          width: "max-content",
          transformOrigin: "0 0",
          transform: `rotate(${r}deg) translate(${-1.16 * size}px, -50%)`,
        }}
      >
        <Tag size={size} label={label}>
          {children}
        </Tag>
      </div>
    </div>
  );
}

/* ---- hook: the task ------------------------------------------------------------ */
function Prompt({
  frame,
  text,
  from,
  frames,
  send,
  size,
  width,
}: {
  frame: number;
  text: string;
  from: number;
  frames: number;
  send: number;
  size: number;
  width: number;
}) {
  const typed = typedAt(text, frame, from, frames);
  const pulse = snap(frame, send - 4, 8);
  return (
    <Sheet width={width} style={{ padding: "30px 40px 36px" }}>
      <Label>To your agent</Label>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 28 }}>
        <Sans
          size={size}
          weight={500}
          style={{ flex: 1, lineHeight: 1.22, minHeight: size * 2.44 }}
        >
          {typed}
          {frame < send && frame >= from ? (
            <span
              style={{
                display: "inline-block",
                width: 3,
                height: size,
                marginLeft: 4,
                verticalAlign: "-0.12em",
                background: C.clay,
                opacity: Math.floor(frame / 8) % 2 ? 0.25 : 1,
              }}
            />
          ) : null}
        </Sans>
        <span
          style={{
            flex: "none",
            width: size * 1.25,
            height: size * 1.25,
            borderRadius: 999,
            display: "grid",
            placeItems: "center",
            background: GROUND.clay,
            color: "#fff8ef",
            fontFamily: FONT.sans,
            fontSize: size * 0.7,
            transform: `scale(${1 + 0.18 * Math.sin(Math.PI * pulse)})`,
            boxShadow: "0 8px 12px -8px rgba(40, 22, 10, 0.7)",
          }}
        >
          ↑
        </span>
      </div>
    </Sheet>
  );
}

function Hook({ frame }: { frame: number }) {
  if (frame > 220) return null;
  return (
    <Place x={HOOK[0]} y={HOOK[1]} r={-1.3} style={arrive(frame, 2)}>
      <Prompt
        frame={frame}
        text="Translate the booking page into German."
        from={10}
        frames={58}
        send={SEND}
        size={54}
        width={900}
      />
    </Place>
  );
}

/* ---- pains: what a key-based setup has the agent write ------------------------- */
const STRINGS = [
  { key: "booking.title", en: "Your trip" },
  { key: "booking.checkin_lbl", en: "Check-in" },
  { key: "total_v2", en: "Total" },
  { key: "cta.book", en: "Book" },
] as const;

/** Clutter leaves when Palamedes takes over: each piece slides away from the page. */
function away(frame: number, p: Pt, i: number): CSSProperties {
  const t = interpolate(frame, [SHOULDERS + i * 2, SHOULDERS + 22 + i * 2], [0, 1], {
    ...clamp,
    easing: (x) => x * x,
  });
  const dx = p[0] - 2700;
  const dy = p[1] - 450;
  const k = 700 / Math.max(1, Math.hypot(dx, dy));
  return { translate: `${dx * k * t}px ${dy * k * t}px`, opacity: 1 - t };
}

function BookingPage({ frame }: { frame: number }) {
  const row = (i: number, node: ReactNode) => {
    const pin = snap(frame, KEY + i * 6, 8);
    const gone = interpolate(frame, [SHOULDERS, SHOULDERS + 14], [0, 1], clamp);
    return (
      <div style={{ position: "relative", display: "flex", alignItems: "center", minHeight: 52 }}>
        {node}
        <div
          style={{
            position: "absolute",
            left: "calc(100% + 40px)",
            top: "50%",
            width: 70 * pin,
            height: 2.5,
            background: "#6c5035",
            opacity: 1 - gone,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "calc(100% + 96px)",
            top: "50%",
            transform: `translateY(-50%) translateY(${gone * 60}px) rotate(${(i % 2 ? 3 : -2) + gone * 30}deg)`,
            opacity: pin * (1 - gone),
          }}
        >
          <Tag size={20}>{STRINGS[i]?.key}</Tag>
        </div>
      </div>
    );
  };
  const label = { color: C.inkSoft } as const;
  return (
    <div
      style={{
        width: 640,
        background: "#fdfbf5",
        borderRadius: 16,
        boxShadow:
          "0 1px 0 rgba(60, 40, 20, 0.2), 0 3px 8px rgba(40, 26, 12, 0.12), 0 40px 60px -34px rgba(40, 26, 12, 0.6)",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 9,
          padding: "16px 20px",
          borderBottom: `2px solid ${C.hair}`,
        }}
      >
        {[0, 1, 2].map((dot) => (
          <span key={dot} style={{ width: 12, height: 12, borderRadius: 99, background: C.hair }} />
        ))}
      </div>
      <div style={{ display: "grid", gap: 10, padding: "26px 40px 34px", fontFamily: FONT.sans }}>
        {row(0, <span style={{ fontSize: 44, fontWeight: 600, color: C.ink }}>Your trip</span>)}
        {row(
          1,
          <span style={{ fontSize: 28, display: "flex", gap: 16 }}>
            <span style={label}>Check-in</span>
            <b style={{ fontWeight: 600 }}>Mar 12</b>
          </span>,
        )}
        {row(
          2,
          <span style={{ fontSize: 28, display: "flex", gap: 16 }}>
            <span style={label}>Total</span>
            <b style={{ fontWeight: 600 }}>€480</b>
          </span>,
        )}
        {row(
          3,
          <span
            style={{
              marginTop: 8,
              padding: "14px 46px",
              borderRadius: 999,
              background: GROUND.forest,
              color: "#f4efe1",
              fontSize: 30,
              fontWeight: 600,
            }}
          >
            Book
          </span>,
        )}
      </div>
    </div>
  );
}

const SOURCE: Pt = [1550, -330];
const LOCALE_AT: Pt[] = [
  [3700, -470],
  [3880, -110],
  [3760, 260],
];
const GLUE_AT: Pt[] = [
  [3450, 860],
  [2650, 980],
  [1900, 860],
  [1200, 560],
];

function Pains({ frame }: { frame: number }) {
  if (frame < 90 || frame > SCENES.ring.from + 20) return null;
  const pieces: { p: Pt; from: number; r: number; node: ReactNode }[] = [
    {
      p: SOURCE,
      from: KEY,
      r: -3,
      node: (
        <Sheet name="BookingPage.tsx" badge={<b style={{ color: C.clay }}>+4 −4</b>} width={520}>
          <Code size={21}>
            {STRINGS.map((s) => (
              <span key={s.key} style={{ display: "block" }}>
                t("<span style={{ color: C.clay }}>{s.key}</span>")
              </span>
            ))}
          </Code>
        </Sheet>
      ),
    },
    ...LOCALES.map((file, i) => ({
      p: LOCALE_AT[i] as Pt,
      from: COPIES + i * 8,
      r: [3, -2, 2.5][i] ?? 0,
      node: (
        <Sheet note name={file.name} badge={<b style={{ color: C.clay }}>+4</b>} width={500}>
          <Code size={19}>{file.code}</Code>
        </Sheet>
      ),
    })),
    ...GLUE.map((file, i) => ({
      p: GLUE_AT[i] as Pt,
      from: LOADERS + i * 9,
      r: [-2, 2, -3, 2.5][i] ?? 0,
      node: (
        <Sheet name={file.name} badge={<b style={{ color: C.clay }}>+{file.added}</b>} width={560}>
          <Code size={20}>{file.code}</Code>
        </Sheet>
      ),
    })),
  ];
  const tag = snap(frame, LOT, 8);
  return (
    <>
      {pieces.map((piece, i) =>
        frame >= piece.from ? (
          <Place key={`${piece.p[0]}-${piece.p[1]}`} x={piece.p[0]} y={piece.p[1]} r={piece.r}>
            <div style={{ ...arrive(frame, piece.from, 40), ...away(frame, piece.p, i) }}>
              {piece.node}
            </div>
          </Place>
        ) : null,
      )}
      <Place x={PAGE[0]} y={PAGE[1]} style={arrive(frame, 112, 40)}>
        <BookingPage frame={frame} />
      </Place>
      {frame >= LOT ? (
        <HangTag
          from={[2650, 1250]}
          hole={[2740, 1345]}
          r={3}
          size={50}
          label="For one page"
          style={{
            opacity: tag * (1 - snap(frame, SHOULDERS, 10)),
            scale: `${1.06 - 0.06 * tag}`,
          }}
        >
          8 files changed · +169 −4
        </HangTag>
      ) : null}
    </>
  );
}

/* ---- reveal: no keys, the sentence --------------------------------------------- */
const OLD_LINES = [
  '<h1>{t("booking.title")}</h1>',
  '<dt>{t("booking.checkin_lbl")}</dt>',
  '<dt>{t("total_v2")}</dt>',
  '<button>{t("cta.book")}</button>',
];
const NEW_LINES = [
  "<h1><Trans>Your trip</Trans></h1>",
  "<dt><Trans>Check-in</Trans></dt>",
  "<dt><Trans>Total</Trans></dt>",
  "<button><Trans>Book</Trans></button>",
];

function marked(text: string): ReactNode {
  return text.split(/(<\/?Trans>?)/u).map((part, index) =>
    part.startsWith("<Trans") || part.startsWith("</Trans") ? (
      <span key={`${part}-${index.toString()}`} style={{ color: "#f8b995" }}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function Reveal({ frame }: { frame: number }) {
  if (frame < SHOULDERS || frame > SCENES.check.from) return null;
  const lines = OLD_LINES.map((old, i) => {
    const kept = old.indexOf("{");
    const erased = interpolate(
      frame,
      [ERASE + i * 3, ERASE + 26 + i * 3],
      [old.length, kept],
      clamp,
    );
    const from = WRITE + i * 5;
    return frame < from
      ? old.slice(0, Math.round(erased))
      : typedAt(NEW_LINES[i] ?? "", frame, from, 20);
  });
  const settled = snap(frame, SETTLE, 8);
  const seal = interpolate(frame, [PALAMEDES - 4, PALAMEDES + 6], [0, 1], {
    ...clamp,
    easing: (x) => 1 - (1 - x) ** 3,
  });
  return (
    <>
      <Place x={TABLET[0]} y={TABLET[1]} r={-0.8} style={arrive(frame, SHOULDERS + 16, 40)}>
        <Sans size={24} color={C.inkSoft} style={{ marginBottom: 14, textAlign: "right" }}>
          BookingPage.tsx
        </Sans>
        <Tablet padding="40px 52px 44px" frame={24} style={{ width: 1040 }}>
          <Code size={40} style={{ lineHeight: 1.55 }}>
            {lines.map((line, i) => (
              <span key={OLD_LINES[i]} style={{ display: "block", minHeight: "1.55em" }}>
                {marked(line)}
              </span>
            ))}
          </Code>
        </Tablet>
      </Place>
      {/* The emblem is pressed onto the tablet when the voice names Palamedes. */}
      {frame >= PALAMEDES - 4 ? (
        <Place
          x={TABLET[0] - 520}
          y={TABLET[1] - 190}
          style={{
            opacity: seal,
            scale: `${1.25 - 0.25 * seal}`,
            filter: "drop-shadow(0 16px 14px rgba(40, 22, 10, 0.45))",
          }}
        >
          <DrawnLogo
            t={interpolate(frame, [PALAMEDES - 4, PALAMEDES + 34], [0, 1], clamp)}
            size={170}
          />
        </Place>
      ) : null}
      {frame >= PALAMEDES ? (
        <Place x={TABLET[0] - 200} y={TABLET[1] - 236} style={arrive(frame, PALAMEDES + 4, 14)}>
          <Inscription size={46} style={{ letterSpacing: CAPS.wordmark }}>
            PALAMEDES
          </Inscription>
        </Place>
      ) : null}
      <HangTag
        from={[5200, 480]}
        hole={[5300, 720]}
        r={2}
        size={36}
        style={arrive(frame, SHOULDERS + 40, 0)}
      >
        <span style={{ display: "grid" }}>
          <span style={{ gridArea: "1 / 1", opacity: 1 - settled }}>8 files changed · +169 −4</span>
          <span style={{ gridArea: "1 / 1", opacity: settled }}>1 source file changed · +4 −4</span>
        </span>
      </HangTag>
    </>
  );
}

/* ---- wiring: the frameworks hang on the thread ---------------------------------- */
const LIBRARIES = ROWS[0]?.flatMap((group) => group.marks) ?? [];
const HOSTED = ROWS[1]?.flatMap((group) => group.marks) ?? [];
const HOST_X = [7600, 8200, 8800, 9400, 10_000, 7000, 10_600];

function Hanging({
  frame,
  x,
  from,
  length,
  children,
}: {
  frame: number;
  x: number;
  from: number;
  length: number;
  children: ReactNode;
}) {
  if (frame < from) return null;
  const t = frame - from;
  const swing = 9 * Math.exp(-t / 16) * Math.cos(t / 3.4);
  const drop = pop(frame, from, { damping: 12 });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: LINE_Y,
        transformOrigin: "0 0",
        rotate: `${swing}deg`,
        opacity: Math.min(1, drop * 2),
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -1.5,
          top: 0,
          width: 3,
          height: length * drop,
          background: "#6c5035",
        }}
      />
      <div style={{ position: "absolute", left: 0, top: length * drop, translate: "-50% 0" }}>
        {children}
      </div>
    </div>
  );
}

function Wiring({ frame }: { frame: number }) {
  if (frame < SCENES.ring.from - 20 || frame > SCENES.fast.from) return null;
  const order = ["react", "vue", "svelte", "solid"];
  return (
    <>
      {LIBRARIES.map((mark) => (
        <Hanging
          key={mark.id}
          frame={frame}
          x={7900 + order.indexOf(mark.id) * 600}
          from={(LIB[mark.id] ?? HOSTS) - 2}
          length={80}
        >
          <Plate {...mark} size={176} color={C.ink} label="transparent" />
        </Hanging>
      ))}
      {HOSTED.map((mark, i) => (
        <Hanging key={mark.id} frame={frame} x={HOST_X[i] ?? 0} from={HOSTS + i * 4} length={360}>
          <Plate {...mark} size={136} color={C.ink} label="transparent" />
        </Hanging>
      ))}
    </>
  );
}

/* ---- check: the agent hears about it right away --------------------------------- */
const WRONG = "<p><Trans>{total}</Trans></p>";
const RIGHT = "<p><Trans>Total: {total}</Trans></p>";

function Check({ frame }: { frame: number }) {
  if (frame < SCENES.ring.to - 30 || frame > SCENES.fast.from + 40) return null;
  const fixed = snap(frame, FIX, 12);
  const flag = snap(frame, FLAG, 6) * (1 - snap(frame, FIX, 6));
  const clean = snap(frame, CLEAN, 8);
  const scan = interpolate(frame, [SCAN, SCAN + 18], [0, 1], clamp);
  const typed =
    fixed > 0 ? scramble(WRONG, RIGHT, fixed, frame, 3) : typedAt(WRONG, frame, WRONG_AT, 18);
  const char = 46 * 0.602;
  return (
    <>
      <Place x={CHECK[0]} y={CHECK[1]} r={0.6} style={arrive(frame, SCENES.check.from + 4, 30)}>
        <Tablet padding="54px 60px" frame={24} style={{ width: 1280, position: "relative" }}>
          <Code size={46}>{typed || " "}</Code>
          {scan > 0 && scan < 1 ? (
            <div
              style={{
                position: "absolute",
                top: 18,
                bottom: 18,
                left: `${4 + scan * 92}%`,
                width: 6,
                background: C.clayLight,
                opacity: 0.7,
                boxShadow: "0 0 30px 8px rgba(243, 183, 147, 0.35)",
              }}
            />
          ) : null}
          {/* A wavy clay underline under the placeholder-only message. */}
          <svg
            width={7 * char}
            height={22}
            viewBox={`0 0 ${7 * char} 22`}
            style={{ position: "absolute", left: 60 + 10 * char, top: 54 + 66, opacity: flag }}
          >
            <path
              d={`M0 11 ${Array.from({ length: 14 }, (_, i) => `Q ${(i + 0.5) * (char / 2)} ${i % 2 ? 20 : 2} ${(i + 1) * (char / 2)} 11`).join(" ")}`}
              fill="none"
              stroke={C.clayLight}
              strokeWidth={4}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - flag}
            />
          </svg>
        </Tablet>
      </Place>
      {frame >= FLAG - 2 ? (
        <Place x={CHECK[0] + 360} y={CHECK[1] - 300} r={2.4} style={arrive(frame, FLAG - 2, 30)}>
          <Sheet note width={560} style={{ padding: "24px 30px 26px" }}>
            <Label>pmds lint</Label>
            <div style={{ display: "grid" }}>
              <Sans size={30} style={{ gridArea: "1 / 1", opacity: 1 - clean, lineHeight: 1.35 }}>
                This message contains placeholders but no translatable text.
              </Sans>
              <Sans
                size={34}
                weight={500}
                color={C.green}
                style={{ gridArea: "1 / 1", opacity: clean, alignSelf: "center" }}
              >
                ✓ No findings.
              </Sans>
            </div>
          </Sheet>
        </Place>
      ) : null}
    </>
  );
}

/* ---- fast: the race, at real speed ---------------------------------------------- */
function ClayBand() {
  return (
    <div
      style={{
        position: "absolute",
        left: CLAY.from,
        top: -2600,
        width: CLAY.to - CLAY.from,
        height: 6400,
        background: GROUND.clay,
        boxShadow:
          "inset 46px 0 50px -36px rgba(40, 12, 4, 0.6), inset -46px 0 50px -36px rgba(40, 12, 4, 0.5)",
      }}
    />
  );
}

const MEASURED = new Date(`${BENCH_META.generated}T00:00:00Z`).toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function Peg({ x }: { x: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: x - 13,
        top: LANES.top - 90,
        width: 26,
        height: LANES.gap * 4 + 180,
        borderRadius: 13,
        background: "linear-gradient(90deg, #b48d60, #8a6a47 45%, #5d432b)",
        boxShadow: "14px 16px 18px -8px rgba(30, 10, 2, 0.55)",
      }}
    />
  );
}

function Race({ frame }: { frame: number }) {
  if (frame < SCENES.check.to - 30 || frame > SCENES.skill.from + 40) return null;
  const elapsed = Math.max(0, ((frame - RACE) / 30) * 1000);
  const ink = "#f8f2e4";
  return (
    <>
      <Peg x={LANES.from} />
      <Peg x={LANES.to} />
      <div style={{ position: "absolute", left: LANES.from - 40, top: LANES.top - 260 }}>
        <div style={{ whiteSpace: "nowrap" }}>
          <Label color="#fbece0" size={34}>
            1,500 files · extract and update the catalogs · in real time
          </Label>
        </div>
      </div>
      {JOB.map((row, i) =>
        elapsed >= row.medianMs ? (
          <HangTag
            key={row.tool}
            from={[LANES.to, laneY(i)]}
            hole={[LANES.to + 70, laneY(i)]}
            size={row.accent ? 46 : 32}
            label={row.accent ? "Palamedes" : undefined}
            style={{ opacity: snap(frame, RACE + (row.medianMs / 1000) * 30, 5) }}
          >
            {displayBenchmarkTime(row.medianMs)}
          </HangTag>
        ) : null,
      )}
      <div
        style={{
          position: "absolute",
          left: LANES.from - 40,
          top: laneY(4) + 150,
          display: "flex",
          alignItems: "baseline",
          gap: 22,
          opacity: snap(frame, RACE, 6),
        }}
      >
        <Inscription
          size={190}
          color={ink}
          style={{ letterSpacing: "0.01em", fontVariantNumeric: "tabular-nums" }}
        >
          {(elapsed / 1000).toFixed(1)}
        </Inscription>
        <Sans size={64} color={ink}>
          s
        </Sans>
      </div>
      <div
        style={{
          position: "absolute",
          left: 14_560,
          top: laneY(4) + 170,
          width: 1560,
          opacity: snap(frame, CLAIM, 8),
        }}
      >
        <Sans size={64} weight={600} color={ink} style={{ lineHeight: 1.15 }}>
          The other {JOB.length - 1 === 4 ? "four" : JOB.length - 1} take{" "}
          {displayFactorRange(...CATALOG_UPDATE_KEYS)} as long.
        </Sans>
        <Sans size={40} color="#fbece0" style={{ marginTop: 18, lineHeight: 1.35 }}>
          Median of {BENCH_META.runs} runs, GitHub-hosted runner,
          <br />
          {MEASURED}.
        </Sans>
      </div>
    </>
  );
}

/* ---- skill: the call to action -------------------------------------------------- */
const INSTALL = "$ npx skills add sebastian-software/palamedes --skill palamedes";

function Skill({ frame }: { frame: number }) {
  if (frame < SCENES.fast.to - 20 || frame > END + 30) return null;
  return (
    <>
      <Place x={SKILL[0]} y={-250} r={-0.6} style={arrive(frame, COMMAND - 10, 30)}>
        <Tablet padding="30px 40px" frame={20}>
          <Code size={32}>
            {typedAt(INSTALL, frame, COMMAND, 24)}
            {frame < ASK ? (
              <span
                style={{
                  display: "inline-block",
                  width: 3,
                  height: 32,
                  marginLeft: 3,
                  verticalAlign: "-0.15em",
                  background: C.clayLight,
                  opacity: Math.floor(frame / 8) % 2 ? 0.25 : 1,
                }}
              />
            ) : null}
          </Code>
        </Tablet>
      </Place>
      <Place x={SKILL[0]} y={210} r={1} style={arrive(frame, ASK - 8, 30)}>
        <Prompt
          frame={frame}
          text="Use the Palamedes skill to set up translations in this app."
          from={ASK}
          frames={40}
          send={ASK_SEND}
          size={46}
          width={940}
        />
      </Place>
    </>
  );
}

/* ---- the end: the claim, on the forest ------------------------------------------ */
const SHORE = (() => {
  const h = 6400;
  let d = `M120 0`;
  for (let y = 0; y <= h; y += 100)
    d += ` L${(70 + 34 * Math.sin(y / 230) + 16 * Math.sin(y / 91)).toFixed(1)} ${y}`;
  return `${d} L120 ${h} L7600 ${h} L7600 0 Z`;
})();

function Forest() {
  return (
    <svg
      width={7600}
      height={6400}
      style={{ position: "absolute", left: GREEN - 100, top: -2600, overflow: "visible" }}
    >
      <defs>
        <pattern id="forest" patternUnits="userSpaceOnUse" width={520} height={520}>
          <image href={forest} width={520} height={520} />
        </pattern>
        <filter id="shore" x="-5%" y="0" width="110%" height="100%">
          <feDropShadow dx={-14} dy={0} stdDeviation={16} floodColor="#1b2414" floodOpacity={0.4} />
        </filter>
      </defs>
      <g filter="url(#shore)">
        <path d={SHORE} fill={C.greenDeep} />
        <path d={SHORE} fill="url(#forest)" />
        <path d={SHORE} fill="rgba(44, 58, 37, 0.74)" />
      </g>
    </svg>
  );
}

function Claim({ frame }: { frame: number }) {
  if (frame < END - 30) return null;
  const pale = "#f4efe1";
  const drift = (frame - END) * 0.8;
  return (
    <>
      <Img
        src={craneA}
        style={{
          position: "absolute",
          left: 22_100 - drift,
          top: -470 - drift * 0.25,
          width: 180,
          opacity: snap(frame, END + 20, 20) * 0.9,
        }}
      />
      <Img
        src={craneB}
        style={{
          position: "absolute",
          left: 22_380 - drift * 1.1,
          top: -330 - drift * 0.2,
          width: 120,
          opacity: snap(frame, END + 28, 20) * 0.9,
        }}
      />
      <Place x={CLAIM_AT[0]} y={-300}>
        <DrawnLogo t={interpolate(frame, [END + 6, END + 46], [0, 1], clamp)} size={200} />
      </Place>
      <Place x={CLAIM_AT[0]} y={CLAIM_AT[1]} style={arrive(frame, END + 14, 24)}>
        <Inscription size={104} color={pale}>
          JUST WRITE <span style={{ color: C.clayLight }}>THE SENTENCE.</span>
        </Inscription>
      </Place>
      <Place x={CLAIM_AT[0]} y={250} style={arrive(frame, at(WORDS.version) - 6, 16)}>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <Inscription
            size={44}
            color={pale}
            style={{ letterSpacing: CAPS.wordmark, marginRight: `-${CAPS.wordmark}` }}
          >
            PALAMEDES
          </Inscription>
          <span
            style={{
              padding: "5px 14px",
              border: `2px solid ${C.clayLight}`,
              borderRadius: 999,
              fontFamily: FONT.mono,
              fontSize: 24,
              fontWeight: 700,
              color: C.clayLight,
            }}
          >
            {RELEASE}
          </span>
        </div>
      </Place>
      <Place x={CLAIM_AT[0]} y={340} style={arrive(frame, at(WORDS.domain) - 4, 16)}>
        <Sans size={38} color={pale} style={{ fontFamily: FONT.mono }}>
          palamedes.dev
        </Sans>
      </Place>
      <Place x={CLAIM_AT[0]} y={410} style={arrive(frame, at(WORDS.domain) + 10, 10)}>
        <Sans size={30} color="#c8d4a2">
          Open source · MIT OR Apache-2.0
        </Sans>
      </Place>
    </>
  );
}

function Makers({ frame }: { frame: number }) {
  if (frame < MAKERS - 20) return null;
  const card = {
    boxSizing: "border-box",
    height: 250,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background: "#fff",
    padding: "44px 48px 40px",
    boxShadow: "0 30px 50px -26px rgba(8, 14, 4, 0.8)",
  } as const;
  const text = {
    margin: 0,
    fontFamily: FONT.sans,
    fontSize: 24,
    color: C.inkSoft,
    whiteSpace: "nowrap",
  } as const;
  return (
    <>
      <Place x={MAKERS_AT[0]} y={MAKERS_AT[1] - 230} style={arrive(frame, MAKERS + 4, 16)}>
        <Sans size={26} color="#c8d4a2" style={{ textAlign: "center", maxWidth: 1100 }}>
          Palamedes is built and maintained by Sebastian Software. For help fitting it into your
          application, ask Sebastian Consulting.
        </Sans>
      </Place>
      <Place x={MAKERS_AT[0] - 415} y={MAKERS_AT[1] + 40} style={arrive(frame, MAKERS + 12, 30)}>
        <div style={{ ...card, width: 520 }}>
          <Img
            src={staticFile("company/sebastian-software.svg")}
            style={{ display: "block", width: 340 }}
          />
          <div>
            <p style={text}>The team behind Palamedes</p>
            <p style={{ ...text, marginTop: 6, color: C.ink }}>oss.sebastian-software.com</p>
          </div>
        </div>
      </Place>
      <Place x={MAKERS_AT[0] + 280} y={MAKERS_AT[1] + 40} style={arrive(frame, MAKERS + 20, 30)}>
        <div style={{ ...card, width: 790 }}>
          <Img
            src={staticFile("company/sebastian-consulting.svg")}
            style={{ display: "block", width: 340 }}
          />
          <div>
            <p style={text}>TypeScript, React, Rust, and agentic software development.</p>
            <p style={{ ...text, marginTop: 6, color: C.ink }}>sebastian-consulting.com</p>
          </div>
        </div>
      </Place>
    </>
  );
}

/* ---- preview only: the narration as text ----------------------------------------- */
const NEW_FAST =
  "1,500 files take under a tenth of a second. Most tools doing the same job need seconds.";

function Script({ frame }: { frame: number }) {
  const t = frame / 30;
  const cues = cueSheet.cues;
  const index = cues.findIndex(
    (cue, i) => t >= cue.at && t < Math.min(cues[i + 1]?.at ?? 70, cue.at + 6.2),
  );
  const line = cues[index];
  if (!line) return null;
  const text = line.take.endsWith("l6c-fast") ? NEW_FAST : line.text;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: 40,
        translate: "-50% 0",
        maxWidth: 1500,
        padding: "10px 22px 12px",
        background: "rgba(22, 36, 47, 0.72)",
        color: "#fff",
        fontFamily: FONT.sans,
        fontSize: 30,
        lineHeight: 1.35,
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
}
