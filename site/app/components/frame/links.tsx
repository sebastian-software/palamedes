import type { AnchorHTMLAttributes } from "ardo/react";
import { ArdoLink, useArdoPath } from "ardo/runtime";

import { PRIMARY_NAVIGATION_LINKS } from "~/data/navigation";

type SiteLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * The `linkAs` adapter for the family components: they pass `href`, Ardo's
 * link takes `to`, adds the base path, and loads the prerendered page.
 */
export function SiteLink({ href, ...rest }: SiteLinkProps) {
  return <ArdoLink to={href} {...rest} />;
}

function trimSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/u, "") : path;
}

/** Whether a primary destination is the current section, as Ardo's header decided it. */
export function isCurrentSection(href: string, pathname: string): boolean {
  const path = trimSlash(pathname);
  const link = PRIMARY_NAVIGATION_LINKS.find((entry) => entry.href === href);
  if (link?.activeMatch && new RegExp(link.activeMatch, "u").test(path)) return true;
  return path === href || path.startsWith(`${href}/`);
}

/**
 * The header's link: like `SiteLink`, and it marks the primary destination of
 * the current page with `aria-current="page"`, which Ardo's navigation did.
 * Its analytics ID stays `primary-nav-<path>`, as it was under Ardo's header.
 */
export function HeaderLink({ href, ...rest }: SiteLinkProps) {
  const pathname = useArdoPath();
  const current = isCurrentSection(href, pathname);
  return (
    <ArdoLink
      to={href}
      aria-current={current ? "page" : undefined}
      data-analytics-id={`primary-nav-${trimSlash(href)}`}
      {...rest}
    />
  );
}
