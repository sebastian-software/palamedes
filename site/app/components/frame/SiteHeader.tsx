import { useEffect, useState, type ReactNode } from "ardo/react";
import { ArdoHeaderSearch, ArdoMobileNavigation } from "ardo/ui";
import { useArdoPath } from "ardo/runtime";
import { Header, Lockup, type HeaderLanguage } from "kerameikos/ui";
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

/** How far the home page scrolls before its full-size header becomes the island. */
const UNDOCK_AT = 40;

/** Whether the home page is still at its top, where the header stands at full size. */
function useDocked(home: boolean): boolean {
  const [docked, setDocked] = useState(home);
  useEffect(() => {
    if (!home) {
      setDocked(false);
      return;
    }
    const update = () => setDocked(window.scrollY < UNDOCK_AT);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [home]);
  return docked;
}

interface SiteHeaderProps {
  /** The document sidebar, shown in Ardo's mobile navigation on narrow screens. */
  sidebar: ReactNode;
}

export function SiteHeader({ sidebar }: SiteHeaderProps) {
  const pathname = useArdoPath();
  const home = pathname === "/";
  const documentPage = isDocumentRoute(pathname);
  const docked = useDocked(home);

  return (
    <>
      <div className={css.island} data-docked={docked ? "" : undefined}>
        <div className={css.sheet}>
          <Header
            className={css.header}
            navLabel="Palamedes"
            lockup={
              <Lockup
                size={docked ? "header" : "footer"}
                name="Palamedes"
                label="Palamedes, home"
                emblem={docked ? emblem : compactEmblem}
                wordmark={wordmark}
                href="/"
                linkAs={SiteLink}
                className={docked ? undefined : css.compactLockup}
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
