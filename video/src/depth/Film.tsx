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
import scribe from "../../../site/public/storyline/action-2000.jpg";
import { pop, scramble } from "../flight/motion";
import { snap, typedAt } from "../launch/parts";
import { ROWS } from "../scenes/Wiring";
import { C, CAPS, FONT } from "../space/brand";
import { At, Line, type Shot, type Vec, World } from "../space/camera";
import { DrawnLogo } from "../space/DrawnLogo";
import { StoneGround } from "../space/surfaces";
import { at, SCENES, SPACE_DURATION, WORDS } from "../space/timeline";
import { GLUE, LOCALES } from "../style/content";
import {
  Code,
  GROUND,
  Inscription,
  Plate,
  Sans,
  Sheet,
  Tablet,
  Tag,
  useTextures,
} from "../style/materials";
import { RELEASE, useBrandFonts } from "../ui";
import { type Cord, Cords, type Knot } from "./cord";

/*
 * The launch film as one flight into the depth of the home page's stone: each scene
 * stands a little further back than the last, built in layers like the page's own
 * compositions (photograph, slip, tablet, tag), and one fine cord leads the camera
 * from the first task to the last line. Story, voice cues and bars are those of the
 * space film (src/space/timeline.ts and audio/cues/space.json).
 */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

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
const LIB: Record<string, number> = {
  react: at(WORDS.react),
  vue: at(WORDS.vue),
  svelte: at(WORDS.svelte),
  solid: at(WORDS.solid),
};
const REACT = LIB.react ?? 0;
const HOSTS = at(WORDS.frameworks);
const CHECK_IN = SCENES.check.from;
const WRONG_AT = CHECK_IN + 12;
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

/* ---- places, one behind the other -------------------------------------------- */
const SLIP: Vec = [-420, 300, 0];
const PHOTO: Vec = [430, -110, -900];
const PAGE: Vec = [200, 0, -5000];
const TABLET: Vec = [600, 150, -9000];
/** The libraries hang on the cord in front, the frameworks on a second one further back. */
const FRONT = { y: -300, z: -12_500, from: -1850, to: 1850 };
const BACK = { y: -900, z: -14_800, from: -2700, to: 2700 };
const CHECK: Vec = [0, 80, -25_500];
const RACE_AT: Vec = [200, 0, -29_500];
const TRACK = { from: -1150, to: 1050, top: -360, gap: 150 };
const SKILL: Vec = [400, 0, -33_500];
const CLAIM_AT: Vec = [400, 0, -37_500];
const MAKERS_AT: Vec = [400, 1500, -37_800];

/* The files a key-based setup writes for one page, around the page in depth. */
const SOURCE_AT: Vec = [-820, -430, -5300];
const LOCALE_AT: Vec[] = [
  [1150, -430, -5200],
  [1380, -60, -5550],
  [1200, 320, -5100],
];
const GLUE_AT: Vec[] = [
  [820, 760, -4700],
  [-120, 880, -5650],
  [-1050, 560, -5900],
  [-1350, 80, -4800],
];
const DETOUR_FROM: Vec = [700, -160, -5100];
const DETOUR_TO: Vec = [900, 300, -6900];
const DETOUR: Knot[] = [
  { p: LOCALE_AT[0] as Vec, f: COPIES + 2 },
  { p: LOCALE_AT[1] as Vec, f: COPIES + 10 },
  { p: LOCALE_AT[2] as Vec, f: COPIES + 18, until: LOADERS - 4 },
  { p: GLUE_AT[0] as Vec, f: LOADERS + 2 },
  { p: GLUE_AT[1] as Vec, f: LOADERS + 11 },
  { p: GLUE_AT[2] as Vec, f: LOADERS + 20 },
  { p: GLUE_AT[3] as Vec, f: LOADERS + 29 },
  { p: [-900, 1000, -4600], f: LOADERS + 43 },
  { p: [400, 1100, -5400], f: LOADERS + 60 },
  { p: [1250, 820, -6000], f: LOADERS + 76 },
];

