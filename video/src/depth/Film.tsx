import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  type ReactNode,
  useContext,
} from "react";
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
import review from "../../../site/public/storyline/austausch-1100.jpg";
import apprentice from "../../../site/public/storyline/lehrling-1100.jpg";
import crossing from "../../../site/public/storyline/ueberfahrt-2000.jpg";
import { scramble } from "../flight/motion";
import { snap, typedAt } from "../launch/parts";
import { ROWS } from "../scenes/Wiring";
import { C, CAPS, FONT } from "./brand";
import { At as Placed, type Shot, type Vec, World } from "../space/camera";
import { StoneGround } from "./surfaces";
import { at, SCENES, SPACE_DURATION, WORDS } from "../space/timeline";
import { GLUE, LOCALES } from "./content";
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
} from "./materials";
import { RELEASE, useBrandFonts } from "../ui";
import { type Cord, Cords } from "./cord";

/*
 * The launch film as a calm walk into the depth of the home page's stone. Each scene
 * is one composed plate, set a little further back than the last, most of them beside
 * one of the page's photographs; within a scene, slips slide in and are wiped away to
 * the side. One fine cord sways from scene to scene. Story, voice cues and bars are
 * those of the space film (src/space/timeline.ts and audio/cues/space.json).
 */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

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
const HOSTS = at(WORDS.frameworks);
const FLAG = at(WORDS.hears);
const FIX = at(WORDS.notUsers) - 6;
const CLEAN = at(WORDS.notUsers) + 16;
const RACE = at(WORDS.files) + 6;
const CLAIM = at(WORDS.seconds) + 8;
const ASK = at(WORDS.ask) - 2;
const ASK_SEND = at(WORDS.ask) + 46;
const END = SCENES.end.from;
const MAKERS = SCENES.makers.from;

/* ---- the scenes, one behind the other, and when the camera moves between them ---- */
const STEP = 3200;
const SCENE = [
  "hook",
  "pages",
  "reveal",
  "wired",
  "check",
  "fast",
  "skill",
  "end",
  "makers",
] as const;
type Scene = (typeof SCENE)[number];
const Z = Object.fromEntries(SCENE.map((name, i) => [name, -i * STEP])) as Record<Scene, number>;
const plane = (scene: Scene, x = 0, y = 0, dz = 0): Vec => [x, y, Z[scene] + dz];
/** Frames at which the camera leaves a scene, and arrives at the next 36 frames later. */
const LEAVE: Record<Exclude<Scene, "makers">, number> = {
  hook: SEND + 8,
  pages: SHOULDERS + 6,
  reveal: SETTLE + 76,
  wired: SCENES.check.from - 12,
  check: SCENES.fast.from - 12,
  fast: SCENES.skill.from - 10,
  skill: SCENES.end.from - 16,
  end: MAKERS - 8,
};
const GLIDE = 36;
const arrive = (scene: Scene) => {
  const i = SCENE.indexOf(scene);
  return i === 0 ? 0 : LEAVE[SCENE[i - 1] as Exclude<Scene, "makers">] + GLIDE;
};
const leave = (scene: Scene) => (scene === "makers" ? SPACE_DURATION : LEAVE[scene]);
/**
 * A scene fades in from the depth while the camera glides toward it, and fades away as
 * soon as the camera sets off again, so the camera never flies through a photograph.
 */
const Presence = createContext(1);
const presence = (scene: Scene, frame: number) =>
  interpolate(frame, [arrive(scene) - GLIDE, arrive(scene) - 6], [0, 1], clamp) *
  (1 - interpolate(frame, [leave(scene), leave(scene) + 14], [0, 1], clamp));

function At(props: ComponentProps<typeof Placed>) {
  const k = useContext(Presence);
  return <Placed {...props} opacity={(props.opacity ?? 1) * k} />;
}

