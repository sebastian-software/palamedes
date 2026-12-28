/**
 * Issue #1624 (sub-issue of #1356): Build-fixture evaluation for PO/catalog-driven
 * localized static route segments and MDX reverse slug lookup.
 *
 * Scope and design constraints:
 * - Deliberately adds zero new public exports to `@palamedes/core`.
 * - Keeps routing, reverse lookup tables, and MDX discovery out of client bundles.
 * - Composes directly with the existing `defineLocaleControls()` API across route
 *   and host/domain strategies.
 * - Uses explicit per-locale PO entries (`msgctxt "URL Slug"`) including each
 *   entry's own `sourceLocale` for forward compatibility with mixed source locales (#1579).
 *
 * Key findings recorded by this fixture:
 * 1. Static segment splitting (`/products/:slug` -> extract `"products"` only)
 *    keeps `:slug` placeholders unreachable by translators and bijective across
 *    forward and reverse matching.
 * 2. MDX slugs resolve frontmatter `slug` -> extension-free filename stem ->
 *    parent directory name for `index.mdx`.
 * 3. `controls.canonicalUrl()` already composes cleanly with per-locale localized
 *    pathnames across `route`, `domain`, `subdomain`, and `tld` strategies, whereas
 *    `controls.seoLinks()` and `controls.suggest()` currently assume a single
 *    locale-invariant `pathname`.
 * 4. Shipping only per-page alternates keeps browser payload O(locales) (73 B at
 *    2 locales / 121 B at 3 locales) instead of O(pages * locales) (328 B at
 *    4 routes * 2 locales, 13,058 B at 100 routes * 3 locales; 99.07% reduction).
 * 5. Smallest useful boundary: keep the existing `@palamedes/core/locale` public API
 *    unchanged (or, only if demand warrants it later, allow an optional per-locale
 *    `pathnames` override on `seoLinks()`/`suggest()`). Keep route manifests,
 *    reverse matchers, collision diagnostics, and redirect diffing strictly build-only.
 */

import { describe, expect, it } from "vitest";
import {
  defineLocaleControls,
  type LocaleControls,
  type LocaleSeoLink,
  type LocaleSwitchItem,
} from "./locale";

// ---------------------------------------------------------------------------
// PO catalog helpers (`msgctxt "URL Slug"`)
// ---------------------------------------------------------------------------

const URL_SLUG_CONTEXT = "URL Slug";

function poKey(context: string, source: string): string {
  return `${context}\0${source}`;
}

function unquotePoString(raw: string): string {
  return JSON.parse(raw) as string;
}

/**
 * Minimal PO parser sufficient for evaluating `msgctxt "URL Slug"` catalogs.
 * Preserves the distinction between an absent entry (`undefined`) and an empty
 * translation (`""`).
 */
function parsePoCatalog(source: string): Map<string, string> {
  const entries = new Map<string, string>();
  let context = "";
  let msgid: string | null = null;
  let msgstr: string | null = null;
  let activeField: "msgctxt" | "msgid" | "msgstr" | null = null;

  const flush = () => {
    if (msgid !== null && msgstr !== null && (msgid !== "" || context !== "")) {
      entries.set(poKey(context, msgid), msgstr);
    }
    context = "";
    msgid = null;
    msgstr = null;
    activeField = null;
  };

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") {
      flush();
      continue;
    }
    if (line.startsWith("#")) {
      continue;
    }
    if (line.startsWith("msgctxt ")) {
      context = unquotePoString(line.slice("msgctxt ".length));
      activeField = "msgctxt";
      continue;
    }
    if (line.startsWith("msgid ")) {
      msgid = unquotePoString(line.slice("msgid ".length));
      activeField = "msgid";
      continue;
    }
    if (line.startsWith("msgstr ")) {
      msgstr = unquotePoString(line.slice("msgstr ".length));
      activeField = "msgstr";
      continue;
    }
    if (line.startsWith('"') && activeField !== null) {
      const fragment = unquotePoString(line);
      if (activeField === "msgctxt") {
        context += fragment;
      } else if (activeField === "msgid") {
        msgid = `${msgid ?? ""}${fragment}`;
      } else {
        msgstr = `${msgstr ?? ""}${fragment}`;
      }
    }
  }

  flush();
  return entries;
}

// ---------------------------------------------------------------------------
// Route pattern & MDX slug extraction
// ---------------------------------------------------------------------------

type PatternSegment =
  | { kind: "static"; value: string }
  | { kind: "param"; name: string; token: string };

type PatternRouteEntry<TLocale extends string> = {
  kind: "pattern";
  pageId: string;
  sourceLocale: TLocale;
  pattern: string;
};

type MdxRouteEntry<TLocale extends string> = {
  kind: "mdx";
  pageId: string;
  sourceLocale: TLocale;
  filePath: string;
  /** Optional localized static section prefix, e.g. `"/guides"`. */
  prefixPattern?: string;
  frontmatter?: {
    slug?: string;
    title?: string;
  };
};

type SiteRouteEntry<TLocale extends string> = PatternRouteEntry<TLocale> | MdxRouteEntry<TLocale>;

type ExtractedSlugUnit = {
  context: typeof URL_SLUG_CONTEXT;
  source: string;
  origins: string[];
};

function splitRoutePattern(pattern: string): PatternSegment[] {
  return pattern
    .split("/")
    .filter(Boolean)
    .map((segment): PatternSegment => {
      if (segment.startsWith(":")) {
        return { kind: "param", name: segment.slice(1), token: segment };
      }
      return { kind: "static", value: segment };
    });
}

function deriveDefaultMdxSlug(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  const fileName = segments.at(-1) ?? "";
  const stem = fileName.replace(/\.(?:mdx|md)$/i, "");

  if (stem.toLowerCase() === "index") {
    return segments.at(-2) ?? "";
  }
  return stem;
}

function resolveMdxSourceSlug<TLocale extends string>(entry: MdxRouteEntry<TLocale>): string {
  const explicit = entry.frontmatter?.slug?.trim();
  if (explicit) {
    return explicit;
  }
  return deriveDefaultMdxSlug(entry.filePath);
}

/**
 * Extract only translatable static segments and MDX slugs into `msgctxt "URL Slug"`.
 * Dynamic `:param` tokens are never emitted to translators.
 */
function extractUrlSlugUnits<TLocale extends string>(
  entries: ReadonlyArray<SiteRouteEntry<TLocale>>,
): ExtractedSlugUnit[] {
  const bySource = new Map<string, Set<string>>();
  const record = (source: string, origin: string) => {
    let origins = bySource.get(source);
    if (!origins) {
      origins = new Set<string>();
      bySource.set(source, origins);
    }
    origins.add(origin);
  };

  for (const entry of entries) {
    if (entry.kind === "pattern") {
      for (const segment of splitRoutePattern(entry.pattern)) {
        if (segment.kind === "static") {
          record(segment.value, `${entry.pageId}:${entry.pattern}`);
        }
      }
      continue;
    }

    if (entry.prefixPattern) {
      for (const segment of splitRoutePattern(entry.prefixPattern)) {
        if (segment.kind === "static") {
          record(segment.value, `${entry.pageId}:prefix:${entry.prefixPattern}`);
        }
      }
    }
    record(resolveMdxSourceSlug(entry), entry.filePath);
  }

  return [...bySource.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([source, origins]) => ({
      context: URL_SLUG_CONTEXT,
      source,
      origins: [...origins].sort(),
    }));
}

