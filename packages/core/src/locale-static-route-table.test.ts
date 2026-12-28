import { describe, expect, it } from "vitest";
import { defineLocaleControls, type LocaleSeoLink, type LocaleSwitchItem } from "./locale";

type Locale = "en" | "de";
type PageId = "root" | "team" | "legal";

interface StaticPageDefinition {
  /** Stable page ID / content key, independent of locale prefix and output file layout. */
  readonly id: PageId;
  /** Locale-neutral route pathname before prefixing and trailing-slash normalization. */
  readonly routePath: string;
  /** Languages exported by the host for this page. */
  readonly availableLocales: readonly Locale[];
}

interface HostLocaleSwitchItem extends LocaleSwitchItem<Locale> {
  readonly available: boolean;
  readonly href: string | null;
}

interface GeneratedStaticPage {
  readonly id: PageId;
  readonly locale: Locale;
  readonly publicPath: string;
  readonly canonicalUrl: string;
  readonly exportedFile: string;
  readonly switches: readonly HostLocaleSwitchItem[];
  readonly seoLinks: readonly LocaleSeoLink<Locale>[];
}

interface HostRedirectRule {
  readonly from: string;
  readonly status: 301 | 302;
  readonly to: string;
  readonly vary?: "Accept-Language";
}

type HostResolution =
  | {
      readonly status: 200;
      readonly pageId: PageId;
      readonly locale: Locale;
      readonly exportedFile: string;
    }
  | {
      readonly status: 301 | 302;
      readonly location: string;
      readonly vary?: "Accept-Language";
    }
  | {
      readonly status: 404;
      readonly reason: "unavailable-translation" | "unknown-route";
    };

interface BrokenExportLink {
  readonly source: string;
  readonly kind: "page" | "switch" | "canonical" | "alternate" | "redirect";
  readonly href: string;
  readonly expectedFile: string;
}

const SITE_ORIGIN = "https://example.com";

const locales = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
});

const ROUTE_TABLE: readonly StaticPageDefinition[] = [
  { id: "root", routePath: "/", availableLocales: ["en", "de"] },
  { id: "team", routePath: "/team", availableLocales: ["en", "de"] },
  // Statutory German legal notice: intentionally unavailable in English.
  { id: "legal", routePath: "/legal", availableLocales: ["de"] },
];

const PAGES_BY_ID = new Map<PageId, StaticPageDefinition>(
  ROUTE_TABLE.map((entry) => [entry.id, entry]),
);

const PAGES_BY_ROUTE_PATH = new Map<string, StaticPageDefinition>(
  ROUTE_TABLE.map((entry) => [entry.routePath, entry]),
);

function getPage(id: PageId): StaticPageDefinition {
  const entry = PAGES_BY_ID.get(id);
  if (!entry) {
    throw new Error(`Unknown page ID: ${id}`);
  }
  return entry;
}

/**
 * Host trailing-slash policy for static directory exports (`<path>/index.html`).
 * `defineLocaleControls` strips trailing slashes in route mode (`/en`, `/de/team`),
 * so the host normalizes emitted public paths to a single trailing slash.
 */
function ensureTrailingSlash(pathname: string): string {
  const collapsed = pathname.replace(/\/+/gu, "/");
  if (collapsed === "" || collapsed === "/") {
    return "/";
  }
  return collapsed.endsWith("/") ? collapsed : `${collapsed}/`;
}

function normalizeRouteLookupPath(pathname: string): string {
  const collapsed = pathname.replace(/\/+/gu, "/");
  if (collapsed === "" || collapsed === "/") {
    return "/";
  }
  return collapsed.endsWith("/") ? collapsed.slice(0, -1) : collapsed;
}

function emitPublicPath(pageId: PageId, locale: Locale): string {
  const page = getPage(pageId);
  if (!page.availableLocales.includes(locale)) {
    throw new Error(`Page "${pageId}" is not available in locale "${locale}".`);
  }
  const prefixed = locales.canonicalUrl({ locale, pathname: page.routePath });
  return ensureTrailingSlash(prefixed);
}