function Show({ scene, frame, children }: { scene: Scene; frame: number; children: ReactNode }) {
  const k = presence(scene, frame);
  return k > 0.005 ? <Presence.Provider value={k}>{children}</Presence.Provider> : null;
}

/** At each scene the camera rests square to it and moves in a little: a slow dolly. */
const SHOTS: readonly Shot[] = SCENE.flatMap((scene) => [
  { f: arrive(scene), at: plane(scene), dist: 1470 },
  { f: leave(scene), at: plane(scene), dist: 1400 },
]);

/* ---- the cord, only where it tells the story ---------------------------------------- */
/** The task travels from the agent's slip into the depth, to the page it names. */
function taskCord(frame: number): Cord {
  const z = Z.pages;
  return {
    width: 5,
    alpha:
      frame < arrive("pages") ? 1 : presence("pages", frame) * (1 - fade(frame, SHOULDERS - 4, 10)),
    knots: [
      { p: [-120, 300, -5], f: SEND - 4 },
      { p: [520, 430, -500], f: SEND + 8 },
      { p: [260, 300, z + 900], f: arrive("pages") - 14 },
      { p: [-460, 110, z - 10], f: arrive("pages") + 4 },
    ],
  };
}

/** Each file the agent writes is wired back to the page; the wires go with the files. */
function wireCords(frame: number): Cord[] {
  const z = Z.pages;
  const gone = 1 - fade(frame, SHOULDERS - 4, 10);
  const from: Vec = [-150, 110, z - 5];
  const wire = (appear: number, end: Vec): Cord => ({
    width: 3,
    alpha: presence("pages", frame) * gone,
    knots: [
      { p: from, f: appear - 8 },
      { p: [(from[0] + end[0]) / 2, (from[1] + end[1]) / 2 + 60, z - 5], f: appear - 2 },
      { p: end, f: appear + 6 },
    ],
  });
  return [
    ...LOCALES.map((_, i) => {
      const appear = COPIES + i * 8;
      const dx = slide(frame, appear, undefined, 1).dx;
      return wire(appear, [300 + i * 24 + dx + 20, -270 + i * 26, z - 5]);
    }),
    ...GLUE.map((_, i) => {
      const appear = LOADERS + i * 9;
      const dx = slide(frame, appear, undefined, 1).dx;
      return wire(appear, [270 + i * 22 + dx + 20, 200 + i * 24, z + 15]);
    }),
  ];
}

/** The wiring is already built: one cord threads the libraries, then the frameworks. */
const LIB_X = [-660, -220, 220, 660];
const HOST_X = [-1260, -840, -420, 0, 420, 840, 1260];
function wiredCord(frame: number): Cord {
  const z = Z.wired;
  const cue = (id: string) => (LIB[id] ?? HOSTS) - 4;
  return {
    width: 5,
    alpha: presence("wired", frame),
    knots: [
      { p: [-1150, 160, z + 60], f: arrive("wired") - 6 },
      { p: [LIB_X[0] ?? 0, 130, z - 5], f: cue("react") },
      { p: [LIB_X[1] ?? 0, 130, z - 5], f: cue("vue") },
      { p: [LIB_X[2] ?? 0, 130, z - 5], f: cue("svelte") },
      { p: [LIB_X[3] ?? 0, 130, z - 5], f: cue("solid"), until: HOSTS - 10 },
      { p: [1100, 20, z - 300], f: HOSTS - 2 },
      { p: [1260, -330, z - 705], f: HOSTS + 2 },
      { p: [-1260, -330, z - 705], f: HOSTS + 28 },
    ],
  };
}