function isSafeUrlSegment(segment: string): boolean {
  if (segment.length === 0 || segment === "." || segment === "..") {
    return false;
  }
  if (segment.startsWith(":")) {
    return false;
  }
  if (/[/\\?#\s]/.test(segment)) {
    return false;
  }
  for (let index = 0; index < segment.length; index += 1) {
    const code = segment.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Build-only forward & reverse manifest, diagnostics, and redirect diffing
// ---------------------------------------------------------------------------

type MissingTranslationPolicy = "error" | "omit" | "fallback";

type RouteDiagnostic<TLocale extends string> =
  | {
      code: "slug-collision";
      severity: "error";
      locale: TLocale;
      pathname: string;
      pageIds: [string, string];
    }
  | {
      code: "missing-translation";
      severity: "error" | "warning";
      locale: TLocale;
      pageId: string;
      sourceSegment: string;
      policy: MissingTranslationPolicy;
    }
  | {
      code: "missing-source-entry";
      severity: "error" | "warning";
      locale: TLocale;
      pageId: string;
      sourceSegment: string;
    }
  | {
      code: "invalid-slug-segment";
      severity: "error";
      locale: TLocale;
      pageId: string;
      sourceSegment: string;
      translatedSegment: string;
    }
  | {
      code: "published-path-moved";
      severity: "warning";
      locale: TLocale;
      pageId: string;
      from: string;
      to: string;
    }
  | {
      code: "published-path-removed";
      severity: "error";
      locale: TLocale;
      pageId: string;
      from: string;
    }
  | {
      code: "redirect-collision";
      severity: "error";
      locale: TLocale;
      from: string;
      redirectPageId: string;
      livePageId: string;
    };

type PublishedRouteRecord<TLocale extends string> = {
  locale: TLocale;
  pageId: string;
  /** Strategy-independent localized pathname, e.g. `"/produkte/:slug"` or `"/anleitungen/erste-schritte"`. */
  pathname: string;
};

type RouteRedirect<TLocale extends string> = {
  locale: TLocale;
  from: string;
  to: string;
  status: 301;
  pageId: string;
};

type ForwardRouteEntry = {
  pageId: string;
  pathname: string;
  segments: PatternSegment[];
  hasParams: boolean;
};

type ReverseMatchResult = {
  pageId: string;
  params: Record<string, string>;
};

type BuildManifestOptions<TLocale extends string> = {
  locales: readonly TLocale[];
  entries: ReadonlyArray<SiteRouteEntry<TLocale>>;
  catalogs: Record<TLocale, ReadonlyMap<string, string>>;
  missingTranslationPolicy?: MissingTranslationPolicy;
  requireExplicitSourceEntry?: boolean;
  previousPublished?: ReadonlyArray<PublishedRouteRecord<TLocale>>;
  previousRedirects?: ReadonlyArray<RouteRedirect<TLocale>>;
};

type SerializedBuildManifest<TLocale extends string> = {
  forward: Record<string, Partial<Record<TLocale, string>>>;
  reverseExact: Record<TLocale, Record<string, string>>;
  reversePatterns: Record<TLocale, Array<{ pageId: string; pattern: string }>>;
  redirects: Array<RouteRedirect<TLocale>>;
};

type LocalizedRouteManifest<TLocale extends string> = {
  diagnostics: Array<RouteDiagnostic<TLocale>>;
  hasErrors: boolean;
  redirects: Array<RouteRedirect<TLocale>>;
  publishedSnapshot(): Array<PublishedRouteRecord<TLocale>>;
  forwardPathname(pageId: string, locale: TLocale, params?: Record<string, string>): string | null;
  reverseMatch(locale: TLocale, localizedPathname: string): ReverseMatchResult | null;
  serialize(): SerializedBuildManifest<TLocale>;
};

function patternCollisionSignature(segments: readonly PatternSegment[]): string {
  return `/${segments.map((segment) => (segment.kind === "param" ? "*" : segment.value)).join("/")}`;
}

function formatSegments(
  segments: readonly PatternSegment[],
  params?: Record<string, string>,
): string {
  const formatted = segments.map((segment) => {
    if (segment.kind === "static") {
      return segment.value;
    }
    if (!params) {
      return segment.token;
    }
    const value = params[segment.name];
    if (value === undefined || !isSafeUrlSegment(value)) {
      throw new TypeError(`Invalid or missing dynamic route param "${segment.name}".`);
    }
    return value;
  });
  return `/${formatted.join("/")}`;
}

function normalizeLookupPathname(pathname: string): string {
  const trimmed = pathname.trim();
  const segments = trimmed.split("/").filter(Boolean);
  return `/${segments.join("/")}`;
}

function buildLocalizedRouteManifest<TLocale extends string>(
  options: BuildManifestOptions<TLocale>,
): LocalizedRouteManifest<TLocale> {
  const missingPolicy = options.missingTranslationPolicy ?? "error";
  const requireExplicitSourceEntry = options.requireExplicitSourceEntry ?? true;
  const diagnostics: Array<RouteDiagnostic<TLocale>> = [];

  const forward = new Map<string, Map<TLocale, ForwardRouteEntry>>();
  const reverseExact = new Map<TLocale, Map<string, string>>();
  const reversePatterns = new Map<TLocale, Array<ForwardRouteEntry>>();
  const patternSignatures = new Map<TLocale, Map<string, string>>();

  for (const locale of options.locales) {
    reverseExact.set(locale, new Map());
    reversePatterns.set(locale, []);
    patternSignatures.set(locale, new Map());
  }

  const translateStaticSegment = (
    entry: SiteRouteEntry<TLocale>,
    locale: TLocale,
    sourceSegment: string,
  ): { status: "ok"; value: string } | { status: "omit" | "error" } => {
    const catalog = options.catalogs[locale];
    const translated = catalog.get(poKey(URL_SLUG_CONTEXT, sourceSegment));
    const isMissing = translated === undefined || translated.trim() === "";

    if (isMissing) {
      if (locale === entry.sourceLocale) {
        if (requireExplicitSourceEntry) {
          diagnostics.push({
            code: "missing-source-entry",
            severity: missingPolicy === "error" ? "error" : "warning",
            locale,
            pageId: entry.pageId,
            sourceSegment,
          });
          if (missingPolicy === "error") {
            return { status: "error" };
          }
          if (missingPolicy === "omit") {
            return { status: "omit" };
          }
        }
        return { status: "ok", value: sourceSegment };
      }

      diagnostics.push({
        code: "missing-translation",
        severity: missingPolicy === "error" ? "error" : "warning",
        locale,
        pageId: entry.pageId,
        sourceSegment,
        policy: missingPolicy,
      });

      if (missingPolicy === "error") {
        return { status: "error" };
      }
      if (missingPolicy === "omit") {
        return { status: "omit" };
      }
      return { status: "ok", value: sourceSegment };
    }

    if (!isSafeUrlSegment(translated)) {
      diagnostics.push({
        code: "invalid-slug-segment",
        severity: "error",
        locale,
        pageId: entry.pageId,
        sourceSegment,
        translatedSegment: translated,
      });
      return { status: "error" };
    }

    return { status: "ok", value: translated };
  };

  for (const entry of options.entries) {
    const sourceSegments: PatternSegment[] =
      entry.kind === "pattern"
        ? splitRoutePattern(entry.pattern)
        : [
            ...(entry.prefixPattern ? splitRoutePattern(entry.prefixPattern) : []),
            { kind: "static", value: resolveMdxSourceSlug(entry) },
          ];

    let byLocale = forward.get(entry.pageId);
    if (!byLocale) {
      byLocale = new Map();
      forward.set(entry.pageId, byLocale);
    }

    for (const locale of options.locales) {
      const resolvedSegments: PatternSegment[] = [];
      let failed = false;

      for (const segment of sourceSegments) {
        if (segment.kind === "param") {
          // Keep dynamic placeholders intact and never pass them through PO lookup.
          resolvedSegments.push(segment);
          continue;
        }
        const translated = translateStaticSegment(entry, locale, segment.value);
        if (translated.status !== "ok") {
          failed = true;
          break;
        }
        resolvedSegments.push({ kind: "static", value: translated.value });
      }

      if (failed) {
        continue;
      }

      const pathname = formatSegments(resolvedSegments);
      const hasParams = resolvedSegments.some((segment) => segment.kind === "param");
      const forwardEntry: ForwardRouteEntry = {
        pageId: entry.pageId,
        pathname,
        segments: resolvedSegments,
        hasParams,
      };

      if (hasParams) {
        const signature = patternCollisionSignature(resolvedSegments);
        const localeSignatures = patternSignatures.get(locale)!;
        const existingPageId = localeSignatures.get(signature);
        if (existingPageId && existingPageId !== entry.pageId) {
          diagnostics.push({
            code: "slug-collision",
            severity: "error",
            locale,
            pathname,
            pageIds: [existingPageId, entry.pageId],
          });
          continue;
        }
        localeSignatures.set(signature, entry.pageId);
        reversePatterns.get(locale)!.push(forwardEntry);
      } else {
        const localeExact = reverseExact.get(locale)!;
        const existingPageId = localeExact.get(pathname);
        if (existingPageId && existingPageId !== entry.pageId) {
          diagnostics.push({
            code: "slug-collision",
            severity: "error",
            locale,
            pathname,
            pageIds: [existingPageId, entry.pageId],
          });
          continue;
        }
        localeExact.set(pathname, entry.pageId);
      }

      byLocale.set(locale, forwardEntry);
    }
  }

  // Diff against previously published routes to flag moves/removals and generate
  // chain-collapsed 301 redirects.
  const redirectMap = new Map<string, RouteRedirect<TLocale>>();
  const redirectKey = (locale: TLocale, from: string) => `${locale}\0${from}`;

  for (const prior of options.previousRedirects ?? []) {
    const currentTarget = forward.get(prior.pageId)?.get(prior.locale)?.pathname;
    const finalTarget = currentTarget ?? prior.to;
    if (prior.from !== finalTarget) {
      redirectMap.set(redirectKey(prior.locale, prior.from), {
        locale: prior.locale,
        from: prior.from,
        to: finalTarget,
        status: 301,
        pageId: prior.pageId,
      });
    }
  }

  for (const prev of options.previousPublished ?? []) {
    const current = forward.get(prev.pageId)?.get(prev.locale);
    if (!current) {
      diagnostics.push({
        code: "published-path-removed",
        severity: "error",
        locale: prev.locale,
        pageId: prev.pageId,
        from: prev.pathname,
      });
      continue;
    }

    if (current.pathname !== prev.pathname) {
      diagnostics.push({
        code: "published-path-moved",
        severity: "warning",
        locale: prev.locale,
        pageId: prev.pageId,
        from: prev.pathname,
        to: current.pathname,
      });
      redirectMap.set(redirectKey(prev.locale, prev.pathname), {
        locale: prev.locale,
        from: prev.pathname,
        to: current.pathname,
        status: 301,
        pageId: prev.pageId,
      });
    }
  }

  // Ensure no redirect source shadows a live published route in the same locale.
  const redirects: Array<RouteRedirect<TLocale>> = [];
  for (const redirect of redirectMap.values()) {
    const liveExactOwner = reverseExact.get(redirect.locale)?.get(redirect.from);
    if (liveExactOwner) {
      diagnostics.push({
        code: "redirect-collision",
        severity: "error",
        locale: redirect.locale,
        from: redirect.from,
        redirectPageId: redirect.pageId,
        livePageId: liveExactOwner,
      });
      continue;
    }
    redirects.push(redirect);
  }

  redirects.sort((left, right) =>
    `${left.locale}:${left.from}`.localeCompare(`${right.locale}:${right.from}`),
  );

  return {
    diagnostics,
    hasErrors: diagnostics.some((item) => item.severity === "error"),
    redirects,
    publishedSnapshot() {
      const snapshot: Array<PublishedRouteRecord<TLocale>> = [];
      for (const [pageId, byLocale] of forward.entries()) {
        for (const [locale, entry] of byLocale.entries()) {
          snapshot.push({ locale, pageId, pathname: entry.pathname });
        }
      }
      return snapshot.sort((left, right) =>
        `${left.pageId}:${left.locale}`.localeCompare(`${right.pageId}:${right.locale}`),
      );
    },
    forwardPathname(pageId, locale, params) {
      const entry = forward.get(pageId)?.get(locale);
      if (!entry) {
        return null;
      }
      return formatSegments(entry.segments, params);
    },
    reverseMatch(locale, localizedPathname) {
      const normalized = normalizeLookupPathname(localizedPathname);
      const exactPageId = reverseExact.get(locale)?.get(normalized);
      if (exactPageId) {
        return { pageId: exactPageId, params: {} };
      }

      const incomingSegments = normalized.split("/").filter(Boolean);
      for (const candidate of reversePatterns.get(locale) ?? []) {
        if (candidate.segments.length !== incomingSegments.length) {
          continue;
        }
        const params: Record<string, string> = {};
        let matched = true;
        for (let index = 0; index < candidate.segments.length; index += 1) {
          const patternSeg = candidate.segments[index]!;
          const incomingSeg = incomingSegments[index]!;
          if (patternSeg.kind === "static") {
            if (patternSeg.value !== incomingSeg) {
              matched = false;
              break;
            }
          } else {
            params[patternSeg.name] = incomingSeg;
          }
        }
        if (matched) {
          return { pageId: candidate.pageId, params };
        }
      }

      return null;
    },
    serialize() {
      const serializedForward: Record<string, Partial<Record<TLocale, string>>> = {};
      for (const [pageId, byLocale] of forward.entries()) {
        const localeEntries: Partial<Record<TLocale, string>> = {};
        for (const [locale, entry] of byLocale.entries()) {
          localeEntries[locale] = entry.pathname;
        }
        serializedForward[pageId] = localeEntries;
      }

      const serializedExact = Object.fromEntries(
        options.locales.map((locale) => [
          locale,
          Object.fromEntries(reverseExact.get(locale)!.entries()),
        ]),
      ) as Record<TLocale, Record<string, string>>;

      const serializedPatterns = Object.fromEntries(
        options.locales.map((locale) => [
          locale,
          reversePatterns.get(locale)!.map(({ pageId, pathname }) => ({
            pageId,
            pattern: pathname,
          })),
        ]),
      ) as Record<TLocale, Array<{ pageId: string; pattern: string }>>;

      return {
        forward: serializedForward,
        reverseExact: serializedExact,
        reversePatterns: serializedPatterns,
        redirects,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Per-page client payload & composition with `defineLocaleControls()`
// ---------------------------------------------------------------------------

type PageSwitchItem<TLocale extends string> = LocaleSwitchItem<TLocale> & {
  href: string | null;
};

type PageClientPayload<TLocale extends string> = {
  pageId: string;
  locale: TLocale;
  alternates: Partial<Record<TLocale, string>>;
  switchItems: Array<PageSwitchItem<TLocale>>;
  seoLinks: Array<LocaleSeoLink<TLocale>>;
};

function buildPageClientPayload<TLocale extends string>(
  manifest: LocalizedRouteManifest<TLocale>,
  controls: LocaleControls<TLocale>,
  options: {
    pageId: string;
    currentLocale: TLocale;
    params?: Record<string, string>;
    requestHost?: string | null;
    search?: string | null;
    xDefaultLocale?: TLocale | false;
  },
): PageClientPayload<TLocale> {
  const alternates: Partial<Record<TLocale, string>> = {};
  for (const locale of controls.locales) {
    const pathname = manifest.forwardPathname(options.pageId, locale, options.params);
    if (pathname) {
      alternates[locale] = controls.canonicalUrl({
        locale,
        pathname,
        requestHost: options.requestHost,
        search: options.search,
      });
    }
  }

  const currentHref = alternates[options.currentLocale];
  if (!currentHref) {
    throw new TypeError(
      `buildPageClientPayload: page "${options.pageId}" is not published in locale "${options.currentLocale}".`,
    );
  }

  const seoLinks: Array<LocaleSeoLink<TLocale>> = [{ href: currentHref, rel: "canonical" }];
  for (const locale of controls.locales) {
    const href = alternates[locale];
    if (href) {
      seoLinks.push({ href, hrefLang: locale, rel: "alternate" });
    }
  }

  const xDefaultLocale = options.xDefaultLocale ?? controls.defaultLocale;
  if (xDefaultLocale !== false && alternates[xDefaultLocale]) {
    seoLinks.push({
      href: alternates[xDefaultLocale],
      hrefLang: "x-default",
      rel: "alternate",
    });
  }

  const switchItems = controls
    .switchItems({ currentLocale: options.currentLocale })
    .map((item) => ({
      ...item,
      href: alternates[item.locale] ?? null,
    }));

  return {
    pageId: options.pageId,
    locale: options.currentLocale,
    alternates,
    switchItems,
    seoLinks,
  };
}

/**
 * Strip the authoritative route prefix (when `strategy: "route"`) and run
 * reverse lookup against the build-only manifest.
 */
function resolveLocalizedRequest<TLocale extends string>(
  manifest: LocalizedRouteManifest<TLocale>,
  controls: LocaleControls<TLocale>,
  options: {
    strategy: "route" | "domain";
    pathname: string;
    requestHost?: string | null;
  },
): { locale: TLocale; match: ReverseMatchResult | null } {
  if (options.strategy === "route") {
    const routeLocale = controls.extractLocaleFromPath(options.pathname);
    const routeResolved = controls.resolve({ strategy: "route", routeLocale });
    const segments = options.pathname.split("/").filter(Boolean);
    const localizedPathname =
      routeLocale && segments[0] === routeLocale
        ? `/${segments.slice(1).join("/")}`
        : normalizeLookupPathname(options.pathname);
    return {
      locale: routeResolved.locale,
      match: manifest.reverseMatch(routeResolved.locale, localizedPathname),
    };
  }

  const domainResolved = controls.resolve({
    strategy: "domain",
    requestHost: options.requestHost,
  });
  return {
    locale: domainResolved.locale,
    match: manifest.reverseMatch(domainResolved.locale, options.pathname),
  };
}

function measureJsonBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

// ---------------------------------------------------------------------------
// Core static-site fixture data
// ---------------------------------------------------------------------------

type FixtureLocale = "en" | "de";

const BASE_FIXTURE_ENTRIES: ReadonlyArray<SiteRouteEntry<FixtureLocale>> = [
  // 1. Static segment + dynamic parameter (`/products/:slug`)
  {
    kind: "pattern",
    pageId: "product.detail",
    sourceLocale: "en",
    pattern: "/products/:slug",
  },
  // 2. MDX entry with explicit frontmatter `slug` (translated in `de`)
  {
    kind: "mdx",
    pageId: "guide.getting-started",
    sourceLocale: "en",
    filePath: "content/guides/01-intro.mdx",
    prefixPattern: "/guides",
    frontmatter: {
      slug: "getting-started",
      title: "Getting started",
    },
  },
  // 3. MDX entry without frontmatter `slug` -> falls back to filename stem
  {
    kind: "mdx",
    pageId: "guide.api-reference",
    sourceLocale: "en",
    filePath: "content/guides/api-reference.mdx",
    prefixPattern: "/guides",
    frontmatter: {
      title: "API reference",
    },
  },
  // 4. MDX `index.mdx` entry without frontmatter `slug` -> falls back to parent directory
  {
    kind: "mdx",
    pageId: "guide.installation",
    sourceLocale: "en",
    filePath: "content/guides/installation/index.mdx",
    prefixPattern: "/guides",
  },
];

const EN_PO = `
msgid ""
msgstr ""
"Language: en\\n"
"Content-Type: text/plain; charset=utf-8\\n"

msgctxt "URL Slug"
msgid "products"
msgstr "products"

msgctxt "URL Slug"
msgid "guides"
msgstr "guides"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "getting-started"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "installation"
msgstr "installation"
`;

const DE_PO = `
msgid ""
msgstr ""
"Language: de\\n"
"Content-Type: text/plain; charset=utf-8\\n"

msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "erste-schritte"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "installation"
msgstr "einrichtung"
`;

const routeControls = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
});

const domainControls = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
  protocol: "https",
  hosts: {
    mode: "domain",
    locales: {
      en: "product.example",
      de: "mein-produkt.de",
    },
  },
});

// ---------------------------------------------------------------------------
// Evaluation test suite
// ---------------------------------------------------------------------------

describe("localized static segments and reverse MDX slug lookup fixture (#1624)", () => {
  it("extracts static segments and MDX slugs with msgctxt 'URL Slug' while keeping :slug placeholders untouched", () => {
    const extracted = extractUrlSlugUnits(BASE_FIXTURE_ENTRIES);

    expect(extracted.map((unit) => unit.source)).toStrictEqual([
      "api-reference",
      "getting-started",
      "guides",
      "installation",
      "products",
    ]);
    expect(extracted.every((unit) => unit.context === "URL Slug")).toBe(true);
    // Dynamic `:slug` parameter is never exposed to translators.
    expect(extracted.some((unit) => unit.source.includes(":slug"))).toBe(false);
    // Shared static prefix `"guides"` is extracted once even across multiple MDX entries.
    const guidesUnit = extracted.find((unit) => unit.source === "guides");
    expect(guidesUnit?.origins).toHaveLength(3);
  });

  it("builds forward and reverse lookups for parameterized static segments and translated/default MDX slugs", () => {
    const manifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(DE_PO),
      },
    });

    expect(manifest.hasErrors).toBe(false);
    expect(manifest.diagnostics).toStrictEqual([]);

    // Parameterized route keeps `:slug` intact in templates and concrete URLs.
    expect(manifest.forwardPathname("product.detail", "en")).toBe("/products/:slug");
    expect(manifest.forwardPathname("product.detail", "de")).toBe("/produkte/:slug");
    expect(manifest.forwardPathname("product.detail", "en", { slug: "cloud-sync" })).toBe(
      "/products/cloud-sync",
    );
    expect(manifest.forwardPathname("product.detail", "de", { slug: "cloud-sync" })).toBe(
      "/produkte/cloud-sync",
    );

    // Reverse lookup captures `:slug` and rejects cross-locale static segments.
    expect(manifest.reverseMatch("de", "/produkte/cloud-sync")).toStrictEqual({
      pageId: "product.detail",
      params: { slug: "cloud-sync" },
    });
    expect(manifest.reverseMatch("en", "/products/cloud-sync")).toStrictEqual({
      pageId: "product.detail",
      params: { slug: "cloud-sync" },
    });
    expect(manifest.reverseMatch("de", "/products/cloud-sync")).toBeNull();
    expect(manifest.reverseMatch("en", "/produkte/cloud-sync")).toBeNull();

    // MDX entries: frontmatter translated slug, filename-stem default, and index.mdx parent dir.
    expect(manifest.forwardPathname("guide.getting-started", "en")).toBe("/guides/getting-started");
    expect(manifest.forwardPathname("guide.getting-started", "de")).toBe(
      "/anleitungen/erste-schritte",
    );
    expect(manifest.forwardPathname("guide.api-reference", "en")).toBe("/guides/api-reference");
    expect(manifest.forwardPathname("guide.api-reference", "de")).toBe(
      "/anleitungen/api-reference",
    );
    expect(manifest.forwardPathname("guide.installation", "en")).toBe("/guides/installation");
    expect(manifest.forwardPathname("guide.installation", "de")).toBe("/anleitungen/einrichtung");

    // Bijective forward <-> reverse round-trip for every published entry.
    for (const record of manifest.publishedSnapshot()) {
      const sampleParams = record.pathname.includes(":slug") ? { slug: "cloud-sync" } : undefined;
      const concretePath = manifest.forwardPathname(record.pageId, record.locale, sampleParams)!;
      expect(manifest.reverseMatch(record.locale, concretePath)).toStrictEqual({
        pageId: record.pageId,
        params: sampleParams ?? {},
      });
    }
  });

  it("composes with defineLocaleControls across route and domain strategies and exposes the single-pathname limit of seoLinks()", () => {
    const manifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(DE_PO),
      },
    });

    // Route strategy resolution + per-page client payload (no reverse table shipped to browser).
    expect(
      resolveLocalizedRequest(manifest, routeControls, {
        strategy: "route",
        pathname: "/de/anleitungen/erste-schritte",
      }),
    ).toStrictEqual({
      locale: "de",
      match: { pageId: "guide.getting-started", params: {} },
    });

    const routePayload = buildPageClientPayload(manifest, routeControls, {
      pageId: "guide.getting-started",
      currentLocale: "de",
    });
    expect(routePayload.alternates).toStrictEqual({
      en: "/en/guides/getting-started",
      de: "/de/anleitungen/erste-schritte",
    });
    expect(routePayload.seoLinks).toStrictEqual([
      { href: "/de/anleitungen/erste-schritte", rel: "canonical" },
      { href: "/en/guides/getting-started", hrefLang: "en", rel: "alternate" },
      { href: "/de/anleitungen/erste-schritte", hrefLang: "de", rel: "alternate" },
      { href: "/en/guides/getting-started", hrefLang: "x-default", rel: "alternate" },
    ]);

    // Same build manifest composes with domain strategy without changing catalog or manifest data.
    expect(
      resolveLocalizedRequest(manifest, domainControls, {
        strategy: "domain",
        requestHost: "mein-produkt.de",
        pathname: "/produkte/cloud-sync",
      }),
    ).toStrictEqual({
      locale: "de",
      match: { pageId: "product.detail", params: { slug: "cloud-sync" } },
    });

    const domainPayload = buildPageClientPayload(manifest, domainControls, {
      pageId: "product.detail",
      currentLocale: "de",
      params: { slug: "cloud-sync" },
    });
    expect(domainPayload.seoLinks).toStrictEqual([
      { href: "https://mein-produkt.de/produkte/cloud-sync", rel: "canonical" },
      { href: "https://product.example/products/cloud-sync", hrefLang: "en", rel: "alternate" },
      { href: "https://mein-produkt.de/produkte/cloud-sync", hrefLang: "de", rel: "alternate" },
      {
        href: "https://product.example/products/cloud-sync",
        hrefLang: "x-default",
        rel: "alternate",
      },
    ]);

    // Documented API gap: calling `controls.seoLinks()` or `controls.suggest()` directly
    // with one localized pathname reuses the German slug on the English URL, which fails
    // reverse lookup in `en`.
    const naiveSeoLinks = routeControls.seoLinks({
      locale: "de",
      pathname: "/anleitungen/erste-schritte",
    });
    const naiveEnglishAlternate = naiveSeoLinks.find(
      (link) => link.rel === "alternate" && link.hrefLang === "en",
    );
    expect(naiveEnglishAlternate?.href).toBe("/en/anleitungen/erste-schritte");
    expect(
      resolveLocalizedRequest(manifest, routeControls, {
        strategy: "route",
        pathname: naiveEnglishAlternate!.href,
      }).match,
    ).toBeNull();

    const naiveSuggestion = routeControls.suggest({
      currentLocale: "de",
      acceptLanguageHeader: "en",
      pathname: "/de/anleitungen/erste-schritte",
    });
    expect(naiveSuggestion?.recommendedUrl).toBe("/en/anleitungen/erste-schritte");
    expect(
      resolveLocalizedRequest(manifest, routeControls, {
        strategy: "route",
        pathname: naiveSuggestion!.recommendedUrl,
      }).match,
    ).toBeNull();
    // With per-page alternates from the build manifest, the caller swaps to the exact URL:
    expect(routePayload.alternates[naiveSuggestion!.recommendedLocale]).toBe(
      "/en/guides/getting-started",
    );
  });

  it("flags per-locale slug collisions and invalid translator segments while allowing identical slugs in different locales", () => {
    const entriesWithCollision: ReadonlyArray<SiteRouteEntry<FixtureLocale>> = [
      ...BASE_FIXTURE_ENTRIES,
      {
        kind: "mdx",
        pageId: "guide.quickstart",
        sourceLocale: "en",
        filePath: "content/guides/quickstart.mdx",
        prefixPattern: "/guides",
        frontmatter: { slug: "quickstart" },
      },
      {
        kind: "pattern",
        pageId: "catalog.item",
        sourceLocale: "en",
        pattern: "/catalog/:id",
      },
      {
        kind: "mdx",
        pageId: "guide.broken-segment",
        sourceLocale: "en",
        filePath: "content/guides/faq.mdx",
        prefixPattern: "/guides",
      },
    ];

    const manifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: entriesWithCollision,
      catalogs: {
        en: parsePoCatalog(`
${EN_PO}
msgctxt "URL Slug"
msgid "quickstart"
msgstr "quickstart"

msgctxt "URL Slug"
msgid "catalog"
msgstr "catalog"

msgctxt "URL Slug"
msgid "faq"
msgstr "faq"
`),
        de: parsePoCatalog(`
${DE_PO}
msgctxt "URL Slug"
msgid "quickstart"
msgstr "erste-schritte"

msgctxt "URL Slug"
msgid "catalog"
msgstr "produkte"

msgctxt "URL Slug"
msgid "faq"
msgstr "haeufige/fragen"
`),
      },
    });

    expect(manifest.hasErrors).toBe(true);
    // Two distinct pageIds collided on `/anleitungen/erste-schritte` in `de`.
    expect(manifest.diagnostics).toContainEqual({
      code: "slug-collision",
      severity: "error",
      locale: "de",
      pathname: "/anleitungen/erste-schritte",
      pageIds: ["guide.getting-started", "guide.quickstart"],
    });
    // Two parameterized routes collided structurally on `/produkte/*` in `de` despite distinct param names.
    expect(manifest.diagnostics).toContainEqual({
      code: "slug-collision",
      severity: "error",
      locale: "de",
      pathname: "/produkte/:id",
      pageIds: ["product.detail", "catalog.item"],
    });
    // Translator-injected slash is rejected before polluting route arity.
    expect(manifest.diagnostics).toContainEqual({
      code: "invalid-slug-segment",
      severity: "error",
      locale: "de",
      pageId: "guide.broken-segment",
      sourceSegment: "faq",
      translatedSegment: "haeufige/fragen",
    });
    // Meanwhile `api-reference` is identical in `en` and `de` and never triggers a collision.
    expect(
      manifest.diagnostics.some(
        (diag) => diag.code === "slug-collision" && diag.pathname.includes("api-reference"),
      ),
    ).toBe(false);
  });

  it("handles missing target and source translations via explicit error, omit, and collision-checked fallback policies", () => {
    // Missing `getting-started` in `de` AND missing explicit `installation` in `en` (sourceLocale).
    const partialEn = parsePoCatalog(`
msgctxt "URL Slug"
msgid "products"
msgstr "products"

msgctxt "URL Slug"
msgid "guides"
msgstr "guides"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "getting-started"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"
`);
    const partialDe = parsePoCatalog(`
msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "getting-started"
msgstr ""

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "installation"
msgstr "einrichtung"
`);

    // 1. Strict error policy flags both missing source entry and missing target translation.
    const strictManifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: { en: partialEn, de: partialDe },
      missingTranslationPolicy: "error",
    });
    expect(strictManifest.hasErrors).toBe(true);
    expect(strictManifest.diagnostics).toContainEqual({
      code: "missing-translation",
      severity: "error",
      locale: "de",
      pageId: "guide.getting-started",
      sourceSegment: "getting-started",
      policy: "error",
    });
    expect(strictManifest.diagnostics).toContainEqual({
      code: "missing-source-entry",
      severity: "error",
      locale: "en",
      pageId: "guide.installation",
      sourceSegment: "installation",
    });

    // 2. Omit policy warns and excludes unpublished locales from alternates and hreflang.
    const omitManifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: { en: partialEn, de: partialDe },
      missingTranslationPolicy: "omit",
    });
    expect(omitManifest.hasErrors).toBe(false);
    expect(omitManifest.forwardPathname("guide.getting-started", "de")).toBeNull();
    const omitPayload = buildPageClientPayload(omitManifest, routeControls, {
      pageId: "guide.getting-started",
      currentLocale: "en",
    });
    expect(omitPayload.alternates).toStrictEqual({ en: "/en/guides/getting-started" });
    expect(omitPayload.switchItems).toStrictEqual([
      {
        active: true,
        href: "/en/guides/getting-started",
        label: "English",
        locale: "en",
        testId: "locale-switch-en",
      },
      {
        active: false,
        href: null,
        label: "Deutsch",
        locale: "de",
        testId: "locale-switch-de",
      },
    ]);

    // 3. Fallback policy uses source slug AND still catches cross-entry collisions in target locale.
    const collidingFallbackEntries: ReadonlyArray<SiteRouteEntry<FixtureLocale>> = [
      {
        kind: "mdx",
        pageId: "guide.existing-german",
        sourceLocale: "en",
        filePath: "content/guides/overview.mdx",
        prefixPattern: "/guides",
      },
      {
        kind: "mdx",
        pageId: "guide.untranslated-fallback",
        sourceLocale: "en",
        filePath: "content/guides/getting-started.mdx",
        prefixPattern: "/guides",
      },
    ];
    const fallbackManifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: collidingFallbackEntries,
      catalogs: {
        en: parsePoCatalog(`
msgctxt "URL Slug"
msgid "guides"
msgstr "guides"

msgctxt "URL Slug"
msgid "overview"
msgstr "overview"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "getting-started"
`),
        de: parsePoCatalog(`
msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "overview"
msgstr "getting-started"
`),
      },
      missingTranslationPolicy: "fallback",
    });
    expect(fallbackManifest.hasErrors).toBe(true);
    expect(fallbackManifest.diagnostics).toContainEqual({
      code: "slug-collision",
      severity: "error",
      locale: "de",
      pathname: "/anleitungen/getting-started",
      pageIds: ["guide.existing-german", "guide.untranslated-fallback"],
    });
  });

  it("flags moves and removals of previously published paths, preserves old URLs with 301 redirects, and collapses redirect chains", () => {
    // Release 1 published snapshot
    const release1 = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(DE_PO),
      },
    });
    const release1Snapshot = release1.publishedSnapshot();

    // Release 2 moves German static segment (`produkte` -> `artikel`) and MDX slug
    // (`erste-schritte` -> `schnellstart`).
    const release2DePo = `
msgctxt "URL Slug"
msgid "products"
msgstr "artikel"

msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "schnellstart"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "installation"
msgstr "einrichtung"
`;
    const release2 = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(release2DePo),
      },
      previousPublished: release1Snapshot,
    });

    expect(release2.hasErrors).toBe(false);
    expect(release2.diagnostics).toStrictEqual([
      {
        code: "published-path-moved",
        severity: "warning",
        locale: "de",
        pageId: "guide.getting-started",
        from: "/anleitungen/erste-schritte",
        to: "/anleitungen/schnellstart",
      },
      {
        code: "published-path-moved",
        severity: "warning",
        locale: "de",
        pageId: "product.detail",
        from: "/produkte/:slug",
        to: "/artikel/:slug",
      },
    ]);
    expect(release2.redirects).toStrictEqual([
      {
        locale: "de",
        from: "/anleitungen/erste-schritte",
        to: "/anleitungen/schnellstart",
        status: 301,
        pageId: "guide.getting-started",
      },
      {
        locale: "de",
        from: "/produkte/:slug",
        to: "/artikel/:slug",
        status: 301,
        pageId: "product.detail",
      },
    ]);

    // Release 3 moves `guide.getting-started` again (`schnellstart` -> `einstieg`),
    // drops `guide.installation`, and a new page tries to claim the old redirected URL.
    const release3Entries: ReadonlyArray<SiteRouteEntry<FixtureLocale>> = [
      ...BASE_FIXTURE_ENTRIES.filter((entry) => entry.pageId !== "guide.installation"),
      {
        kind: "mdx",
        pageId: "guide.reused-old-slug",
        sourceLocale: "en",
        filePath: "content/guides/onboarding.mdx",
        prefixPattern: "/guides",
      },
    ];
    const release3 = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: release3Entries,
      catalogs: {
        en: parsePoCatalog(`
${EN_PO}
msgctxt "URL Slug"
msgid "onboarding"
msgstr "onboarding"
`),
        de: parsePoCatalog(`
msgctxt "URL Slug"
msgid "products"
msgstr "artikel"

msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "einstieg"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "onboarding"
msgstr "erste-schritte"
`),
      },
      previousPublished: release2.publishedSnapshot(),
      previousRedirects: release2.redirects,
    });

    expect(release3.hasErrors).toBe(true);
    // Redirect from release 2 (`schnellstart` -> `einstieg`) stays active and chain-free.
    expect(release3.redirects).toContainEqual({
      locale: "de",
      from: "/anleitungen/schnellstart",
      to: "/anleitungen/einstieg",
      status: 301,
      pageId: "guide.getting-started",
    });
    // Redirect from release 1 (`erste-schritte` -> `einstieg`) collided with the new live page!
    expect(release3.diagnostics).toContainEqual({
      code: "redirect-collision",
      severity: "error",
      locale: "de",
      from: "/anleitungen/erste-schritte",
      redirectPageId: "guide.getting-started",
      livePageId: "guide.reused-old-slug",
    });
    // Removed page is flagged in both locales so old URLs cannot silently 404.
    expect(release3.diagnostics).toContainEqual({
      code: "published-path-removed",
      severity: "error",
      locale: "de",
      pageId: "guide.installation",
      from: "/anleitungen/einrichtung",
    });
    expect(release3.diagnostics).toContainEqual({
      code: "published-path-removed",
      severity: "error",
      locale: "en",
      pageId: "guide.installation",
      from: "/guides/installation",
    });

    // When no new page shadows `erste-schritte`, release 1's redirect collapses directly to release 3.
    const release3Clean = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(`
msgctxt "URL Slug"
msgid "products"
msgstr "artikel"

msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "einstieg"

msgctxt "URL Slug"
msgid "api-reference"
msgstr "api-reference"

msgctxt "URL Slug"
msgid "installation"
msgstr "einrichtung"
`),
      },
      previousPublished: release2.publishedSnapshot(),
      previousRedirects: release2.redirects,
    });
    expect(release3Clean.hasErrors).toBe(false);
    expect(release3Clean.redirects).toContainEqual({
      locale: "de",
      from: "/anleitungen/erste-schritte",
      to: "/anleitungen/einstieg",
      status: 301,
      pageId: "guide.getting-started",
    });
  });

  it("supports mixed source locales (#1579) with explicit per-locale entries and source-aware fallback", () => {
    const mixedEntries: ReadonlyArray<SiteRouteEntry<FixtureLocale>> = [
      // English-authored MDX entry
      {
        kind: "mdx",
        pageId: "guide.getting-started",
        sourceLocale: "en",
        filePath: "content/guides/getting-started.mdx",
        prefixPattern: "/guides",
        frontmatter: { slug: "getting-started" },
      },
      // German-authored MDX entry with explicit frontmatter slug
      {
        kind: "mdx",
        pageId: "guide.privacy",
        sourceLocale: "de",
        filePath: "content/guides/datenschutz-leitfaden.mdx",
        prefixPattern: "/guides",
        frontmatter: { slug: "datenschutz-leitfaden" },
      },
      // German-authored MDX entry falling back to filename stem, with missing `en` translation
      {
        kind: "mdx",
        pageId: "legal.imprint",
        sourceLocale: "de",
        filePath: "content/legal/impressum.mdx",
        prefixPattern: "/legal",
      },
    ];

    const mixedEnPo = `
msgctxt "URL Slug"
msgid "guides"
msgstr "guides"

msgctxt "URL Slug"
msgid "legal"
msgstr "legal"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "getting-started"

msgctxt "URL Slug"
msgid "datenschutz-leitfaden"
msgstr "privacy-guide"
`;

    const mixedDePo = `
msgctxt "URL Slug"
msgid "guides"
msgstr "anleitungen"

msgctxt "URL Slug"
msgid "legal"
msgstr "rechtliches"

msgctxt "URL Slug"
msgid "getting-started"
msgstr "erste-schritte"

msgctxt "URL Slug"
msgid "datenschutz-leitfaden"
msgstr "datenschutz-leitfaden"

msgctxt "URL Slug"
msgid "impressum"
msgstr "impressum"
`;

    const manifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: mixedEntries,
      catalogs: {
        en: parsePoCatalog(mixedEnPo),
        de: parsePoCatalog(mixedDePo),
      },
      missingTranslationPolicy: "fallback",
    });

    expect(manifest.hasErrors).toBe(false);
    // Symmetric forward and reverse lookup for German-authored entry.
    expect(manifest.forwardPathname("guide.privacy", "de")).toBe(
      "/anleitungen/datenschutz-leitfaden",
    );
    expect(manifest.forwardPathname("guide.privacy", "en")).toBe("/guides/privacy-guide");
    expect(manifest.reverseMatch("en", "/guides/privacy-guide")).toStrictEqual({
      pageId: "guide.privacy",
      params: {},
    });
    expect(manifest.reverseMatch("de", "/anleitungen/datenschutz-leitfaden")).toStrictEqual({
      pageId: "guide.privacy",
      params: {},
    });

    // Missing `en` translation on a `de`-authored entry falls back to its own `de` source slug.
    expect(manifest.forwardPathname("legal.imprint", "de")).toBe("/rechtliches/impressum");
    expect(manifest.forwardPathname("legal.imprint", "en")).toBe("/legal/impressum");
    expect(manifest.diagnostics).toStrictEqual([
      {
        code: "missing-translation",
        severity: "warning",
        locale: "en",
        pageId: "legal.imprint",
        sourceSegment: "impressum",
        policy: "fallback",
      },
    ]);

    // Switching locales from the German-authored page targets the localized English URL.
    const privacyClientPayload = buildPageClientPayload(manifest, routeControls, {
      pageId: "guide.privacy",
      currentLocale: "de",
    });
    expect(privacyClientPayload.alternates).toStrictEqual({
      en: "/en/guides/privacy-guide",
      de: "/de/anleitungen/datenschutz-leitfaden",
    });
  });

  it("measures output size, maintenance touchpoints, and link correctness against the documented recipe", () => {
    type EvalLocale = "en" | "de" | "fr";
    const scaledLocales = ["en", "de", "fr"] as const;
    const scaledControls = defineLocaleControls({
      locales: scaledLocales,
      defaultLocale: "en",
    });

    // Build a realistic 100-entry static site (1 parameterized product route + 99 MDX guides)
    // across 3 locales to compare scaling behavior deterministically.
    const scaledEntries: Array<SiteRouteEntry<EvalLocale>> = [
      {
        kind: "pattern",
        pageId: "product.detail",
        sourceLocale: "en",
        pattern: "/products/:slug",
      },
    ];
    const enCatalog = new Map<string, string>([
      [poKey(URL_SLUG_CONTEXT, "products"), "products"],
      [poKey(URL_SLUG_CONTEXT, "guides"), "guides"],
    ]);
    const deCatalog = new Map<string, string>([
      [poKey(URL_SLUG_CONTEXT, "products"), "produkte"],
      [poKey(URL_SLUG_CONTEXT, "guides"), "anleitungen"],
    ]);
    const frCatalog = new Map<string, string>([
      [poKey(URL_SLUG_CONTEXT, "products"), "produits"],
      [poKey(URL_SLUG_CONTEXT, "guides"), "guides-pratiques"],
    ]);

    for (let index = 1; index <= 99; index += 1) {
      const padded = String(index).padStart(3, "0");
      const slug = `workflow-topic-${padded}`;
      scaledEntries.push({
        kind: "mdx",
        pageId: `guide.topic-${padded}`,
        sourceLocale: "en",
        filePath: `content/guides/${slug}.mdx`,
        prefixPattern: "/guides",
        frontmatter: { slug },
      });
      enCatalog.set(poKey(URL_SLUG_CONTEXT, slug), slug);
      deCatalog.set(poKey(URL_SLUG_CONTEXT, slug), `ablauf-thema-${padded}`);
      frCatalog.set(poKey(URL_SLUG_CONTEXT, slug), `flux-sujet-${padded}`);
    }

    const scaledManifest = buildLocalizedRouteManifest({
      locales: scaledLocales,
      entries: scaledEntries,
      catalogs: { en: enCatalog, de: deCatalog, fr: frCatalog },
    });
    expect(scaledManifest.hasErrors).toBe(false);

    // 0. Baseline fixture (4 entries * 2 locales):
    const baseManifest = buildLocalizedRouteManifest({
      locales: ["en", "de"] as const,
      entries: BASE_FIXTURE_ENTRIES,
      catalogs: {
        en: parsePoCatalog(EN_PO),
        de: parsePoCatalog(DE_PO),
      },
    });
    const baseManualForwardBytes = measureJsonBytes(baseManifest.serialize().forward);
    const baseBuildManifestBytes = measureJsonBytes(baseManifest.serialize());
    const baseClientAlternatesBytes = measureJsonBytes(
      buildPageClientPayload(baseManifest, routeControls, {
        pageId: "guide.getting-started",
        currentLocale: "de",
      }).alternates,
    );
    expect(baseManualForwardBytes).toBe(328);
    expect(baseBuildManifestBytes).toBe(825);
    expect(baseClientAlternatesBytes).toBe(73);

    // 1. Baseline A: Documented unlocalized recipe (`defineLocaleControls` only).
    const baselineAClientRouteTableBytes = 0;

    // 2. Baseline B: Naive manual localized route map imported into client layout/switcher.
    const manualClientRouteMap = scaledManifest.serialize().forward;
    const baselineBClientRouteTableBytes = measureJsonBytes(manualClientRouteMap);

    // 3. Evaluated Option C: Build-only full manifest + constant-size per-page client alternates.
    const buildOnlyManifestBytes = measureJsonBytes(scaledManifest.serialize());
    const perPagePayload = buildPageClientPayload(scaledManifest, scaledControls, {
      pageId: "guide.topic-042",
      currentLocale: "de",
    });
    const optionCClientAlternatesBytes = measureJsonBytes(perPagePayload.alternates);

    // Deterministic size assertions proving O(locales) client payload vs O(pages * locales):
    expect(baselineAClientRouteTableBytes).toBe(0);
    expect(baselineBClientRouteTableBytes).toBe(13_058);
    expect(buildOnlyManifestBytes).toBe(28_182);
    expect(optionCClientAlternatesBytes).toBe(121);
    // Client payload reduction vs shipping the full static route map is 99.07% at 100 pages * 3 locales.
    expect(optionCClientAlternatesBytes / baselineBClientRouteTableBytes).toBeLessThan(0.01);

    // Maintenance check: shared static prefix `"guides"` is translated once per locale in PO,
    // not repeated 99 times as in a manual per-route table.
    const extractedUnits = extractUrlSlugUnits(scaledEntries);
    expect(extractedUnits).toHaveLength(101); // 2 static segments (`products`, `guides`) + 99 MDX slugs

    // Link correctness check across all 99 MDX pages in all 3 locales (297 canonical pages):
    let validManifestAlternateLinks = 0;
    let totalAlternateLinks = 0;
    let naiveSeoLinksBrokenCrossLocale = 0;

    for (let index = 1; index <= 99; index += 1) {
      const pageId = `guide.topic-${String(index).padStart(3, "0")}`;
      for (const locale of scaledLocales) {
        const payload = buildPageClientPayload(scaledManifest, scaledControls, {
          pageId,
          currentLocale: locale,
        });
        for (const [altLocale, altHref] of Object.entries(payload.alternates) as Array<
          [EvalLocale, string]
        >) {
          totalAlternateLinks += 1;
          const resolved = resolveLocalizedRequest(scaledManifest, scaledControls, {
            strategy: "route",
            pathname: altHref,
          });
          if (resolved.locale === altLocale && resolved.match?.pageId === pageId) {
            validManifestAlternateLinks += 1;
          }
        }

        // Compare against calling `controls.seoLinks()` directly with a localized path:
        const currentPathname = scaledManifest.forwardPathname(pageId, locale)!;
        const naiveLinks = scaledControls.seoLinks({ locale, pathname: currentPathname });
        for (const link of naiveLinks) {
          if (
            link.rel === "alternate" &&
            link.hrefLang !== "x-default" &&
            link.hrefLang !== locale
          ) {
            const resolved = resolveLocalizedRequest(scaledManifest, scaledControls, {
              strategy: "route",
              pathname: link.href,
            });
            if (resolved.match === null) {
              naiveSeoLinksBrokenCrossLocale += 1;
            }
          }
        }
      }
    }

    expect(totalAlternateLinks).toBe(99 * 3 * 3);
    expect(validManifestAlternateLinks).toBe(totalAlternateLinks);
    // Every cross-locale alternate generated by naive `controls.seoLinks()` on localized paths
    // fails reverse lookup (297 pages * 2 other locales = 594 broken links).
    expect(naiveSeoLinksBrokenCrossLocale).toBe(99 * 3 * 2);
  });
});