function publicUrlToExportedFile(href: string, origin = SITE_ORIGIN): string {
  const url = new URL(href, origin);
  if (url.origin !== origin) {
    throw new Error(`Unexpected origin for static export link: ${href}`);
  }
  return url.pathname.endsWith("/") ? `${url.pathname}index.html` : `${url.pathname}.html`;
}

function buildLocaleSwitches(
  pageId: PageId,
  currentLocale: Locale,
): readonly HostLocaleSwitchItem[] {
  const page = getPage(pageId);
  return locales.switchItems({ currentLocale }).map((item) => {
    const available = page.availableLocales.includes(item.locale);
    return {
      ...item,
      available,
      href: available ? emitPublicPath(pageId, item.locale) : null,
    };
  });
}

function buildPageSeoLinks(
  pageId: PageId,
  currentLocale: Locale,
): readonly LocaleSeoLink<Locale>[] {
  const page = getPage(pageId);
  if (!page.availableLocales.includes(currentLocale)) {
    throw new Error(`Cannot emit SEO links for unavailable page "${pageId}" (${currentLocale}).`);
  }

  // Only emit x-default when the default locale actually exists for this page;
  // otherwise omit x-default instead of pointing search engines at a 404.
  const xDefaultLocale = page.availableLocales.includes(locales.defaultLocale)
    ? locales.defaultLocale
    : false;

  return locales
    .seoLinks({
      locale: currentLocale,
      pathname: page.routePath,
      xDefaultLocale,
    })
    .filter(
      (link) =>
        link.rel === "canonical" ||
        link.hrefLang === "x-default" ||
        page.availableLocales.includes(link.hrefLang),
    )
    .map((link) => ({
      ...link,
      href: new URL(ensureTrailingSlash(link.href), SITE_ORIGIN).href,
    }));
}

function buildPageSuggestion(
  pageId: PageId,
  options: {
    currentLocale: Locale;
    acceptLanguageHeader?: string | null;
    cookieHeader?: string | null;
  },
) {
  const page = getPage(pageId);
  const suggestion = locales.suggest({
    currentLocale: options.currentLocale,
    acceptLanguageHeader: options.acceptLanguageHeader,
    cookieHeader: options.cookieHeader,
    pathname: emitPublicPath(pageId, options.currentLocale),
  });
  if (!suggestion || !page.availableLocales.includes(suggestion.recommendedLocale)) {
    return null;
  }
  return {
    ...suggestion,
    recommendedUrl: ensureTrailingSlash(suggestion.recommendedUrl),
  };
}

function generateStaticSite(): readonly GeneratedStaticPage[] {
  const pages: GeneratedStaticPage[] = [];
  for (const page of ROUTE_TABLE) {
    for (const locale of page.availableLocales) {
      const publicPath = emitPublicPath(page.id, locale);
      const seoLinks = buildPageSeoLinks(page.id, locale);
      const canonical = seoLinks.find((link) => link.rel === "canonical");
      pages.push({
        id: page.id,
        locale,
        publicPath,
        canonicalUrl: canonical!.href,
        exportedFile: publicUrlToExportedFile(publicPath),
        switches: buildLocaleSwitches(page.id, locale),
        seoLinks,
      });
    }
  }
  return pages;
}

/**
 * Host-owned request and redirect policy for static hosting or edge middleware.
 * Handles unprefixed inbound links, trailing-slash normalization, and 404s for
 * unavailable translations.
 */