/** And at the end it underlines the sentence. */
function endCord(frame: number): Cord {
  const z = Z.end;
  return {
    width: 5,
    alpha: presence("end", frame),
    knots: [
      { p: [-1250, 480, z + 250], f: arrive("end") - 4 },
      { p: [-860, 352, z], f: arrive("end") + 8 },
      { p: [860, 352, z], f: arrive("end") + 34 },
    ],
  };
}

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
        cords={[taskCord(frame), ...wireCords(frame), wiredCord(frame), endCord(frame)]}
      />
      <World shots={SHOTS} frame={frame} ground="transparent">
        <Show scene="hook" frame={frame}>
          <Hook frame={frame} />
        </Show>
        <Show scene="pages" frame={frame}>
          <Pages frame={frame} />
        </Show>
        <Show scene="reveal" frame={frame}>
          <Reveal frame={frame} />
        </Show>
        <Show scene="wired" frame={frame}>
          <Wired frame={frame} />
        </Show>
        <Show scene="check" frame={frame}>
          <Check frame={frame} />
        </Show>
        <Show scene="fast" frame={frame}>
          <Fast frame={frame} />
        </Show>
        <Show scene="skill" frame={frame}>
          <Skill frame={frame} />
        </Show>
        <Show scene="end" frame={frame}>
          <Claim frame={frame} />
        </Show>
        <Show scene="makers" frame={frame}>
          <Makers frame={frame} />
        </Show>
      </World>
      {script ? <Script frame={frame} /> : null}
      <AbsoluteFill style={{ opacity: out }}>
        <StoneGround />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* ---- shared pieces ---------------------------------------------------------------- */
const fade = (frame: number, from: number, frames = 14) =>
  interpolate(frame, [from, from + frames], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });

/**
 * A slip slides in from one side and, if asked, is wiped out to the other: the
 * horizontal offset in world pixels and the opacity.
 */
function slide(frame: number, from: number, wipe?: number, side: 1 | -1 = 1) {
  const t = interpolate(frame, [from, from + 18], [0, 1], {
    ...clamp,
    easing: (x) => 1 - (1 - x) ** 3,
  });
  const u =
    wipe === undefined
      ? 0
      : interpolate(frame, [wipe, wipe + 16], [0, 1], { ...clamp, easing: (x) => x * x });
  return { dx: (1 - t) * 260 * side - u * 1700 * side, opacity: Math.min(t, 1 - u * 0.6) };
}

/** Mark and name, always together, in the family's lockup proportions. */
function Lockup({ height, color = C.ink }: { height: number; color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: height * 0.35 }}>
      <Img src={staticFile("palamedes-mark-small.svg")} style={{ width: height, height }} />
      <span
        style={{
          marginRight: `-${CAPS.wordmark}`,
          fontFamily: FONT.display,
          fontSize: height * 0.625,
          letterSpacing: CAPS.wordmark,
          lineHeight: 1,
          color,
          whiteSpace: "nowrap",
        }}
      >
        PALAMEDES
      </span>
    </div>
  );
}

/** Numbers that run: every digit in a box of its own width, so nothing shifts. */
function Digits({ text, size, color = C.ink }: { text: string; size: number; color?: string }) {
  return (
    <span
      style={{
        display: "inline-flex",
        fontFamily: FONT.display,
        fontSize: size,
        lineHeight: 1,
        color,
      }}
    >
      {/* The digits hold fixed places, so a place is a digit's identity. */}
      {Array.from(text, (char, place) => ({ char, place: `place-${place}` })).map((cell) => (
        <span
          key={cell.place}
          style={{
            display: "inline-block",
            width: cell.char === "." ? "0.26em" : "0.58em",
            textAlign: "center",
          }}
        >
          {cell.char}
        </span>
      ))}
    </span>
  );
}

const Photo = ({ src, width, shade = true }: { src: string; width: number; shade?: boolean }) => (
  <Img
    src={src}
    style={{
      display: "block",
      width,
      boxShadow: shade ? "0 40px 60px -42px rgba(40, 26, 12, 0.6)" : undefined,
    }}
  />
);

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

