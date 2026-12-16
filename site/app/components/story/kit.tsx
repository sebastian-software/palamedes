import { useRef, type ReactNode } from "ardo/react";
import { Bubble, StationLabel, Term } from "kerameikos/ui";

import * as css from "./kit.css";
import { useReached } from "./motion";

const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(" ");

export type Yarn = "linen" | "light";

/** A straight run of yarn. The shader and the drawing with the scroll find it by its class. */
export function Run({
  className,
  yarn,
  start,
}: {
  className?: string;
  yarn?: Yarn;
  /** The first run of the page; the shader begins to draw here. */
  start?: boolean;
}) {
  return (
    <span
      className={cx("rail", css.run, className)}
      data-yarn={yarn}
      data-thread-start={start ? "" : undefined}
      aria-hidden="true"
    >
      <i />
    </span>
  );
}

export interface BridgeCurve {
  /** In a box of 100 by 100 that spans the page measure and the bridge's height. */
  d: string;
  yarn?: Yarn;
}

/** The way from one section to the next: one or two curves, and a hand-over sentence. */
export function Bridge({
  curves,
  children,
  runs,
  tall,
  className,
}: {
  curves: BridgeCurve[];
  children?: ReactNode;
  /** What runs down the margin on narrow screens, where more than one yarn does. */
  runs?: ReactNode;
  tall?: boolean;
  className?: string;
}) {
  return (
    <div className={cx(css.bridge, tall && css.bridgeTall, className)}>
      {runs ? <span className={css.bridgeRuns}>{runs}</span> : <Run className={css.bridgeRun} />}
      <span className={cx("bridge__draw", css.bridgeDraw)} aria-hidden="true">
        {curves.map((line) => (
          <svg
            key={line.d}
            className={cx("bridge__line", css.bridgeLine)}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <path d={line.d} data-yarn={line.yarn} vectorEffect="non-scaling-stroke" />
          </svg>
        ))}
      </span>
      {children ? <p className={css.say}>{children}</p> : null}
    </div>
  );
}

/** The curve between two places of the yarn, in percent of the page measure. */
export const curve = (from: number, to: number) =>
  from === to ? `M${from},0 L${to},100` : `M${from},0 C${from},40 ${to},14 ${to},60 L${to},100`;

const NUMERALS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