/* The frameworks hang along a line that runs back into the depth. */
const LIBRARIES = ROWS[0]?.flatMap((group) => group.marks) ?? [];
const HOSTED = ROWS[1]?.flatMap((group) => group.marks) ?? [];
const LIB_ORDER = ["react", "vue", "svelte", "solid"];
const LIB_X = [-1050, -350, 350, 1050];
const HOST_X = [-2100, -1400, -700, 0, 700, 1400, 2100];
const BACK_CORD: Cord = {
  width: 5,
  knots: [
    { p: [BACK.from, BACK.y, BACK.z], f: HOSTS - 12 },
    { p: [BACK.to, BACK.y, BACK.z], f: HOSTS + 20 },
  ],
};

function mainCord(frame: number): Knot[] {
  const taut = interpolate(frame, [SHOULDERS + 4, SHOULDERS + 40], [0, 1], {
    ...clamp,
    easing: (t) => 1 - (1 - t) ** 3,
  });
  const detour = DETOUR.map((knot, i) => ({
    ...knot,
    p: lerp3(knot.p, lerp3(DETOUR_FROM, DETOUR_TO, (i + 1) / (DETOUR.length + 1)), taut),
  }));
  return [
    { p: [-1500, 820, 900], f: -30 },
    { p: [-700, 520, 300], f: 0 },
    { p: [-350, 360, 20], f: 30 },
    { p: [300, 420, -900], f: 56 },
    { p: [620, 300, -2400], f: 76, until: SEND + 4 },
    { p: [300, 120, -3900], f: 104 },
    { p: add(PAGE, [0, 40, -20]), f: 118 },
    { p: DETOUR_FROM, f: 126, until: COPIES - 6 },
    ...detour,
    { p: DETOUR_TO, f: LOADERS + 90, until: SHOULDERS + 12 },
    { p: [700, 220, -8200], f: SHOULDERS + 26 },
    { p: add(TABLET, [0, 0, -20]), f: SHOULDERS + 32 },
    { p: [1300, 80, -9300], f: SHOULDERS + 40, until: REACT - 50 },
    { p: [-2300, -650, -11_900], f: REACT - 30 },
    { p: [FRONT.from, FRONT.y, FRONT.z], f: REACT - 24 },
    { p: [FRONT.to, FRONT.y, FRONT.z], f: REACT - 4 },
    { p: [2400, -100, -13_400], f: REACT + 8, until: CHECK_IN - 10 },
    { p: [900, 0, -20_000], f: CHECK_IN + 8 },
    { p: add(CHECK, [-500, 0, -20]), f: CHECK_IN + 20 },
    { p: add(CHECK, [600, -40, -20]), f: CHECK_IN + 30, until: SCENES.check.to - 26 },
    { p: [-200, -500, -28_000], f: RACE - 14 },
    { p: lane(0, TRACK.from - 60), f: RACE - 2 },
    { p: lane(0, TRACK.from), f: RACE },
    { p: lane(0, TRACK.to), f: RACE + 3, until: SCENES.skill.from - 16 },
    { p: [900, 200, -31_600], f: SCENES.skill.from + 6 },
    { p: add(SKILL, [0, 240, 30]), f: ASK, until: ASK_SEND + 2 },
    { p: [0, 160, -35_600], f: ASK_SEND + 36 },
    { p: add(CLAIM_AT, [-1500, 120, 0]), f: END + 6 },
    { p: add(CLAIM_AT, [-1180, 70, 0]), f: END + 16 },
    { p: add(CLAIM_AT, [-500, 66, 0]), f: END + 30 },
    { p: add(CLAIM_AT, [-60, 70, 0]), f: END + 42 },
  ];
}

/** A point on a race lane, upright and square to the camera. */
function lane(i: number, x: number): Vec {
  return add(RACE_AT, [x, TRACK.top + i * TRACK.gap, 0]);
}