/* ---- hook: the task, over the scribe ---------------------------------------------- */
function Hook({ frame }: { frame: number }) {
  const slip = slide(frame, 2, LEAVE.hook - 6, -1);
  return (
    <>
      <At p={plane("hook", 330, -60, -300)} edge={false} opacity={fade(frame, 0, 20)}>
        <Photo src={scribe} width={1300} />
      </At>
      <At
        p={plane("hook", -420 + slip.dx, 270)}
        rotate={[0, 0, -1.3]}
        edge={false}
        opacity={slip.opacity}
      >
        <Prompt
          frame={frame}
          text="Translate the booking page into German."
          from={12}
          frames={56}
          send={SEND}
          size={54}
          width={900}
        />
      </At>
    </>
  );
}

/* ---- pages: what a key-based setup writes for one page ----------------------------- */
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

function Pages({ frame }: { frame: number }) {
  const wipe = SHOULDERS - 4;
  const card = slide(frame, arrive("pages") - 20, wipe, -1);
  let glue = 0;
  GLUE.forEach((file, i) => {
    if (frame >= LOADERS + i * 9) glue += file.added;
  });
  return (
    <>
      <At p={plane("pages", -460 + card.dx, -30)} edge={false} opacity={card.opacity}>
        <BookingPage frame={frame} />
      </At>
      {LOCALES.map((file, i) => {
        const piece = slide(frame, COPIES + i * 8, wipe + i * 2, 1);
        return frame >= COPIES + i * 8 ? (
          <At
            key={file.name}
            p={plane("pages", 540 + i * 24 + piece.dx, -270 + i * 26, i * 4)}
            rotate={[0, 0, [2.5, -1.5, 1.8][i] ?? 0]}
            edge={false}
            opacity={piece.opacity}
          >
            <Sheet note name={file.name} badge={<b style={{ color: C.clay }}>+4</b>} width={480}>
              <Code size={18}>{file.code}</Code>
            </Sheet>
          </At>
        ) : null;
      })}
      {GLUE.map((file, i) => {
        const piece = slide(frame, LOADERS + i * 9, wipe + 6 + i * 2, 1);
        return frame >= LOADERS + i * 9 ? (
          <At
            key={file.name}
            p={plane("pages", 520 + i * 22 + piece.dx, 200 + i * 24, 20 + i * 4)}
            rotate={[0, 0, [-2, 1.5, -1, 2.2][i] ?? 0]}
            edge={false}
            opacity={piece.opacity}
          >
            <Sheet
              name={file.name}
              badge={<b style={{ color: C.clay }}>+{file.added}</b>}
              width={500}
            >
              <Code size={19}>{file.code}</Code>
            </Sheet>
          </At>
        ) : null;
      })}
      {frame >= LOADERS ? (
        <At
          p={plane("pages", -460 + card.dx, -400)}
          edge={false}
          opacity={fade(frame, LOADERS) * card.opacity}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <Inscription size={150} color={C.clay} style={{ letterSpacing: 0, lineHeight: 0.9 }}>
              {glue}
            </Inscription>
            <Sans size={44}>lines of glue code</Sans>
          </div>
        </At>
      ) : null}
      {frame >= LOT ? (
        <At
          p={plane("pages", -460 + card.dx, 320)}
          edge={false}
          opacity={fade(frame, LOT, 8) * card.opacity}
        >
          <Tag size={38} label="For one page">
            8 files changed · +169 −4
          </Tag>
        </At>
      ) : null}
    </>
  );
}

