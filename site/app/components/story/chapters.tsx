import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "ardo/react";
import { Sign, surface } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";

import * as css from "./chapters.css";
import { Bridge, curve, Run, Stop } from "./kit";
import * as kit from "./kit.css";
import { useStory } from "./motion";

/*
 * The pages that gather the ways in: one yarn down the left rail, a stop for every chapter,
 * the green chapter at the end. Each page passes its own words; nothing here adds copy.
 */

export interface Action {
  label: string;
  href: string;
}

/** The page's root: it starts the yarn and the arrivals. */
export function ChapterPage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useStory(root);
  return (
    <div ref={root} className={kit.page}>
      {children}
    </div>
  );
}

/** The measure the chapters are laid out in, between the opening and the green close. */
export function Chapters({ children }: { children: ReactNode }) {
  return <div className={kit.measure}>{children}</div>;
}

/** A link styled as the page's main action, or as the quiet one beside it. */
export function ActionLink({ action, quiet }: { action: Action; quiet?: boolean }) {
  return (
    <a className={quiet ? kit.quietButton : kit.button} href={action.href}>
      {action.label}
    </a>
  );
}

export function Actions({ primary, more = [] }: { primary?: Action; more?: Action[] }) {
  return (
    <p className={kit.actions}>
      {primary ? <ActionLink action={primary} /> : null}
      {more.map((action) => (
        <ActionLink key={action.href} action={action} quiet />
      ))}
    </p>
  );
}

/**
 * The opening: the page's name carved in stone, its sentence in the voice face, the lede, and
 * the actions. The yarn starts here, on the left rail.
 */
export function Opening({
  name,
  title,
  lede,
  primary,
  more,
  side,
  children,
}: {
  /** The page's name, carved; it opens the h1. */
  name: string;
  title: ReactNode;
  lede: ReactNode;
  primary?: Action;
  more?: Action[];
  /** What stands right of the text on wide screens. */
  side?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={kit.measure} aria-labelledby="page-title">
      <div className={`${kit.station} ${css.opening}`} data-thread-view="">
        <Run className={css.openingRun} start />
        <div className={side ? css.openingText : `${css.openingText} ${css.openingAlone}`}>
          <h1 id="page-title" className={kit.title} style={{ marginTop: 0 }}>
            <span
              className={kit.titleCarved}
              style={{ "--letters": Math.max(10, name.length) } as CSSProperties}
            >
              {name}
            </span>{" "}
            <span className={kit.titleVoice}>{title}</span>
          </h1>
          <p className={css.openingLede}>{lede}</p>
          {primary || more ? <Actions primary={primary} more={more} /> : null}
          {children ? <div className={css.openingMore}>{children}</div> : null}
        </div>
        {side ? <div className={css.openingSide}>{side}</div> : null}
      </div>
    </section>
  );
}

/** The short way down the rail from one chapter to the next. */
export function Pass({ children }: { children?: ReactNode }) {
  return (
    <Bridge curves={[{ d: curve(6, 6) }]} className={children ? undefined : css.short}>
      {children}
    </Bridge>
  );
}

/**
 * A chapter: a stop on the yarn, its headline and lede, what stands beside them, and what
 * follows in the whole width.
 */
export function Chapter({
  id,
  number,
  name,
  title,
  lede,
  statement,
  side,
  intro,
  children,
}: {
  id?: string;
  number: number;
  name: string;
  /** The headline; a chapter that is one statement has none. */
  title?: ReactNode;
  lede?: ReactNode;
  /** A chapter that is one statement: it stands in the voice face, in place of a headline. */
  statement?: ReactNode;
  side?: ReactNode;
  /** More text under the lede, in the same column. */
  intro?: ReactNode;
  children?: ReactNode;
}) {
  const titleId = `${id ?? `chapter-${number}`}-title`;
  return (
    <section
      className={kit.station}
      id={id}
      data-thread-view=""
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : name}
    >
      <Run className={kit.stationRun} />
      <div className={side ? kit.stationText : css.textAlone}>
        <Stop number={number} name={name} />
        {title ? (
          <h2 id={titleId} className={kit.headline}>
            {title}
          </h2>
        ) : null}
        {statement ? <p className={css.statement}>{statement}</p> : null}
        {lede ? <p className={kit.body}>{lede}</p> : null}
        {intro}
      </div>
      {side ? <div className={kit.stationShow}>{side}</div> : null}
      {children ? <div className={css.full}>{children}</div> : null}
    </section>
  );
}

/** A note on its slip: an aside with a short label and, where it helps, a head. */
export function Note({
  label,
  head,
  level,
  children,
  ...rest
}: {
  label?: string;
  head?: ReactNode;
  /** The head as a heading of this level, where the page's outline needs it. */
  level?: 2 | 3;
  children: ReactNode;
} & Record<`data-${string}`, string>) {
  const Head = level ? (`h${level}` as const) : "p";
  return (
    <aside className={css.note} data-covers="" data-arrive="" {...rest}>
      {label ? <p className={css.label}>{label}</p> : null}
      {head ? <Head className={css.noteHead}>{head}</Head> : null}
      {children}
    </aside>
  );
}

/** A table that scrolls on its own when the page is narrower than its columns. */
export function TableScroll({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className ? `${css.scroll} ${className}` : css.scroll}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

/**
 * The green chapter that ends the page: one sentence, the page's last action, and where to go
 * from here. The yarn's last run ends at the action.
 */
export function Close({
  title,
  lede,
  primary,
  secondary,
  onward,
  onwardHead = "Keep reading",
  children,
}: {
  title: string;
  lede?: string;
  primary: Action;
  secondary?: Action;
  onward?: Action[];
  onwardHead?: string;
  /** What the chapter shows before its actions, in the whole width. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const tie = useRef<HTMLParagraphElement>(null);
  const [end, setEnd] = useState<number>();
  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current || !tie.current) return;
      const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      setEnd(
        tie.current.getBoundingClientRect().top -
          box.current.getBoundingClientRect().top +
          1.45 * root,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const actions = (
    <p ref={tie} className={`${kit.actions} ${css.tie}`}>
      <ActionLink action={primary} />
      {secondary ? <ActionLink action={secondary} quiet /> : null}
    </p>
  );
  return (
    <>
      <div className={kit.measure}>
        <div className={css.beforeGreen} data-thread-view="">
          <Run className={css.beforeGreenRun} />
        </div>
      </div>
      <section
        className={`${surface.forest} ${kit.green}`}
        data-thread-ground=""
        data-thread-shore=""
        aria-labelledby="close-title"
      >
        <div className={kit.measure}>
          <Run className={kit.shoreRun} yarn="light" />
          <div
            ref={box}
            className={css.close}
            data-thread-view=""
            style={end ? ({ "--finish": `${end}px` } as CSSProperties) : undefined}
          >
            <Run className={css.closeRun} yarn="light" />
            <div>
              <h2 id="close-title" className={kit.headline}>
                {title}
              </h2>
              {lede ? <p className={css.closeLede}>{lede}</p> : null}
              {children ? null : actions}
            </div>
            {onward?.length ? (
              <nav className={css.onward} aria-label={onwardHead}>
                <p className={css.onwardHead}>{onwardHead}</p>
                <ul>
                  {onward.map((link) => (
                    <li key={link.href}>
                      <Sign href={link.href} linkAs={SiteLink}>
                        {link.label}
                      </Sign>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
            {children ? (
              <div className={css.closeFull}>
                {children}
                {actions}
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