/* Same job, other tools, in the order they finish; Palamedes runs the first lane. */
const JOB = BENCH_REALISTIC.rows
  .filter((row) => row.accent || row.sameScope)
  .sort((a, b) => a.medianMs - b.medianMs);
const LANES: Cord[] = JOB.slice(1).map((row, i) => ({
  width: 6,
  knots: [
    { p: lane(i + 1, TRACK.from), f: RACE },
    { p: lane(i + 1, TRACK.to), f: RACE + (row.medianMs / 1000) * 30 },
  ],
}));

/* ---- the flight ----------------------------------------------------------------- */
const SHOTS: readonly Shot[] = [
  { f: 0, at: [0, 70, -300], dist: 2500 },
  { f: SEND + 2, at: [0, 70, -300], dist: 1950 },
  { f: 128, at: PAGE, dist: 1350 },
  { f: KEY - 6, at: PAGE, dist: 1250 },
  { f: COPIES + 24, at: add(PAGE, [160, 0, -300]), dist: 2050, yaw: -4 },
  { f: LOADERS + 50, at: add(PAGE, [0, 240, -400]), dist: 3050, yaw: 5 },
  { f: SHOULDERS, at: add(PAGE, [80, 250, -400]), dist: 2850, yaw: 2 },
  { f: SHOULDERS + 36, at: TABLET, dist: 1400 },
  { f: REACT - 44, at: add(TABLET, [40, 0, 0]), dist: 1300 },
  { f: REACT - 8, at: [0, -20, FRONT.z], dist: 2050 },
  { f: HOSTS - 10, at: [0, -30, FRONT.z], dist: 2000 },
  { f: HOSTS + 30, at: [0, -380, FRONT.z - 900], dist: 3150 },
  { f: CHECK_IN - 4, at: [0, -380, FRONT.z - 900], dist: 3050 },
  { f: CHECK_IN + 34, at: CHECK, dist: 1400 },
  { f: SCENES.check.to - 22, at: CHECK, dist: 1330 },
  { f: RACE - 4, at: add(RACE_AT, [0, 40, 0]), dist: 2350 },
  { f: SCENES.fast.to - 14, at: add(RACE_AT, [0, 40, 0]), dist: 2250 },
  { f: SCENES.skill.from + 28, at: SKILL, dist: 1500 },
  { f: SCENES.skill.to - 18, at: SKILL, dist: 1440 },
  { f: END + 24, at: add(CLAIM_AT, [-100, -20, 0]), dist: 1750 },
  { f: MAKERS - 8, at: add(CLAIM_AT, [-100, -20, 0]), dist: 1660 },
  { f: MAKERS + 34, at: MAKERS_AT, dist: 1400 },
  { f: SPACE_DURATION, at: MAKERS_AT, dist: 1340 },
];

export function PalamedesDepth({ script = false }: { script?: boolean }) {
  useBrandFonts();
  useTextures();
  const frame = useCurrentFrame();
  const out = interpolate(frame, [SPACE_DURATION - 18, SPACE_DURATION], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: C.stone }}>
      <StoneGround />
      <Cords
        shots={SHOTS}
        frame={frame}
        cords={[{ width: 5, knots: mainCord(frame) }, BACK_CORD, ...LANES]}
      />
      <World shots={SHOTS} frame={frame} ground="transparent">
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
      <AbsoluteFill style={{ opacity: out }}>
        <StoneGround />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* ---- shared pieces ---------------------------------------------------------------- */