/* ---- reveal: no keys, the sentence, beside the hands that seal a tablet ------------- */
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
  const named = fade(frame, PALAMEDES - 4, 16);
  return (
    <>
      <At p={plane("reveal", 0, -255)} edge={false} opacity={named} scale={1.06 - 0.06 * named}>
        <Lockup height={92} />
      </At>
      <At p={plane("reveal", 0, 30)} rotate={[0, 0, -0.4]} edge={false}>
        <Tablet padding="40px 52px 44px" frame={22} style={{ width: 1040 }}>
          <Code size={38} style={{ lineHeight: 1.55 }}>
            {lines.map((line, i) => (
              <span key={OLD_LINES[i]} style={{ display: "block", minHeight: "1.55em" }}>
                {marked(line)}
              </span>
            ))}
          </Code>
        </Tablet>
      </At>
      <At p={plane("reveal", 0, 320)} edge={false} opacity={fade(frame, arrive("reveal") - 4)}>
        <Tag size={34}>
          <span style={{ display: "grid" }}>
            <span style={{ gridArea: "1 / 1", opacity: 1 - settled }}>
              8 files changed · +169 −4
            </span>
            <span style={{ gridArea: "1 / 1", opacity: settled }}>
              1 source file changed · +4 −4
            </span>
          </span>
        </Tag>
      </At>
    </>
  );
}

/* ---- wired: the libraries in front, the frameworks around them behind --------------- */
const LIBRARIES = ROWS[0]?.flatMap((group) => group.marks) ?? [];
const HOSTED = ROWS[1]?.flatMap((group) => group.marks) ?? [];
const LIB_ORDER = ["react", "vue", "svelte", "solid"];

function Wired({ frame }: { frame: number }) {
  const rise = (from: number) => {
    const t = fade(frame, from, 16);
    return { y: (1 - t) * 60, opacity: t };
  };
  return (
    <>
      {HOSTED.map((mark, i) => {
        const m = rise(HOSTS + (HOSTED.length - 1 - i) * 4);
        return (
          <At
            key={mark.id}
            p={plane("wired", HOST_X[i] ?? 0, -330 + m.y, -700)}
            edge={false}
            opacity={m.opacity}
          >
            <Plate {...mark} size={200} color={C.ink} label="transparent" />
          </At>
        );
      })}
      {LIBRARIES.map((mark) => {
        const i = LIB_ORDER.indexOf(mark.id);
        const m = rise((LIB[mark.id] ?? HOSTS) - 3);
        return (
          <At
            key={mark.id}
            p={plane("wired", LIB_X[i] ?? 0, 130 + m.y)}
            edge={false}
            opacity={m.opacity}
          >
            <Plate {...mark} size={200} color={C.ink} label="transparent" />
          </At>
        );
      })}
    </>
  );
}

/* ---- check: the agent hears about it right away; master and pupil over one tablet ---- */
const WRONG = "<p><Trans>{total}</Trans></p>";
const RIGHT = "<p><Trans>Total: {total}</Trans></p>";

function Check({ frame }: { frame: number }) {
  const start = arrive("check");
  const fixed = snap(frame, FIX, 12);
  const flag = snap(frame, FLAG, 6) * (1 - snap(frame, FIX, 6));
  const typed =
    fixed > 0 ? scramble(WRONG, RIGHT, fixed, frame, 3) : typedAt(WRONG, frame, start + 2, 16);
  const char = 34 * 0.602;
  const found = slide(frame, FLAG - 2, FIX, 1);
  const clean = slide(frame, CLEAN - 6, undefined, 1);
  return (
    <>
      <At p={plane("check", -540, -30, -300)} edge={false}>
        <Photo src={review} width={1000} />
      </At>
      <At p={plane("check", 300, 160)} rotate={[0, 0, 0.6]} edge={false}>
        <Tablet padding="44px 46px" frame={20} style={{ width: 920, position: "relative" }}>
          <Code size={34}>{typed || " "}</Code>
          <svg
            width={7 * char}
            height={20}
            viewBox={`0 0 ${7 * char} 20`}
            style={{ position: "absolute", left: 46 + 10 * char, top: 44 + 46, opacity: flag }}
          >
            <path
              d={`M0 10 ${Array.from({ length: 14 }, (_, i) => `Q ${(i + 0.5) * (char / 2)} ${i % 2 ? 18 : 2} ${(i + 1) * (char / 2)} 10`).join(" ")}`}
              fill="none"
              stroke={C.clayLight}
              strokeWidth={3.5}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - flag}
            />
          </svg>
        </Tablet>
      </At>
      {frame >= FLAG - 2 && frame < FIX + 20 ? (
        <At
          p={plane("check", 470 + found.dx, -190, 60)}
          rotate={[0, 0, 2]}
          edge={false}
          opacity={found.opacity}
        >
          <Sheet note width={520} style={{ padding: "22px 28px 24px" }}>
            <Label>pmds lint</Label>
            <Sans size={28} style={{ lineHeight: 1.35 }}>
              This message contains placeholders but no translatable text.
            </Sans>
          </Sheet>
        </At>
      ) : null}
      {frame >= CLEAN - 6 ? (
        <At
          p={plane("check", 470 + clean.dx, -190, 60)}
          rotate={[0, 0, -1.4]}
          edge={false}
          opacity={clean.opacity}
        >
          <Sheet note width={520} style={{ padding: "22px 28px 24px" }}>
            <Label>pmds lint</Label>
            <Sans size={34} weight={500} color={C.green}>
              ✓ No findings.
            </Sans>
          </Sheet>
        </At>
      ) : null}
    </>
  );
}

