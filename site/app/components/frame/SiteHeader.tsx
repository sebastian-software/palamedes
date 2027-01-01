import type { ReactNode } from "ardo/react";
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

interface SiteHeaderProps {
  /** The document sidebar, shown in Ardo's mobile navigation on narrow screens. */
  sidebar: ReactNode;
}

export function SiteHeader({ sidebar }: SiteHeaderProps) {
  const pathname = useArdoPath();
  const home = pathname === "/";
  const documentPage = isDocumentRoute(pathname);

  return (
    <>
      <Header
        island={home ? "bold" : "compact"}
        navLabel="Palamedes"
        lockup={
          <Lockup
            size="header"
            name="Palamedes"
            label="Palamedes, home"
            emblem={home ? emblem : compactEmblem}
            wordmark={wordmark}
            href="/"
            linkAs={SiteLink}
          />
        }
        links={PRIMARY_NAVIGATION_LINKS.map(({ label, href }) => ({ label, href }))}
        github={{ href: REPO }}
        languages={SITE_LANGUAGES}
        linkAs={HeaderLink}
      >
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
      </Header>
      {home && <div className={css.homeRoom} aria-hidden="true" />}
    </>
  );
}