/** The family's station label, docked on the yarn; it fills when the yarn gets there. */
export function Stop({
  number,
  name,
  tone,
  onLine,
}: {
  number: number;
  name: string;
  tone?: "clay" | "light";
  /** The yarn runs across behind the label instead of down past the text. */
  onLine?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const reached = useReached(box);
  return (
    <div ref={box}>
      <StationLabel
        numeral={NUMERALS[number]}
        name={name}
        spoken={`Stop ${number}: `}
        dock={onLine ? css.dock : `calc(-1 * ${css.gap})`}
        tone={tone}
        reached={reached}
        data-stop=""
      />
    </div>
  );
}

const TOKENS =
  /(\/\/[^\n]*|#[^\n{]*$|<!--.*?-->)|("[^"\n]*"|'[^'\n]*')|\b(import|from|export|default|const|let|async|await|return|function|type|satisfies)\b/gmu;

/** Code as the home page's tablets set it: comments and keywords dimmed, strings in green. */
export function paint(source: string, mark?: string): ReactNode[] {
  const out: ReactNode[] = [];
  const plain = (text: string, key: string) => {
    const at = mark ? text.indexOf(mark) : -1;
    if (!mark || at < 0) {
      out.push(text);
      return;
    }
    out.push(
      text.slice(0, at),
      <span key={key} className={css.marked}>
        {mark}
      </span>,
      text.slice(at + mark.length),
    );
  };
  let last = 0;
  for (const match of source.matchAll(TOKENS)) {
    plain(source.slice(last, match.index), `m${last}`);
    out.push(
      <span
        key={match.index}
        className={match[2] ? (mark && match[2].includes(mark) ? css.marked : css.str) : css.dim}
      >
        {match[0]}
      </span>,
    );
    last = match.index + match[0].length;
  }
  plain(source.slice(last), `m${last}`);
  return out;
}

export interface CodeFile {
  /** The file's path, shown over the tablet. */
  name: string;
  /** What the reader looks at: "what you write". */
  about?: string;
  code: string;
  /** The message in the code, set off from the rest. */
  mark?: string;
}

function FileName({ file }: { file: Pick<CodeFile, "name" | "about"> }) {
  return (
    <>
      <code>{file.name}</code>
      {file.about ? ` — ${file.about}` : null}
    </>
  );
}

/** A wax tablet in its wooden frame: code and commands. */
export function Tablet({
  file,
  children,
  className,
  bare,
  wrap,
}: {
  /** Without a caption, where a label beside it already names the code. */
  bare?: boolean;
  /** Long lines wrap instead of scrolling, as for generated code on one line. */
  wrap?: boolean;
  file?: CodeFile;
  /** A caption in place of the file's name. */
  children?: ReactNode;
  className?: string;
}) {
  if (!file) return null;
  return (
    <figure className={cx(css.tablet, className)} data-covers="" data-arrive="">
      {bare ? null : (
        <figcaption className={css.caption}>{children ?? <FileName file={file} />}</figcaption>
      )}
      <pre
        className={wrap ? `${css.tabletCode} ${css.tabletWrap}` : css.tabletCode}
        tabIndex={0}
        aria-label={file.name}
      >
        <code>{paint(file.code, file.mark)}</code>
      </pre>
    </figure>
  );
}

/** Long commands continue on the next line, as a shell takes them. */
function wrapCommand(command: string): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of command.split(" ")) {
    if (line && `${line} ${word}`.length > 54) {
      out.push(`${out.length ? "    " : ""}${line} \\`);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  out.push(`${out.length ? "    " : ""}${line}`);
  return out;
}

/** Commands on a tablet, one prompt each; a backslash continues a line. */
export function Commands({
  lines,
  caption,
  className,
}: {
  lines: string[];
  caption: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cx(css.tablet, className)} data-covers="" data-arrive="">
      <figcaption className={css.caption}>{caption}</figcaption>
      <pre className={css.tabletCode} tabIndex={0}>
        <code>
          {lines.flatMap(wrapCommand).map((line, index, all) => (
            <span key={line}>
              {line.startsWith("    ") ? null : <span className={css.dim}>$ </span>}
              {line}
              {index < all.length - 1 ? "\n" : null}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}

/** A sheet of paper with a file on it, such as a catalog. Lines that start with + are new. */
export function Sheet({
  file,
  caption,
  className,
}: {
  file: CodeFile;
  caption?: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cx(css.sheet, className)} data-covers="" data-arrive="">
      <figcaption className={css.caption}>{caption ?? <FileName file={file} />}</figcaption>
      <pre className={css.sheetCode} tabIndex={0}>
        <code>
          {file.code.split("\n").map((line, index, all) => {
            if (line.startsWith("+")) {
              return (
                <span key={line} className={css.added}>
                  {line}
                </span>
              );
            }
            // In a diff the untouched lines stand one column in, as Git prints them.
            const indent = file.code.includes("\n+") ? " " : "";
            const next = all[index + 1];
            return `${indent}${line}${next === undefined || next.startsWith("+") ? "" : "\n"}`;
          })}
        </code>
      </pre>
    </figure>
  );
}

const CODE_WORDS =
  /(@[\w-]+\/[\w./-]*\w|\b[\w$]+(?:\.[\w$]+)*\((?:"[^"]*")?\)|\bpmds \w+(?: --\w+)?|(?<!\w)\.(?:po|vue|svelte|output)\b|\b[\w./-]+\.(?:yaml|tsx?|mjs)\b)/u;

/** Running text from the data modules, with the code it names set as code. */
export function prose(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const [n, piece] of text.split(/`([^`]+)`/u).entries()) {
    // Every second piece stood between backticks; the rest may still name code.
    const parts = n % 2 === 1 ? ["", piece] : piece.split(CODE_WORDS);
    for (const [i, part] of parts.entries()) {
      out.push(i % 2 === 1 ? <code key={at}>{part}</code> : part);
      at += part.length + 1;
    }
  }
  return out;
}

/** Short questions whose answers open beside them, as at the end of the home page. */
export function Questions({ id, items }: { id: string; items: { q: string; a: string }[] }) {
  return (
    <>
      <ul className={css.questions} data-faq-list>
        {items.map((item, index) => (
          <li key={item.q}>
            <Term
              bubble={`${id}-${index + 1}`}
              className={css.question}
              data-analytics-id={`question-${id}-${index + 1}`}
            >
              {item.q}
            </Term>
          </li>
        ))}
      </ul>
      {items.map((item, index) => (
        <Bubble key={item.q} id={`${id}-${index + 1}`} title={item.q}>
          <p>{prose(item.a)}</p>
        </Bubble>
      ))}
    </>
  );
}