/* ---- fast: a clock that runs at real speed, and nothing else ---------------------------- */
const JOB = BENCH_REALISTIC.rows
  .filter((row) => row.accent || row.sameScope)
  .sort((a, b) => a.medianMs - b.medianMs);
const OURS = JOB.find((row) => row.accent);
const OTHERS = JOB.filter((row) => !row.accent);
const MEASURED = new Date(`${BENCH_META.generated}T00:00:00Z`).toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function Fast({ frame }: { frame: number }) {
  const elapsed = Math.max(0, ((frame - RACE) / 30) * 1000);
  const ours = OURS ? fade(frame, RACE + (OURS.medianMs / 1000) * 30, 8) : 0;
  const shown = fade(frame, arrive("fast") - 10);
  const running = Math.min(elapsed, Math.max(...OTHERS.map((row) => row.medianMs)));
  return (
    <>
      <At p={plane("fast", 0, -410)} edge={false} opacity={shown}>
        <Label size={30}>1,500 files · extract and update the catalogs · in real time</Label>
      </At>
      <At p={plane("fast", 0, -120)} edge={false} opacity={shown}>
        <div style={{ width: 2, height: 300, background: C.hair }} />
      </At>
      <At p={plane("fast", -470, -130)} edge={false} opacity={ours} scale={1.08 - 0.08 * ours}>
        <div style={{ display: "grid", justifyItems: "center" }}>
          <Label size={30}>Palamedes</Label>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <Digits
              text={OURS ? String(Math.round(OURS.medianMs)) : ""}
              size={250}
              color={C.clay}
            />
            <Sans size={72} color={C.clay}>
              ms
            </Sans>
          </div>
        </div>
      </At>
      <At p={plane("fast", 470, -130)} edge={false} opacity={shown}>
        <div style={{ display: "grid", justifyItems: "center" }}>
          <Label size={30} color={C.inkSoft}>
            The other four tools
          </Label>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <Digits text={(running / 1000).toFixed(1)} size={150} color={C.inkSoft} />
            <Sans size={50} color={C.inkSoft}>
              s
            </Sans>
          </div>
          <div style={{ display: "flex", gap: 26, marginTop: 22, whiteSpace: "nowrap" }}>
            {OTHERS.map((row) => (
              <span
                key={row.tool}
                style={{
                  fontFamily: FONT.mono,
                  fontSize: 30,
                  color: elapsed >= row.medianMs ? C.ink : "rgba(68, 81, 90, 0.35)",
                }}
              >
                {elapsed >= row.medianMs ? displayBenchmarkTime(row.medianMs) : "…"}
              </span>
            ))}
          </div>
        </div>
      </At>
      <At p={plane("fast", 0, 250)} edge={false} opacity={fade(frame, CLAIM, 10)}>
        <div style={{ textAlign: "center", whiteSpace: "nowrap" }}>
          <Sans size={52} weight={600}>
            They take {displayFactorRange(...CATALOG_UPDATE_KEYS)} as long.
          </Sans>
          <Sans size={30} color={C.inkSoft} style={{ marginTop: 12 }}>
            Median of {BENCH_META.runs} runs, GitHub-hosted runner, {MEASURED}.
          </Sans>
        </div>
      </At>
    </>
  );
}