function resolveHostRequest(
  rawPathname: string,
  options: { search?: string; acceptLanguageHeader?: string | null; negotiateRoot?: boolean } = {},
): HostResolution {
  const search = options.search ?? "";
  const routeLocale = locales.extractLocaleFromPath(rawPathname);

  if (!routeLocale) {
    const logicalPath = normalizeRouteLookupPath(rawPathname);
    const unprefixedPage = PAGES_BY_ROUTE_PATH.get(logicalPath);
    if (!unprefixedPage) {
      return { status: 404, reason: "unknown-route" };
    }

    if (unprefixedPage.id === "root" && options.negotiateRoot) {
      const preferred = locales.preferredLocale(options.acceptLanguageHeader);
      const targetLocale = unprefixedPage.availableLocales.includes(preferred)
        ? preferred
        : locales.defaultLocale;
      return {
        status: 302,
        location: `${emitPublicPath(unprefixedPage.id, targetLocale)}${search}`,
        vary: "Accept-Language",
      };
    }

    const fallbackLocale = unprefixedPage.availableLocales.includes(locales.defaultLocale)
      ? locales.defaultLocale
      : unprefixedPage.availableLocales[0]!;
    return {
      status: 301,
      location: `${emitPublicPath(unprefixedPage.id, fallbackLocale)}${search}`,
    };
  }

  const normalizedPrefixed = normalizeRouteLookupPath(rawPathname);
  const withoutLocale = normalizedPrefixed.slice(`/${routeLocale}`.length) || "/";
  const page = PAGES_BY_ROUTE_PATH.get(withoutLocale);
  if (!page) {
    return { status: 404, reason: "unknown-route" };
  }

  if (!page.availableLocales.includes(routeLocale)) {
    return { status: 404, reason: "unavailable-translation" };
  }

  const canonicalPath = emitPublicPath(page.id, routeLocale);
  if (rawPathname !== canonicalPath) {
    return {
      status: 301,
      location: `${canonicalPath}${search}`,
    };
  }

  return {
    status: 200,
    pageId: page.id,
    locale: routeLocale,
    exportedFile: publicUrlToExportedFile(canonicalPath),
  };
}

function verifyExportedLinks(
  pages: readonly GeneratedStaticPage[],
  redirects: readonly HostRedirectRule[],
  exportedFiles: ReadonlySet<string>,
): readonly BrokenExportLink[] {
  const broken: BrokenExportLink[] = [];
  const check = (source: string, kind: BrokenExportLink["kind"], href: string) => {
    const expectedFile = publicUrlToExportedFile(href);
    if (!exportedFiles.has(expectedFile)) {
      broken.push({ source, kind, href, expectedFile });
    }
  };

  for (const page of pages) {
    const source = `${page.id}:${page.locale}`;
    check(source, "page", page.publicPath);
    for (const item of page.switches) {
      if (item.href !== null) {
        check(source, "switch", item.href);
      }
    }
    for (const link of page.seoLinks) {
      check(source, link.rel, link.href);
    }
  }

  for (const redirect of redirects) {
    check(`redirect:${redirect.from}`, "redirect", redirect.to);
  }

  return broken;
}

