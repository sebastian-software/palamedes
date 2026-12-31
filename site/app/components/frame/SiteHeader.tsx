import { useEffect, useRef, type ReactNode, type RefObject } from "ardo/react";
import { ArdoHeaderSearch, ArdoMobileNavigation } from "ardo/ui";
import { useArdoPath } from "ardo/runtime";
import { Header, HeaderVeil, Lockup, type HeaderLanguage } from "kerameikos/ui";
import emblem from "kerameikos/marks/palamedes/mark-on-dark.svg";
import compactEmblem from "kerameikos/marks/palamedes/mark-small-on-dark.svg";

import wordmark from "~/assets/brand/wordmark.svg";
import { PRIMARY_NAVIGATION_LINKS } from "~/data/navigation";
import { REPO } from "~/data/links";

import * as css from "./frame.css";
import { HeaderLink, SiteLink } from "./links";

/**
 * The site launches in English only. The menu names the languages it will
 * carry and marks the other five as not available yet, each in its own
 * language, as the approved draft does.
 */
export const SITE_LANGUAGES: HeaderLanguage[] = [
  { code: "en", label: "English", href: "/", current: true },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "it", label: "Italiano" },
  { code: "el", label: "Ελληνικά" },
];

/** Routes in Ardo's document layout: docs, decisions, blog posts, API reference. */
const DOCUMENT_ROUTE = /^\/(?:docs|decisions|api-reference)(?:\/|$)|^\/blog\/[^/]+/u;

export function isDocumentRoute(pathname: string): boolean {
  return DOCUMENT_ROUTE.test(pathname);
}

/** How far the home page scrolls while its bold island shrinks to the compact one. */
const SHRINK_OVER = 80;
/** The custom property behind `css.open`, without its `var()`. */
const OPEN_PROPERTY = css.open.slice("var(".length, -1);

/**
 * Keeps the home page's island as open as the scroll position says: fully at the top, compact
 * from `SHRINK_OVER` pixels down, and in between by the same share both ways. A reader who asks
 * for reduced motion gets one of the two sizes, switched halfway.
 */
function useOpenIsland(island: RefObject<HTMLDivElement | null>, home: boolean): void {
  useEffect(() => {
    const element = island.current;
    if (!home || !element) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const share = Math.min(Math.max(1 - window.scrollY / SHRINK_OVER, 0), 1);
      const open = still.matches ? Math.round(share) : share;
      element.style.setProperty(OPEN_PROPERTY, String(Math.round(open * 1000) / 1000));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    still.addEventListener("change", update);
    return () => {
      window.removeEventListener("scroll", schedule);
      still.removeEventListener("change", update);
      if (frame) window.cancelAnimationFrame(frame);
      element.style.removeProperty(OPEN_PROPERTY);
    };
  }, [island, home]);
}

interface SiteHeaderProps {
  /** The document sidebar, shown in Ardo's mobile navigation on narrow screens. */
  sidebar: ReactNode;
}

export function SiteHeader({ sidebar }: SiteHeaderProps) {
  const pathname = useArdoPath();
  const home = pathname === "/";
  const documentPage = isDocumentRoute(pathname);
  const island = useRef<HTMLDivElement>(null);
  useOpenIsland(island, home);

  return (
    <>
      <HeaderVeil />
      <div ref={island} className={css.island} data-home={home ? "" : undefined}>
        <div className={css.sheet}>
          <Header
            className={css.header}
            navLabel="Palamedes"
            lockup={
              <Lockup
                size="footer"
                name="Palamedes"
                label="Palamedes, home"
                emblem={home ? emblem : compactEmblem}
                wordmark={wordmark}
                href="/"
                linkAs={SiteLink}
                className={css.lockup}
              />
            }
            links={PRIMARY_NAVIGATION_LINKS.map(({ label, href }) => ({ label, href }))}
            github={{ href: REPO }}
            languages={SITE_LANGUAGES}
            linkAs={HeaderLink}
          />
          {documentPage && (
            <div className={css.docsTools}>
              <ArdoMobileNavigation
                className={css.docsMenu}
                label="Documentation contents"
                trigger={<span className={css.docsMenuTrigger}>Contents</span>}
              >
                {sidebar}
              </ArdoMobileNavigation>
              <div className={css.docsSearch}>
                <ArdoHeaderSearch variant="icon" />
              </div>
            </div>
          )}
        </div>
      </div>
      {home && <div className={css.homeRoom} aria-hidden="true" />}
    </>
  );
}
