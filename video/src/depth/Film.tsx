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
import apprentice from "../../../site/public/storyline/lehrling-1100.jpg";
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
  // Remix is both a framework and its own UI library, so it joins the libraries' row.
  // Its cue and the frameworks' follow the proposed line WIRING_LINE, estimated until recorded.
  remix: at(31.75),
};
const HOSTS = at(32.55);
const WIRING_LINE =
  "The wiring is already built, for React, Vue, Svelte, Solid, Remix, and the frameworks around them.";
const FLAG = at(WORDS.hears);
const FIX = at(WORDS.notUsers) - 6;
/*
 * The speed scene follows a proposed new line (FAST_LINE below), not yet recorded. Its
 * cues are estimates and move to the take's word timings once it is recorded.
 */
const FAST_LINE = {
  at: 40.8,
  text: "Fifteen hundred files. Coffee break? Not with Palamedes: done in a tenth of a second. Others take four to a hundred times as long.",
};
const COFFEE = at(42.1);
const NOT = at(43.3);
const OTHERS_CUE = at(46.6);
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
  wired: at(34),
  check: at(39.5),
  fast: at(50.3),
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
const WIDE: Partial<Record<Scene, number>> = { wired: 1.2 };
const SHOTS: readonly Shot[] = SCENE.flatMap((scene) => [
  { f: arrive(scene), at: plane(scene), dist: 1470 * (WIDE[scene] ?? 1) },
  { f: leave(scene), at: plane(scene), dist: 1400 * (WIDE[scene] ?? 1) },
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
  // A wire is drawn once its slip has come to rest, so nothing already drawn moves.
  return [
    ...LOCALES.map((_, i) => wire(COPIES + i * 8 + 16, [320 + i * 24, -270 + i * 26, z - 5])),
    ...GLUE.map((_, i) => wire(LOADERS + i * 9 + 16, [290 + i * 22, 200 + i * 24, z + 15])),
  ];
}

/**
 * The wiring is already built: the UI libraries in a row, Remix among them since it brings
 * its own component runtime, and the frameworks smaller below, evenly spaced, without lines.
 */
const TOP = -190;
const BOTTOM = 250;
const SPAN = 880;
const LIB_ORDER = ["react", "vue", "svelte", "solid", "remix"];
const HOST_ORDER = ["nextjs", "react-router", "waku", "tanstack", "nuxt", "sveltekit"];
const spread = (order: readonly string[]) =>
  Object.fromEntries(
    order.map((id, i) => [id, -SPAN + (2 * SPAN * i) / Math.max(1, order.length - 1)]),
  );
const LIB_AT: Record<string, number> = spread(LIB_ORDER);
const HOST_AT: Record<string, number> = spread(HOST_ORDER);
const hostCue = (i: number) => HOSTS + i * 3;

/** And at the end it underlines the sentence. */
function endCord(frame: number): Cord {
  const z = Z.end;
  return {
    width: 5,
    alpha: presence("end", frame),
    knots: [
      { p: [-1250, 300, z + 250], f: arrive("end") - 4 },
      { p: [-880, 92, z], f: arrive("end") + 8 },
      { p: [880, 92, z], f: arrive("end") + 34 },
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
        cords={[taskCord(frame), ...wireCords(frame), endCord(frame)]}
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

/**
 * A box keeps the size of its finished text while that text is typed in: the ghost
 * holds the place, invisible, and the typed text lies over it in the same cell.
 */
function Steady({ ghost, children }: { ghost: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: "grid" }}>
      <div aria-hidden style={{ gridArea: "1 / 1", visibility: "hidden" }}>
        {ghost}
      </div>
      <div style={{ gridArea: "1 / 1" }}>{children}</div>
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
            <Sheet note name={file.name} width={480}>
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
            <Sheet name={file.name} width={500}>
              <Code size={19}>{file.code}</Code>
            </Sheet>
          </At>
        ) : null;
      })}
      {frame >= LOADERS ? (
        <At
          p={plane("pages", -400 + card.dx, -400)}
          edge={false}
          opacity={fade(frame, LOADERS + 18) * card.opacity}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
            <Inscription size={80} color={C.clay} style={{ lineHeight: 0.9 }}>
              HUNDREDS
            </Inscription>
            <Sans size={38}>of lines of glue code</Sans>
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
            8 files changed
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

/** The tablet's lines; each keeps a line's height even while it is empty. */
const codeLines = (lines: readonly string[]) => (
  <Code size={38} style={{ lineHeight: 1.55 }}>
    {lines.map((line, i) => (
      <span key={OLD_LINES[i]} style={{ display: "block", minHeight: "1.55em" }}>
        {marked(line)}
      </span>
    ))}
  </Code>
);

function Reveal({ frame }: { frame: number }) {
  // Only the key call between the tags is erased and rewritten; the tags stay put.
  const lines = OLD_LINES.map((old, i) => {
    const open = old.indexOf("{");
    const close = old.lastIndexOf("}") + 1;
    const head = old.slice(0, open);
    const tail = old.slice(close);
    const key = old.slice(open, close);
    const next = (NEW_LINES[i] ?? "").slice(head.length, -tail.length);
    const kept = Math.round(
      interpolate(frame, [ERASE + i * 3, ERASE + 22 + i * 3], [key.length, 0], clamp),
    );
    const from = WRITE + i * 5;
    const middle = frame < from ? key.slice(0, kept) : typedAt(next, frame, from, 18);
    return head + middle + tail;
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
          <Steady
            ghost={
              <div style={{ display: "grid" }}>
                <div style={{ gridArea: "1 / 1" }}>{codeLines(OLD_LINES)}</div>
                <div style={{ gridArea: "1 / 1" }}>{codeLines(NEW_LINES)}</div>
              </div>
            }
          >
            {codeLines(lines)}
          </Steady>
        </Tablet>
      </At>
      <At p={plane("reveal", 0, 320)} edge={false} opacity={fade(frame, arrive("reveal") - 4)}>
        <Tag size={34}>
          <span style={{ display: "grid" }}>
            <span style={{ gridArea: "1 / 1", opacity: 1 - settled }}>8 files changed</span>
            <span style={{ gridArea: "1 / 1", opacity: settled }}>1 source file changed</span>
          </span>
        </Tag>
      </At>
    </>
  );
}

/* ---- wired: the libraries on top, the frameworks smaller below them ------------------- */
const MARKS = ROWS.flatMap((row) => row.flatMap((group) => group.marks));
const pick = (order: readonly string[]) =>
  order.flatMap((id) => MARKS.filter((mark) => mark.id === id));
const LIBRARIES = pick(LIB_ORDER);
const HOSTED = pick(HOST_ORDER);

function Wired({ frame }: { frame: number }) {
  return (
    <>
      {LIBRARIES.map((mark) => {
        const t = fade(frame, (LIB[mark.id] ?? HOSTS) - 3, 14);
        return (
          <At
            key={mark.id}
            p={plane("wired", LIB_AT[mark.id] ?? 0, TOP + (1 - t) * 40)}
            edge={false}
            opacity={t}
          >
            <Plate {...mark} size={190} color={C.ink} label="transparent" />
          </At>
        );
      })}
      {HOSTED.map((mark, i) => {
        const t = fade(frame, hostCue(i) - 2, 12);
        return (
          <At
            key={mark.id}
            p={plane("wired", HOST_AT[mark.id] ?? 0, BOTTOM - (1 - t) * 30)}
            edge={false}
            opacity={t}
          >
            {/* Room for a two-line name, so every icon in the row sits on one line. */}
            <div style={{ height: 210, display: "grid", alignContent: "start" }}>
              <Plate {...mark} size={112} color={C.ink} label="transparent" />
            </div>
          </At>
        );
      })}
    </>
  );
}

/* ---- check: checked while the agent works, beside the master who watches the pupil ---- */
const CHECKS = [
  { tool: "pmds lint", what: "how each message is written" },
  { tool: "pmds audit", what: "missing or stale translations" },
  { tool: "the build", what: "the syntax of every message" },
] as const;

function Check({ frame }: { frame: number }) {
  const start = arrive("check");
  return (
    <>
      <At p={plane("check", -470, 0, -300)} edge={false}>
        <Photo src={apprentice} width={1060} />
      </At>
      <At
        p={plane("check", 470, 10, 60)}
        rotate={[0, 0, 1.2]}
        edge={false}
        opacity={fade(frame, start - 8)}
      >
        <Sheet note width={660} style={{ padding: "30px 38px 34px" }}>
          <Label>Checked while the agent works</Label>
          <div style={{ display: "grid", gap: 22, marginTop: 8 }}>
            {CHECKS.map((check, i) => {
              const seen = fade(frame, start + 6 + i * 6, 10);
              // The first check catches the agent's mistake; the fix turns it green.
              const wrong = i === 0 && frame >= FLAG - 6 && frame < FIX;
              const passed = i === 0 ? frame >= FIX : frame >= start + 16 + i * 8;
              const mark = wrong ? "✗" : passed ? "✓" : "·";
              const tone = wrong ? C.clay : passed ? C.green : C.inkSoft;
              return (
                <div
                  key={check.tool}
                  style={{ display: "flex", gap: 20, alignItems: "baseline", opacity: seen }}
                >
                  <span
                    style={{
                      width: 40,
                      fontFamily: FONT.sans,
                      fontSize: 38,
                      fontWeight: 600,
                      color: tone,
                      textAlign: "center",
                    }}
                  >
                    {mark}
                  </span>
                  <div>
                    <Sans size={30} weight={600} style={{ fontFamily: FONT.mono }}>
                      {check.tool}
                    </Sans>
                    <Sans size={28} color={wrong ? C.clay : C.inkSoft}>
                      {wrong ? "found a problem; the agent fixes it" : check.what}
                    </Sans>
                  </div>
                </div>
              );
            })}
          </div>
        </Sheet>
      </At>
    </>
  );
}

/* ---- fast: a big app, a coffee break that never comes, and the clocks ------------------- */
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

/** A clock face: seconds with two decimals, in fixed-width digits. */
function Clock({ ms, color, size = 170 }: { ms: number; color: string; size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: size * 0.08 }}>
      <Digits text={(ms / 1000).toFixed(2)} size={size} color={color} />
      <Sans size={size * 0.33} color={color}>
        s
      </Sans>
    </div>
  );
}

/** A kylix, the potters' drinking cup, for the coffee break; the steam rises while it waits. */
function Kylix({ frame, from }: { frame: number; from: number }) {
  const t = Math.max(0, frame - from);
  return (
    <svg width={260} height={300} viewBox="0 0 260 300" style={{ overflow: "visible" }}>
      {[0, 1, 2].map((k) => {
        const rise = ((t * 0.9 + k * 22) % 66) / 66;
        const x = 98 + k * 32;
        return (
          <path
            key={`steam-${k}`}
            d={`M${x} 150 c -14 -18, 14 -30, 0 -48 c -14 -18, 14 -30, 0 -48`}
            fill="none"
            stroke={C.inkSoft}
            strokeWidth={5}
            strokeLinecap="round"
            opacity={Math.sin(rise * Math.PI) * 0.55 * fade(frame, from + 4, 20)}
            transform={`translate(0 ${-rise * 40})`}
          />
        );
      })}
      <path d="M26 168 C 26 236, 234 236, 234 168 Z" fill={C.clay} stroke={C.wax} strokeWidth={3} />
      <path d="M44 190 C 80 214, 180 214, 216 190" fill="none" stroke={C.wax} strokeWidth={9} />
      <path d="M26 176 C 0 172, 0 196, 30 196" fill="none" stroke={C.clay} strokeWidth={8} />
      <path d="M234 176 C 260 172, 260 196, 230 196" fill="none" stroke={C.clay} strokeWidth={8} />
      <rect x={120} y={218} width={20} height={34} fill={C.clay} />
      <ellipse cx={130} cy={256} rx={44} ry={9} fill={C.clay} stroke={C.wax} strokeWidth={3} />
      <ellipse cx={130} cy={168} rx={104} ry={9} fill={C.wax} opacity={0.85} />
    </svg>
  );
}

/** Eleven pages of one big app, stacked into the depth. */
const STACK = Array.from({ length: 11 }, (_, k) => ({ id: `page-${k}`, k }));
const PAGE_LINES = [0.9, 0.62, 0.78, 0.5, 0.84, 0.7, 0.42, 0.66, 0.8, 0.56].map((w, line) => ({
  id: `line-${line}`,
  w,
  accent: line % 4 === 0,
}));

function Fast({ frame }: { frame: number }) {
  const elapsed = Math.max(0, ((frame - COFFEE) / 30) * 1000);
  const ours = OURS?.medianMs ?? 0;
  const waiting = OTHERS.filter((row) => row.medianMs >= 1000);
  const quick = OTHERS.filter((row) => row.medianMs < 1000);
  const start = arrive("fast");
  // The big number first; at "Coffee break?" it moves up into the heading and the clocks start.
  const lift = interpolate(frame, [COFFEE - 10, COFFEE + 8], [0, 1], {
    ...clamp,
    easing: (x) => 1 - (1 - x) ** 3,
  });
  const stack = slide(frame, start - 14, COFFEE - 12, -1);
  const clocks = fade(frame, COFFEE - 4, 12);
  return (
    <>
      {STACK.map((page) => (
        <At
          key={page.id}
          p={plane("fast", 600 - page.k * 30 + stack.dx, -10 + page.k * 22, -620 + page.k * 56)}
          rotate={[0, 0, (page.k % 3) - 1]}
          edge={false}
          opacity={stack.opacity * fade(frame, start - 16 + page.k * 2, 10)}
        >
          <Sheet width={430} style={{ height: 520, padding: "34px 36px" }}>
            {PAGE_LINES.map((line) => (
              <div
                key={line.id}
                style={{
                  width: `${line.w * 100}%`,
                  height: 10,
                  marginBottom: 30,
                  background: line.accent ? C.clayLine : C.hair,
                  opacity: line.accent ? 0.55 : 0.9,
                }}
              />
            ))}
          </Sheet>
        </At>
      ))}
      <At
        p={plane("fast", -420 * (1 - lift), -20 - lift * 370, 80)}
        edge={false}
        opacity={fade(frame, start - 10)}
      >
        <div
          style={{
            display: "grid",
            justifyItems: lift < 0.5 ? "start" : "center",
            scale: String(1 - lift * 0.5),
            transformOrigin: "center",
          }}
        >
          <Label size={34}>A big app</Label>
          <Inscription size={260} color={C.clay} style={{ lineHeight: 0.95 }}>
            1,500
          </Inscription>
          <Sans size={64}>source files</Sans>
        </div>
      </At>
      <At p={plane("fast", -560, -60)} edge={false} opacity={clocks}>
        <div style={{ display: "grid", justifyItems: "center", width: 620 }}>
          <Label size={30}>Palamedes</Label>
          <Clock ms={Math.min(elapsed, ours)} color={C.clay} />
          <div style={{ minHeight: 56, marginTop: 14, opacity: fade(frame, NOT, 8) }}>
            <Tag size={30}>done</Tag>
          </div>
        </div>
      </At>
      <At p={plane("fast", -175, -40)} edge={false} opacity={clocks}>
        <div style={{ width: 2, height: 300, background: C.hair }} />
      </At>
      <At p={plane("fast", 215, -60)} edge={false} opacity={clocks}>
        <div style={{ display: "grid", justifyItems: "center", width: 620 }}>
          <Label size={30} color={C.inkSoft}>
            Other tools
          </Label>
          <Clock ms={elapsed} color={C.ink} />
          <div style={{ display: "flex", gap: 22, minHeight: 56, marginTop: 14 }}>
            {waiting.map((row) => {
              const finished = elapsed >= row.medianMs;
              return (
                <Sans
                  key={row.tool}
                  size={26}
                  color={finished ? C.inkSoft : C.ink}
                  style={{ whiteSpace: "nowrap", opacity: finished ? 0.75 : 1 }}
                >
                  {finished ? "✓ " : ""}
                  {row.displayName}
                </Sans>
              );
            })}
          </div>
        </div>
      </At>
      <At p={plane("fast", 735, -70)} edge={false} opacity={clocks}>
        <div style={{ display: "grid", justifyItems: "center", gap: 6 }}>
          <Kylix frame={frame} from={COFFEE} />
          <Sans size={28} color={C.inkSoft} style={{ fontStyle: "italic" }}>
            Coffee break?
          </Sans>
        </div>
      </At>
      <At p={plane("fast", 0, 290)} edge={false} opacity={fade(frame, OTHERS_CUE, 10)}>
        <div style={{ textAlign: "center", whiteSpace: "nowrap" }}>
          <Sans size={50} weight={600}>
            Others take {displayFactorRange(...CATALOG_UPDATE_KEYS)} as long.
          </Sans>
          <Sans size={28} color={C.inkSoft} style={{ marginTop: 12 }}>
            {quick.length === 1 ? "A fourth tool, " : ""}
            {quick
              .map((row) => `${row.displayName}, takes ${displayBenchmarkTime(row.medianMs)}`)
              .join("; ")}
            . Extract and update the catalogs, median of {BENCH_META.runs} runs, GitHub-hosted
            runner, {MEASURED}.
          </Sans>
        </div>
      </At>
    </>
  );
}

/** What the agent does: install the skill, then report. */
const AgentWork = ({ install, done }: { install: string; done: boolean }) => (
  <Code size={28} style={{ lineHeight: 1.7 }}>
    <span style={{ color: "#b9a68c" }}>Agent</span>
    {"\n"}
    {install || " "}
    {"\n"}
    {done ? (
      <span style={{ color: "#cdd3a6" }}>✓ Translations set up, the rendered page checked.</span>
    ) : (
      " "
    )}
  </Code>
);

/* ---- try it: ask your agent to set it up -------------------------------------------- */
const INSTALL = "$ npx skills add sebastian-software/palamedes --skill palamedes";
const TRY = at(51.6);
const TRY_SEND = TRY + 30;

function Skill({ frame }: { frame: number }) {
  const ask = slide(frame, TRY - 12, undefined, 1);
  const work = fade(frame, TRY_SEND + 6, 12);
  return (
    <>
      <At
        p={plane("skill", 0, -200 + ask.dx * 0)}
        rotate={[0, 0, -1]}
        edge={false}
        opacity={ask.opacity}
      >
        <Prompt
          frame={frame}
          text="Set up Palamedes in this app."
          from={TRY}
          frames={24}
          send={TRY_SEND}
          size={56}
          width={980}
        />
      </At>
      <At p={plane("skill", 0, 210, -40)} rotate={[0, 0, 0.5]} edge={false} opacity={work}>
        <Tablet padding="30px 40px 34px" frame={20}>
          <Steady ghost={<AgentWork install={INSTALL} done />}>
            <AgentWork
              install={typedAt(INSTALL, frame, TRY_SEND + 12, 22)}
              done={frame >= TRY_SEND + 44}
            />
          </Steady>
        </Tablet>
      </At>
    </>
  );
}

/* ---- the end: the crossing, and the claim the cord underlines --------------------------- */
function Claim({ frame }: { frame: number }) {
  const start = arrive("end");
  return (
    <>
      <At p={plane("end", 0, -300)} edge={false} opacity={fade(frame, at(WORDS.name) - 10, 16)}>
        <Lockup height={110} />
      </At>
      <At p={plane("end", 0, 0)} edge={false} opacity={fade(frame, start - 6, 18)}>
        <Inscription size={100}>
          JUST WRITE <span style={{ color: C.clay }}>THE SENTENCE.</span>
        </Inscription>
      </At>
      <At p={plane("end", 0, 300)} edge={false} opacity={fade(frame, at(WORDS.domain) - 8)}>
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ display: "grid", gap: 12 }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 52, color: C.ink }}>palamedes.dev</span>
            <Sans size={28} color={C.inkSoft}>
              Palamedes {RELEASE} · open source, MIT OR Apache-2.0
            </Sans>
          </div>
          {/* https://palamedes.dev as a QR code, made with segno (see README). */}
          <Img src={staticFile("palamedes-dev-qr.svg")} style={{ width: 170, height: 170 }} />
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
/** The proposed replacement for "Add the skill, and ask for translations." */
const NEXT_TRY = "Want to try it? Ask your agent to set up Palamedes.";

function Script({ frame }: { frame: number }) {
  const t = frame / 30;
  const cues = cueSheet.cues;
  const index = cues.findIndex(
    (cue, i) => t >= cue.at && t < Math.min(cues[i + 1]?.at ?? 70, cue.at + 6.2),
  );
  const line = cues[index];
  const fastLine = t >= FAST_LINE.at && t < 50.5;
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
  if (fastLine) return <div style={style}>{FAST_LINE.text}</div>;
  if (!line || line.text.startsWith("1,500 files")) return null;
  const text = line.text.startsWith("Add the skill")
    ? NEXT_TRY
    : line.text.startsWith("The wiring")
      ? WIRING_LINE
      : line.text;
  return <div style={style}>{text}</div>;
}