const fade = (frame: number, from: number, frames = 12) =>
  interpolate(frame, [from, from + frames], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });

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
    style={{
      letterSpacing: "0.13em",
      textTransform: "uppercase",
      marginBottom: size * 0.5,
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </Sans>
);

/** A slip for the agent: the page's papyrus slip, with a clay send button. */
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
          {typedAt(text, frame, from, frames)}
          {frame < send && frame >= from ? (
            <Caret frame={frame} size={size} color={C.clay} />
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

const Caret = ({ frame, size, color }: { frame: number; size: number; color: string }) => (
  <span
    style={{
      display: "inline-block",
      width: Math.max(3, size * 0.06),
      height: size,
      marginLeft: 4,
      verticalAlign: "-0.12em",
      background: color,
      opacity: Math.floor(frame / 8) % 2 ? 0.25 : 1,
    }}
  />
);

/** A clay tag on a short string from a point of the cord. */
function Hung({
  from,
  to,
  size,
  opacity = 1,
  label,
  children,
}: {
  from: Vec;
  to: Vec;
  size: number;
  opacity?: number;
  label?: string;
  children: ReactNode;
}) {
  return (
    <>
      <Line from={from} to={to} color="#6c5035" width={3} opacity={opacity} edge={false} />
      <At p={to} edge={false} opacity={opacity} style={{ translate: `${-1.16 * size}px 0` }}>
        <div style={{ translate: "50% 0" }}>
          <Tag size={size} label={label}>
            {children}
          </Tag>
        </div>
      </At>
    </>
  );
}

/* ---- hook: the task, over the scribe ------------------------------------------- */
function Hook({ frame }: { frame: number }) {
  if (frame > 200) return null;
  return (
    <>
      <At p={PHOTO} edge={false} opacity={fade(frame, 0, 18) * (1 - fade(frame, SEND + 2, 14))}>
        <Img
          src={scribe}
          style={{
            display: "block",
            width: 1900,
            boxShadow: "0 40px 60px -40px rgba(40, 26, 12, 0.6)",
          }}
        />
      </At>
      <At
        p={SLIP}
        rotate={[0, 0, -1.3]}
        edge={false}
        opacity={fade(frame, 4, 14) * (1 - fade(frame, SEND + 12, 12))}
      >
        <Prompt
          frame={frame}
          text="Translate the booking page into German."
          from={12}
          frames={56}
          send={SEND}
          size={56}
          width={940}
        />
      </At>
    </>
  );
}

/* ---- pains: what a key-based setup writes --------------------------------------- */
const STRINGS = [
  { key: "booking.title", en: "Your trip" },
  { key: "booking.checkin_lbl", en: "Check-in" },
  { key: "total_v2", en: "Total" },
  { key: "cta.book", en: "Book" },
] as const;

function BookingPage({ frame }: { frame: number }) {
  const gone = interpolate(frame, [SHOULDERS, SHOULDERS + 14], [0, 1], clamp);
  const row = (i: number, node: ReactNode) => {
    const pin = snap(frame, KEY + i * 6, 8);
    return (
      <div style={{ position: "relative", display: "flex", alignItems: "center", minHeight: 52 }}>
        {node}
        <div
          style={{
            position: "absolute",
            left: "calc(100% + 40px)",
            top: "50%",
            width: 64 * pin,
            height: 2.5,
            background: "#6c5035",
            opacity: 1 - gone,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "calc(100% + 90px)",
            top: "50%",
            transform: `translateY(-50%) translateY(${gone * 60}px) rotate(${(i % 2 ? 3 : -2) + gone * 30}deg)`,
            opacity: pin * (1 - gone),
          }}
        >
          <Tag size={21}>{STRINGS[i]?.key}</Tag>
        </div>
      </div>
    );
  };
  return (
    <div
      style={{
        width: 640,
        background: "#fdfbf5",
        borderRadius: 16,
        fontFamily: FONT.sans,
        color: C.ink,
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
      <div style={{ display: "grid", gap: 10, padding: "26px 40px 34px" }}>
        {row(0, <span style={{ fontSize: 46, fontWeight: 600 }}>Your trip</span>)}
        {row(
          1,
          <span style={{ fontSize: 28, display: "flex", gap: 16 }}>
            <span style={{ color: C.inkSoft }}>Check-in</span>
            <b style={{ fontWeight: 600 }}>Mar 12</b>
          </span>,
        )}
        {row(
          2,
          <span style={{ fontSize: 28, display: "flex", gap: 16 }}>
            <span style={{ color: C.inkSoft }}>Total</span>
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

/** When Palamedes takes over, the clutter flies apart and past the camera. */
function scatter(frame: number, p: Vec, i: number): Vec {
  const t = interpolate(frame, [SHOULDERS + i * 2, SHOULDERS + 26 + i * 2], [0, 1], {
    ...clamp,
    easing: (x) => x * x,
  });
  return add(p, [(p[0] - PAGE[0]) * 0.9 * t, (p[1] - PAGE[1]) * 0.9 * t, 1400 * t]);
}

function Pains({ frame }: { frame: number }) {
  if (frame < 80 || frame > SHOULDERS + 60) return null;
  const glue = GLUE.reduce<number[]>((sums, file, i) => {
    sums.push((sums[i - 1] ?? 0) + (frame >= LOADERS + i * 9 ? file.added : 0));
    return sums;
  }, []).at(-1);
  const pieces: { p: Vec; from: number; r: number; node: ReactNode }[] = [
    {
      p: SOURCE_AT,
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
      p: LOCALE_AT[i] as Vec,
      from: COPIES + i * 8,
      r: [3, -2, 2.5][i] ?? 0,
      node: (
        <Sheet note name={file.name} badge={<b style={{ color: C.clay }}>+4</b>} width={500}>
          <Code size={19}>{file.code}</Code>
        </Sheet>
      ),
    })),
    ...GLUE.map((file, i) => ({
      p: GLUE_AT[i] as Vec,
      from: LOADERS + i * 9,
      r: [-2, 2, -3, 2.5][i] ?? 0,
      node: (
        <Sheet name={file.name} badge={<b style={{ color: C.clay }}>+{file.added}</b>} width={560}>
          <Code size={20}>{file.code}</Code>
        </Sheet>
      ),
    })),
  ];
  const gone = 1 - snap(frame, SHOULDERS, 16);
  return (
    <>
      <At p={PAGE} edge={false} opacity={fade(frame, 104, 14)}>
        <BookingPage frame={frame} />
      </At>
      {pieces.map((piece, i) =>
        frame >= piece.from ? (
          <At
            key={piece.p.join()}
            p={scatter(frame, piece.p, i)}
            rotate={[0, 0, piece.r]}
            edge={false}
            opacity={fade(frame, piece.from)}
            scale={0.94 + 0.06 * fade(frame, piece.from)}
          >
            {piece.node}
          </At>
        ) : null,
      )}
      {frame >= LOADERS ? (
        <At p={[-700, -800, -5900]} edge={false} opacity={fade(frame, LOADERS) * gone}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 30 }}>
            <Inscription size={300} color={C.clay} style={{ letterSpacing: 0, lineHeight: 0.9 }}>
              {glue}
            </Inscription>
            <Sans size={64}>lines of glue code</Sans>
          </div>
        </At>
      ) : null}
      {frame >= LOT ? (
        <Hung
          from={[400, 1100, -5400]}
          to={[480, 1180, -5300]}
          size={52}
          opacity={fade(frame, LOT, 8) * gone}
          label="For one page"
        >
          8 files changed · +169 −4
        </Hung>
      ) : null}
    </>
  );
}

/* ---- reveal: no keys, the sentence ----------------------------------------------- */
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

const marked = (text: string): ReactNode =>
  text.split(/(<\/?Trans>?)/u).map((part, index) =>
    part.startsWith("<Trans") || part.startsWith("</Trans") ? (
      <span key={`${part}-${index.toString()}`} style={{ color: "#f8b995" }}>
        {part}
      </span>
    ) : (
      part
    ),
  );

function Reveal({ frame }: { frame: number }) {
  if (frame < SHOULDERS || frame > CHECK_IN) return null;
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
  const seal = fade(frame, PALAMEDES - 4, 10);
  return (
    <>
      <At p={TABLET} rotate={[0, 0, -0.8]} edge={false} opacity={fade(frame, SHOULDERS + 10, 16)}>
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
      </At>
      {frame >= PALAMEDES - 4 ? (
        <At
          p={add(TABLET, [-530, -200, 60])}
          edge={false}
          opacity={seal}
          scale={1.25 - 0.25 * seal}
        >
          <div style={{ filter: "drop-shadow(0 16px 14px rgba(40, 22, 10, 0.45))" }}>
            <DrawnLogo
              t={interpolate(frame, [PALAMEDES - 4, PALAMEDES + 34], [0, 1], clamp)}
              size={170}
            />
          </div>
        </At>
      ) : null}
      {frame >= PALAMEDES ? (
        <At p={add(TABLET, [-200, -250, 0])} edge={false} opacity={fade(frame, PALAMEDES + 4)}>
          <Inscription size={46} style={{ letterSpacing: CAPS.wordmark }}>
            PALAMEDES
          </Inscription>
        </At>
      ) : null}
      <Hung
        from={add(TABLET, [-500, 330, -20])}
        to={add(TABLET, [-420, 470, 0])}
        size={36}
        opacity={fade(frame, SHOULDERS + 40)}
      >
        <span style={{ display: "grid" }}>
          <span style={{ gridArea: "1 / 1", opacity: 1 - settled }}>8 files changed · +169 −4</span>
          <span style={{ gridArea: "1 / 1", opacity: settled }}>1 source file changed · +4 −4</span>
        </span>
      </Hung>
    </>
  );
}

/* ---- wiring: the frameworks hang along the cord ---------------------------------- */
function Hanging({
  frame,
  top,
  from,
  length,
  children,
}: {
  frame: number;
  top: Vec;
  from: number;
  length: number;
  children: ReactNode;
}) {
  if (frame < from) return null;
  const drop = pop(frame, from, { damping: 12 });
  const bottom = add(top, [0, length * drop, 0]);
  return (
    <>
      <Line
        from={top}
        to={bottom}
        color="#6c5035"
        width={3}
        opacity={Math.min(1, drop * 2)}
        edge={false}
      />
      <At p={bottom} opacity={Math.min(1, drop * 2)} edge={false}>
        <div style={{ translate: "0 50%" }}>{children}</div>
      </At>
    </>
  );
}

function Wiring({ frame }: { frame: number }) {
  if (frame < REACT - 40 || frame > SCENES.check.to) return null;
  return (
    <>
      {LIBRARIES.map((mark) => (
        <Hanging
          key={mark.id}
          frame={frame}
          top={[LIB_X[LIB_ORDER.indexOf(mark.id)] ?? 0, FRONT.y, FRONT.z]}
          from={(LIB[mark.id] ?? HOSTS) - 2}
          length={150}
        >
          <Plate {...mark} size={230} color={C.ink} label="transparent" />
        </Hanging>
      ))}
      {HOSTED.map((mark, i) => (
        <Hanging
          key={mark.id}
          frame={frame}
          top={[HOST_X[i] ?? 0, BACK.y, BACK.z]}
          from={HOSTS + i * 4}
          length={150}
        >
          <Plate {...mark} size={230} color={C.ink} label="transparent" />
        </Hanging>
      ))}
    </>
  );
}

/* ---- check: the agent hears about it right away ------------------------------------ */
const WRONG = "<p><Trans>{total}</Trans></p>";
const RIGHT = "<p><Trans>Total: {total}</Trans></p>";

function Check({ frame }: { frame: number }) {
  if (frame < REACT || frame > SCENES.fast.from + 40) return null;
  const fixed = snap(frame, FIX, 12);
  const flag = snap(frame, FLAG, 6) * (1 - snap(frame, FIX, 6));
  const clean = snap(frame, CLEAN, 8);
  const scan = interpolate(frame, [SCAN, SCAN + 18], [0, 1], clamp);
  const typed =
    fixed > 0 ? scramble(WRONG, RIGHT, fixed, frame, 3) : typedAt(WRONG, frame, WRONG_AT, 18);
  const char = 46 * 0.602;
  return (
    <>
      <At p={CHECK} rotate={[0, 0, 0.6]} edge={false}>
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
          <svg
            width={7 * char}
            height={22}
            viewBox={`0 0 ${7 * char} 22`}
            style={{ position: "absolute", left: 60 + 10 * char, top: 54 + 62, opacity: flag }}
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
      </At>
      {frame >= FLAG - 2 ? (
        <At
          p={add(CHECK, [300, -250, 120])}
          rotate={[0, 0, 2.4]}
          edge={false}
          opacity={fade(frame, FLAG - 2)}
        >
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
        </At>
      ) : null}
    </>
  );
}

/* ---- fast: five cords race back into the depth, at real speed ---------------------- */
const MEASURED = new Date(`${BENCH_META.generated}T00:00:00Z`).toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function Race({ frame }: { frame: number }) {
  if (frame < SCENES.check.to - 40 || frame > SCENES.skill.from + 30) return null;
  const elapsed = Math.max(0, ((frame - RACE) / 30) * 1000);
  const peg = (x: number) => (
    <Line
      from={add(lane(0, x), [0, -70, 0])}
      to={add(lane(4, x), [0, 70, 0])}
      color="#8a6a47"
      width={14}
      edge={false}
    />
  );
  return (
    <>
      {peg(TRACK.from)}
      {peg(TRACK.to)}
      <At
        p={add(RACE_AT, [-1170, TRACK.top - 170, 0])}
        edge={false}
        opacity={fade(frame, RACE - 30)}
      >
        <div style={{ translate: "50% 0" }}>
          <Label size={40}>1,500 files · extract and update the catalogs · in real time</Label>
        </div>
      </At>
      {JOB.map((row, i) =>
        elapsed >= row.medianMs ? (
          <Hung
            key={row.tool}
            from={lane(i, TRACK.to)}
            to={lane(i, TRACK.to + 70)}
            size={row.accent ? 52 : 40}
            label={row.accent ? "Palamedes" : undefined}
            opacity={snap(frame, RACE + (row.medianMs / 1000) * 30, 5)}
          >
            {displayBenchmarkTime(row.medianMs)}
          </Hung>
        ) : null,
      )}
      <At p={add(RACE_AT, [-1170, 420, -200])} edge={false} opacity={snap(frame, RACE, 6)}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, translate: "50% 0" }}>
          <Inscription
            size={230}
            style={{ letterSpacing: "0.01em", fontVariantNumeric: "tabular-nums" }}
          >
            {(elapsed / 1000).toFixed(1)}
          </Inscription>
          <Sans size={70}>s</Sans>
        </div>
      </At>
      <At p={add(RACE_AT, [-150, 430, -200])} edge={false} opacity={snap(frame, CLAIM, 8)}>
        <div style={{ width: 1300, translate: "50% 0" }}>
          <Sans size={66} weight={600} style={{ lineHeight: 1.15 }}>
            The other four take {displayFactorRange(...CATALOG_UPDATE_KEYS)} as long.
          </Sans>
          <Sans size={40} color={C.inkSoft} style={{ marginTop: 16, lineHeight: 1.35 }}>
            Median of {BENCH_META.runs} runs, GitHub-hosted runner, {MEASURED}.
          </Sans>
        </div>
      </At>
    </>
  );
}

/* ---- skill: the call to action ------------------------------------------------------ */
const INSTALL = "$ npx skills add sebastian-software/palamedes --skill palamedes";

function Skill({ frame }: { frame: number }) {
  if (frame < SCENES.fast.to - 30 || frame > END + 30) return null;
  return (
    <>
      <At
        p={add(SKILL, [0, -250, -60])}
        rotate={[0, 0, -0.6]}
        edge={false}
        opacity={fade(frame, COMMAND - 12)}
      >
        <Tablet padding="30px 40px" frame={20}>
          <Code size={32}>
            {typedAt(INSTALL, frame, COMMAND, 24)}
            {frame < ASK ? <Caret frame={frame} size={32} color={C.clayLight} /> : null}
          </Code>
        </Tablet>
      </At>
      <At
        p={add(SKILL, [0, 210, 60])}
        rotate={[0, 0, 1]}
        edge={false}
        opacity={fade(frame, ASK - 8)}
      >
        <Prompt
          frame={frame}
          text="Use the Palamedes skill to set up translations in this app."
          from={ASK}
          frames={40}
          send={ASK_SEND}
          size={46}
          width={940}
        />
      </At>
    </>
  );
}

/* ---- the end: the claim before the relief --------------------------------------------- */
function Claim({ frame }: { frame: number }) {
  if (frame < ASK_SEND) return null;
  return (
    <>
      {/* The film ends where the home page begins: the claim beside the scribe. */}
      <At p={add(CLAIM_AT, [820, -60, -700])} edge={false} opacity={fade(frame, END - 8, 24)}>
        <Img src={scribe} style={{ display: "block", width: 1560 }} />
      </At>
      <At p={add(CLAIM_AT, [-1020, -430, 20])} edge={false}>
        <DrawnLogo t={interpolate(frame, [END + 4, END + 44], [0, 1], clamp)} size={150} />
      </At>
      <At p={add(CLAIM_AT, [-1100, -90, 0])} edge={false} opacity={fade(frame, END + 12, 16)}>
        <div style={{ translate: "50% 0" }}>
          <Inscription size={118} style={{ lineHeight: 1.05 }}>
            JUST WRITE
            <br />
            <span style={{ color: C.clay }}>THE SENTENCE.</span>
          </Inscription>
        </div>
      </At>
      <At
        p={add(CLAIM_AT, [-1100, 230, 0])}
        edge={false}
        opacity={fade(frame, at(WORDS.version) - 6)}
      >
        <div style={{ translate: "50% 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
            <Inscription
              size={44}
              style={{ letterSpacing: CAPS.wordmark, marginRight: `-${CAPS.wordmark}` }}
            >
              PALAMEDES
            </Inscription>
            <span
              style={{
                padding: "5px 14px",
                border: `2px solid ${C.clayLine}`,
                borderRadius: 999,
                fontFamily: FONT.mono,
                fontSize: 24,
                fontWeight: 700,
                color: C.clay,
              }}
            >
              {RELEASE}
            </span>
          </div>
        </div>
      </At>
      <At
        p={add(CLAIM_AT, [-1100, 320, 0])}
        edge={false}
        opacity={fade(frame, at(WORDS.domain) - 4)}
      >
        <div style={{ translate: "50% 0" }}>
          <Sans size={38} style={{ fontFamily: FONT.mono }}>
            palamedes.dev
          </Sans>
        </div>
      </At>
      <At
        p={add(CLAIM_AT, [-1100, 390, 0])}
        edge={false}
        opacity={fade(frame, at(WORDS.domain) + 10)}
      >
        <div style={{ translate: "50% 0" }}>
          <Sans size={30} color={C.inkSoft}>
            Open source · MIT OR Apache-2.0
          </Sans>
        </div>
      </At>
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
    boxShadow: "0 30px 50px -26px rgba(40, 26, 12, 0.5)",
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
      <At p={add(MAKERS_AT, [0, -230, 0])} edge={false} opacity={fade(frame, MAKERS + 4)}>
        <Sans size={28} color={C.inkSoft} style={{ textAlign: "center", width: 1100 }}>
          Palamedes is built and maintained by Sebastian Software. For help fitting it into your
          application, ask Sebastian Consulting.
        </Sans>
      </At>
      <At p={add(MAKERS_AT, [-415, 40, 0])} edge={false} opacity={fade(frame, MAKERS + 12)}>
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
      </At>
      <At p={add(MAKERS_AT, [280, 40, 0])} edge={false} opacity={fade(frame, MAKERS + 20)}>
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
      </At>
    </>
  );
}

/* ---- preview only: the narration as text ----------------------------------------------- */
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
  const style: CSSProperties = {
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
  };
  return <div style={style}>{line.take.endsWith("l6c-fast") ? NEW_FAST : line.text}</div>;
}