describe("static multilingual route table with defineLocaleControls", () => {
  const generatedPages = generateStaticSite();
  const pageByKey = new Map(generatedPages.map((page) => [`${page.id}:${page.locale}`, page]));
  const hostRedirects: readonly HostRedirectRule[] = [
    { from: "/", status: 301, to: "/en/" },
    { from: "/team", status: 301, to: "/en/team/" },
    { from: "/team/", status: 301, to: "/en/team/" },
    { from: "/legal", status: 301, to: "/de/legal/" },
    { from: "/en", status: 301, to: "/en/" },
    { from: "/de", status: 301, to: "/de/" },
    { from: "/en/team", status: 301, to: "/en/team/" },
    { from: "/de/team", status: 301, to: "/de/team/" },
    { from: "/de/legal", status: 301, to: "/de/legal/" },
  ];

  it("separates stable page IDs from emitted public paths and exported static files", () => {
    // Stable content key `root` emits `/en/` and `/de/`, never `/en/root/`.
    expect(pageByKey.get("root:en")?.publicPath).toBe("/en/");
    expect(pageByKey.get("root:de")?.publicPath).toBe("/de/");

    // Stable content key `team` is distinct from its prefixed public paths and exported files.
    expect(pageByKey.get("team:en")?.publicPath).toBe("/en/team/");
    expect(pageByKey.get("team:de")?.publicPath).toBe("/de/team/");
    expect(pageByKey.get("team:en")?.exportedFile).toBe("/en/team/index.html");
    expect(pageByKey.get("team:de")?.exportedFile).toBe("/de/team/index.html");

    // `legal` exists only in German; no English page or file is emitted.
    expect(pageByKey.get("legal:de")?.publicPath).toBe("/de/legal/");
    expect(pageByKey.get("legal:de")?.exportedFile).toBe("/de/legal/index.html");
    expect(pageByKey.has("legal:en")).toBe(false);
  });

  it("emits locale switches, canonical URLs, reciprocal alternates, and x-default for every available translation", () => {
    expect(pageByKey.get("root:en")?.switches).toStrictEqual([
      {
        locale: "en",
        active: true,
        label: "English",
        testId: "locale-switch-en",
        available: true,
        href: "/en/",
      },
      {
        locale: "de",
        active: false,
        label: "Deutsch",
        testId: "locale-switch-de",
        available: true,
        href: "/de/",
      },
    ]);
    expect(pageByKey.get("root:de")?.switches).toStrictEqual([
      {
        locale: "en",
        active: false,
        label: "English",
        testId: "locale-switch-en",
        available: true,
        href: "/en/",
      },
      {
        locale: "de",
        active: true,
        label: "Deutsch",
        testId: "locale-switch-de",
        available: true,
        href: "/de/",
      },
    ]);

    expect(pageByKey.get("root:en")?.seoLinks).toStrictEqual([
      { rel: "canonical", href: "https://example.com/en/" },
      { rel: "alternate", hrefLang: "en", href: "https://example.com/en/" },
      { rel: "alternate", hrefLang: "de", href: "https://example.com/de/" },
      { rel: "alternate", hrefLang: "x-default", href: "https://example.com/en/" },
    ]);
    expect(pageByKey.get("root:de")?.seoLinks).toStrictEqual([
      { rel: "canonical", href: "https://example.com/de/" },
      { rel: "alternate", hrefLang: "en", href: "https://example.com/en/" },
      { rel: "alternate", hrefLang: "de", href: "https://example.com/de/" },
      { rel: "alternate", hrefLang: "x-default", href: "https://example.com/en/" },
    ]);

    expect(pageByKey.get("team:en")?.switches).toStrictEqual([
      {
        locale: "en",
        active: true,
        label: "English",
        testId: "locale-switch-en",
        available: true,
        href: "/en/team/",
      },
      {
        locale: "de",
        active: false,
        label: "Deutsch",
        testId: "locale-switch-de",
        available: true,
        href: "/de/team/",
      },
    ]);
    expect(pageByKey.get("team:de")?.switches).toStrictEqual([
      {
        locale: "en",
        active: false,
        label: "English",
        testId: "locale-switch-en",
        available: true,
        href: "/en/team/",
      },
      {
        locale: "de",
        active: true,
        label: "Deutsch",
        testId: "locale-switch-de",
        available: true,
        href: "/de/team/",
      },
    ]);

    expect(pageByKey.get("team:en")?.seoLinks).toStrictEqual([
      { rel: "canonical", href: "https://example.com/en/team/" },
      { rel: "alternate", hrefLang: "en", href: "https://example.com/en/team/" },
      { rel: "alternate", hrefLang: "de", href: "https://example.com/de/team/" },
      { rel: "alternate", hrefLang: "x-default", href: "https://example.com/en/team/" },
    ]);
    expect(pageByKey.get("team:de")?.seoLinks).toStrictEqual([
      { rel: "canonical", href: "https://example.com/de/team/" },
      { rel: "alternate", hrefLang: "en", href: "https://example.com/en/team/" },
      { rel: "alternate", hrefLang: "de", href: "https://example.com/de/team/" },
      { rel: "alternate", hrefLang: "x-default", href: "https://example.com/en/team/" },
    ]);

    // `legal` is German-only: omit the missing `en` alternate and omit `x-default`.
    expect(pageByKey.get("legal:de")?.switches).toStrictEqual([
      {
        locale: "en",
        active: false,
        label: "English",
        testId: "locale-switch-en",
        available: false,
        href: null,
      },
      {
        locale: "de",
        active: true,
        label: "Deutsch",
        testId: "locale-switch-de",
        available: true,
        href: "/de/legal/",
      },
    ]);
    expect(pageByKey.get("legal:de")?.seoLinks).toStrictEqual([
      { rel: "canonical", href: "https://example.com/de/legal/" },
      { rel: "alternate", hrefLang: "de", href: "https://example.com/de/legal/" },
    ]);

    // Verify hreflang reciprocity across every emitted page in the site.
    const pageByCanonical = new Map(generatedPages.map((page) => [page.canonicalUrl, page]));
    for (const page of generatedPages) {
      const alternates = page.seoLinks.filter(
        (link): link is { rel: "alternate"; hrefLang: Locale; href: string } =>
          link.rel === "alternate" && link.hrefLang !== "x-default",
      );
      expect(
        alternates.some((link) => link.hrefLang === page.locale && link.href === page.canonicalUrl),
      ).toBe(true);

      for (const alternate of alternates) {
        const peer = pageByCanonical.get(alternate.href);
        expect(peer).toBeDefined();
        expect(peer?.id).toBe(page.id);
        expect(
          peer?.seoLinks.some(
            (peerLink) =>
              peerLink.rel === "alternate" &&
              peerLink.hrefLang === page.locale &&
              peerLink.href === page.canonicalUrl,
          ),
        ).toBe(true);
      }
    }
  });

  it("normalizes trailing slashes in host routing on top of slashless helper output", () => {
    // `defineLocaleControls` always emits slashless paths in route mode.
    expect(locales.canonicalUrl({ locale: "en", pathname: "/" })).toBe("/en");
    expect(locales.canonicalUrl({ locale: "de", pathname: "/team/" })).toBe("/de/team");
    expect(locales.replaceLocaleInPath("/en/team/", "de")).toBe("/de/team");

    // The host redirects non-canonical slash forms to its canonical trailing-slash URL.
    expect(resolveHostRequest("/en")).toStrictEqual({ status: 301, location: "/en/" });
    expect(resolveHostRequest("/en/team", { search: "?ref=nav" })).toStrictEqual({
      status: 301,
      location: "/en/team/?ref=nav",
    });
    expect(resolveHostRequest("/de/team///")).toStrictEqual({
      status: 301,
      location: "/de/team/",
    });
    expect(resolveHostRequest("/de/team/")).toStrictEqual({
      status: 200,
      pageId: "team",
      locale: "de",
      exportedFile: "/de/team/index.html",
    });
  });

  it("handles existing unprefixed inbound links with host-owned redirects", () => {
    expect(locales.extractLocaleFromPath("/team")).toBeNull();
    expect(resolveHostRequest("/team")).toStrictEqual({ status: 301, location: "/en/team/" });
    expect(resolveHostRequest("/team/", { search: "?utm_source=blog" })).toStrictEqual({
      status: 301,
      location: "/en/team/?utm_source=blog",
    });

    // Root supports either a static default redirect or edge Accept-Language negotiation.
    expect(resolveHostRequest("/")).toStrictEqual({ status: 301, location: "/en/" });
    expect(
      resolveHostRequest("/", { acceptLanguageHeader: "de-AT,en;q=0.8", negotiateRoot: true }),
    ).toStrictEqual({
      status: 302,
      location: "/de/",
      vary: "Accept-Language",
    });

    // Unprefixed `/legal` never redirects to a non-existent `/en/legal/`.
    expect(resolveHostRequest("/legal")).toStrictEqual({ status: 301, location: "/de/legal/" });
  });

  it("keeps unavailable translations out of responses and browser suggestions", () => {
    expect(resolveHostRequest("/en/legal/")).toStrictEqual({
      status: 404,
      reason: "unavailable-translation",
    });
    expect(resolveHostRequest("/en/legal")).toStrictEqual({
      status: 404,
      reason: "unavailable-translation",
    });

    // Raw `suggest()` does not know page availability; the host gates it with the route table.
    expect(
      locales.suggest({
        currentLocale: "de",
        acceptLanguageHeader: "en-US,en;q=0.9",
        pathname: "/de/legal/",
      }),
    ).toMatchObject({
      recommendedLocale: "en",
      recommendedUrl: "/en/legal",
    });
    expect(
      buildPageSuggestion("legal", {
        currentLocale: "de",
        acceptLanguageHeader: "en-US,en;q=0.9",
      }),
    ).toBeNull();
    expect(
      buildPageSuggestion("team", {
        currentLocale: "de",
        acceptLanguageHeader: "en-US,en;q=0.9",
      }),
    ).toMatchObject({
      recommendedLocale: "en",
      recommendedUrl: "/en/team/",
    });
  });

  it("validates every generated link against the exported file set and catches missing destinations", () => {
    const completeExport = new Set([
      "/en/index.html",
      "/de/index.html",
      "/en/team/index.html",
      "/de/team/index.html",
      "/de/legal/index.html",
    ]);

    expect(verifyExportedLinks(generatedPages, hostRedirects, completeExport)).toStrictEqual([]);

    // Simulate a build that forgot to export `/de/team/index.html`.
    const incompleteExport = new Set(completeExport);
    incompleteExport.delete("/de/team/index.html");

    const missing = verifyExportedLinks(generatedPages, hostRedirects, incompleteExport);
    expect(missing).toStrictEqual([
      {
        source: "team:en",
        kind: "switch",
        href: "/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "team:en",
        kind: "alternate",
        href: "https://example.com/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "team:de",
        kind: "page",
        href: "/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "team:de",
        kind: "switch",
        href: "/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "team:de",
        kind: "canonical",
        href: "https://example.com/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "team:de",
        kind: "alternate",
        href: "https://example.com/de/team/",
        expectedFile: "/de/team/index.html",
      },
      {
        source: "redirect:/de/team",
        kind: "redirect",
        href: "/de/team/",
        expectedFile: "/de/team/index.html",
      },
    ]);

    // Also prove why host availability filtering is required on `seoLinks()`:
    // calling `locales.seoLinks()` unfiltered for `legal` points at missing `/en/legal/index.html`.
    const unfilteredLegalLinks = locales
      .seoLinks({ locale: "de", pathname: "/legal" })
      .map((link) => ({
        ...link,
        href: new URL(ensureTrailingSlash(link.href), SITE_ORIGIN).href,
      }));
    const unfilteredTargetsMissing = unfilteredLegalLinks
      .filter((link) => !completeExport.has(publicUrlToExportedFile(link.href)))
      .map((link) => ({
        rel: link.rel,
        hrefLang: "hrefLang" in link ? link.hrefLang : undefined,
        expectedFile: publicUrlToExportedFile(link.href),
      }));
    expect(unfilteredTargetsMissing).toStrictEqual([
      { rel: "alternate", hrefLang: "en", expectedFile: "/en/legal/index.html" },
      { rel: "alternate", hrefLang: "x-default", expectedFile: "/en/legal/index.html" },
    ]);
  });
});