/* ---- skill: handed on, beside the pupil at the tablet ----------------------------------- */
const INSTALL = "$ npx skills add sebastian-software/palamedes --skill palamedes";

function Skill({ frame }: { frame: number }) {
  const start = arrive("skill");
  const ask = slide(frame, ASK - 10, LEAVE.skill - 4, 1);
  return (
    <>
      <At
        p={plane("skill", 0, -330)}
        rotate={[0, 0, -0.5]}
        edge={false}
        opacity={fade(frame, start - 12)}
      >
        <Tablet padding="28px 36px" frame={20}>
          <Code size={28}>
            {typedAt(INSTALL, frame, start - 4, 26)}
            {frame < ASK ? <Caret frame={frame} size={28} color={C.clayLight} /> : null}
          </Code>
        </Tablet>
      </At>
      <At p={plane("skill", -470, 140, -300)} edge={false}>
        <Photo src={apprentice} width={900} />
      </At>
      <At
        p={plane("skill", 370 + ask.dx, 200, 60)}
        rotate={[0, 0, 1]}
        edge={false}
        opacity={ask.opacity}
      >
        <Prompt
          frame={frame}
          text="Use the Palamedes skill to set up translations in this app."
          from={ASK}
          frames={40}
          send={ASK_SEND}
          size={40}
          width={760}
        />
      </At>
    </>
  );
}

/* ---- the end: the crossing, and the claim the cord underlines --------------------------- */
function Claim({ frame }: { frame: number }) {
  const start = arrive("end");
  return (
    <>
      <At p={plane("end", 0, -150, -300)} edge={false}>
        <Photo src={crossing} width={1700} />
      </At>
      <At p={plane("end", 0, 268)} edge={false} opacity={fade(frame, start - 6, 18)}>
        <Inscription size={86}>
          JUST WRITE <span style={{ color: C.clay }}>THE SENTENCE.</span>
        </Inscription>
      </At>
      <At p={plane("end", 0, 430)} edge={false} opacity={fade(frame, at(WORDS.name) - 8)}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Lockup height={62} />
          <span
            style={{
              opacity: fade(frame, at(WORDS.version) - 6),
              padding: "4px 12px",
              border: `2px solid ${C.clayLine}`,
              borderRadius: 999,
              fontFamily: FONT.mono,
              fontSize: 20,
              fontWeight: 700,
              color: C.clay,
            }}
          >
            {RELEASE}
          </span>
          <span
            style={{
              opacity: fade(frame, at(WORDS.domain) - 4),
              fontFamily: FONT.mono,
              fontSize: 32,
              color: C.ink,
              marginLeft: 18,
            }}
          >
            palamedes.dev
          </span>
        </div>
      </At>
    </>
  );
}

function Makers({ frame }: { frame: number }) {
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
      <At p={add(plane("makers"), [0, -230, 0])} edge={false} opacity={fade(frame, MAKERS + 4)}>
        <Sans size={28} color={C.inkSoft} style={{ textAlign: "center", width: 1100 }}>
          Palamedes is built and maintained by Sebastian Software. For help fitting it into your
          application, ask Sebastian Consulting.
        </Sans>
      </At>
      <At p={add(plane("makers"), [-415, 40, 0])} edge={false} opacity={fade(frame, MAKERS + 12)}>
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
      <At p={add(plane("makers"), [280, 40, 0])} edge={false} opacity={fade(frame, MAKERS + 20)}>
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
