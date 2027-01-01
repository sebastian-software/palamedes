import { describe, expect, it } from "vitest";
import { defineLocaleControls } from "./locale";
import {
  createRouteManifest,
  createSvelteKitReroute,
  createTanStackRewrite,
  defineRoute,
  diffPublishedRoutes,
  expandLocalizedRoutes,
  validateRouteManifest,
  type CanonicalRouteEntry,
  type PublishedRouteSnapshot,
  type RouteManifestData,
} from "./routes";

const baseManifestData = {
  locales: ["en", "de", "fr"] as const,
  sourceLocale: "en" as const,
  segmentsByLocale: {
    en: {
      products: "products",
      pricing: "pricing",
      about: "about",
      blog: "blog",
      guides: "guides",
      imprint: "imprint",
      team: "team",
    },
    de: {
      products: "produkte",
      pricing: "preise",
      about: "über-uns",
      blog: "blog",
      guides: "anleitungen",
      imprint: "impressum",
      team: "team",
    },
    fr: {
      products: "produits",
      pricing: "tarifs",
      about: "a-propos",
      blog: "blog",
      guides: "guides",
      imprint: "mentions-legales",
      team: "equipe",
    },
  },
  contentSlugsByLocale: {
    en: {
      "guide:intro": "getting-started",
      "guide:routing": "localized-routing",
      "legal:imprint": "imprint-notice",
    },
    de: {
      "guide:intro": "erste-schritte",
      "legal:imprint": "impressum-hinweis",
      "guide:umlaut": "überblick",
    },
    fr: {
      "guide:intro": "demarrage",
    },
  },
} satisfies RouteManifestData<"en" | "de" | "fr">;

describe("defineRoute", () => {
  it("acts as a pure identity function and preserves string literal types", () => {
    const productRoute = defineRoute("/products/:slug");
    const relativeRoute = defineRoute("pricing");
    const splatRoute = defineRoute("/docs/*");

    const literalCheck: "/products/:slug" = productRoute;
    expect(literalCheck).toBe("/products/:slug");
    expect(relativeRoute).toBe("pricing");
    expect(splatRoute).toBe("/docs/*");
  });
});

describe("validateRouteManifest & createRouteManifest", () => {
  it("localizes and delocalizes static, parameterized, and concrete paths", () => {
    const manifest = createRouteManifest(baseManifestData);

    expect(manifest.locales).toStrictEqual(["en", "de", "fr"]);
    expect(manifest.sourceLocale).toBe("en");

    // Static + dynamic router parameter syntaxes
    expect(manifest.localizePath("/products/:slug", "de")).toBe("/produkte/:slug");
    expect(manifest.localizePath("/products/$slug", "de")).toBe("/produkte/$slug");
    expect(manifest.localizePath("/products/[slug]", "de")).toBe("/produkte/[slug]");
    expect(manifest.localizePath("/guides/[...rest]", "de")).toBe("/anleitungen/[...rest]");
    expect(manifest.localizePath("/guides/[[optional]]", "de")).toBe("/anleitungen/[[optional]]");
    expect(manifest.localizePath("/products/*", "fr")).toBe("/produits/*");
    expect(manifest.localizePath("/products/*splat", "fr")).toBe("/produits/*splat");
    expect(manifest.localizePath("/products/$", "de")).toBe("/produkte/$");

    // Reverse pattern localization
    expect(manifest.delocalizePath("/produkte/:slug", "de")).toBe("/products/:slug");
    expect(manifest.delocalizePath("/produkte/$slug", "de")).toBe("/products/$slug");
    expect(manifest.delocalizePath("/produkte/[slug]", "de")).toBe("/products/[slug]");
    expect(manifest.delocalizePath("/anleitungen/[...rest]", "de")).toBe("/guides/[...rest]");
    expect(manifest.delocalizePath("/produits/*splat", "fr")).toBe("/products/*splat");

    // Concrete dynamic parameter values pass through cleanly
    expect(manifest.localizePath("/products/acme-chair", "de")).toBe("/produkte/acme-chair");
    expect(manifest.delocalizePath("/produkte/acme-chair", "de")).toBe("/products/acme-chair");

    // Leading/trailing slash, root, relative paths, and query/hash preservation
    expect(manifest.localizePath("/", "de")).toBe("/");
    expect(manifest.delocalizePath("/", "de")).toBe("/");
    expect(manifest.localizePath("", "de")).toBe("");
    expect(manifest.delocalizePath("", "de")).toBe("");
    expect(manifest.localizePath("/products/", "de")).toBe("/produkte/");
    expect(manifest.delocalizePath("/produkte/", "de")).toBe("/products/");
    expect(manifest.localizePath("products/:slug", "de")).toBe("produkte/:slug");
    expect(manifest.delocalizePath("produkte/:slug", "de")).toBe("products/:slug");
    expect(manifest.localizePath("/products/acme?tab=specs#reviews", "de")).toBe(
      "/produkte/acme?tab=specs#reviews",
    );
    expect(manifest.delocalizePath("/produkte/acme?tab=specs#reviews", "de")).toBe(
      "/products/acme?tab=specs#reviews",
    );

    // Identical segment shared across locales round-trips cleanly
    expect(manifest.localizePath("/blog/release-notes", "de")).toBe("/blog/release-notes");
    expect(manifest.delocalizePath("/blog/release-notes", "de")).toBe("/blog/release-notes");

    // Untranslated static route passes through cleanly
    expect(manifest.localizePath("/health", "de")).toBe("/health");
    expect(manifest.delocalizePath("/health", "de")).toBe("/health");
  });

  it("translates canonical segments that a URL object percent-encodes", () => {
    const manifest = createRouteManifest({
      segmentsByLocale: { de: { "über-uns": "über-uns" }, en: { "über-uns": "about" } },
    });
    const { pathname } = new URL("https://example.com/über-uns");

    expect(pathname).toBe("/%C3%BCber-uns");
    expect(manifest.localizePath(pathname, "en")).toBe("/about");
  });

  it("rejects cross-locale segment mismatches in delocalizePath", () => {
    const manifest = createRouteManifest(baseManifestData);

    // English canonical segment requested under German locale -> null
    expect(manifest.delocalizePath("/products/acme-chair", "de")).toBeNull();
    // French localized segment requested under German locale -> null
    expect(manifest.delocalizePath("/produits/acme-chair", "de")).toBeNull();
    // German localized segment requested under English locale -> null
    expect(manifest.delocalizePath("/produkte/acme-chair", "en")).toBeNull();
    // German-only localized segment under French -> null
    expect(manifest.delocalizePath("/preise", "fr")).toBeNull();
  });

  it("decodes percent-encoded UTF-8 segments safely during reverse lookup", () => {
    const manifest = createRouteManifest(baseManifestData);

    expect(manifest.delocalizePath("/%C3%BCber-uns", "de")).toBe("/about");
    expect(manifest.delocalizePath("/%C3%BCber-uns", "en")).toBeNull();
    expect(manifest.delocalizeSlug("%C3%BCberblick", "de")).toBe("guide:umlaut");
    // Malformed percent encoding does not throw
    expect(manifest.delocalizePath("/produkte/%E0%A4%A", "de")).toBe("/products/%E0%A4%A");
  });

  it("supports server/build-side MDX slug lookup and mixed source locales (#1579)", () => {
    const manifest = createRouteManifest({
      locales: ["en", "de", "fr"] as const,
      sourceLocale: "en",
      segmentsByLocale: {
        en: { guides: "guides", legal: "legal" },
        de: { guides: "anleitungen", legal: "rechtliches" },
        fr: { guides: "guides", legal: "mentions" },
      },
      contentSlugsByLocale: {
        en: {
          // English-authored page
          "guide:intro": "getting-started",
          // German-authored statutory notice translated to English
          "legal:imprint": "imprint",
        },
        de: {
          "guide:intro": "erste-schritte",
          // German-authored page has explicit de entry
          "legal:imprint": "impressum",
        },
        fr: {
          "guide:intro": "demarrage",
          // legal:imprint unavailable in French
        },
      },
    });

    expect(manifest.localizeSlug("guide:intro", "en")).toBe("getting-started");
    expect(manifest.localizeSlug("guide:intro", "de")).toBe("erste-schritte");
    expect(manifest.localizeSlug("legal:imprint", "de")).toBe("impressum");
    expect(manifest.localizeSlug("legal:imprint", "en")).toBe("imprint");
    expect(manifest.localizeSlug("legal:imprint", "fr")).toBeNull();

    expect(manifest.delocalizeSlug("erste-schritte", "de")).toBe("guide:intro");
    expect(manifest.delocalizeSlug("impressum", "de")).toBe("legal:imprint");
    expect(manifest.delocalizeSlug("imprint", "en")).toBe("legal:imprint");
    expect(manifest.delocalizeSlug("getting-started", "de")).toBeNull();
    expect(manifest.delocalizeSlug("impressum", "fr")).toBeNull();
  });

  it("returns minimal per-page alternates and respects availableLocales", () => {
    const manifest = createRouteManifest(baseManifestData);

    expect(manifest.alternates("/products/acme-chair")).toStrictEqual({
      en: "/products/acme-chair",
      de: "/produkte/acme-chair",
      fr: "/produits/acme-chair",
    });

    expect(manifest.alternates("/imprint", { availableLocales: ["de"] })).toStrictEqual({
      de: "/impressum",
    });

    expect(manifest.alternates("/pricing", { availableLocales: ["en", "de"] })).toStrictEqual({
      en: "/pricing",
      de: "/preise",
    });
  });

  it("detects per-locale segment and content slug collisions", () => {
    const issues = validateRouteManifest({
      locales: ["en", "de"] as const,
      sourceLocale: "en",
      segmentsByLocale: {
        en: { products: "products", services: "services" },
        de: { products: "angebot", services: "angebot" },
      },
      contentSlugsByLocale: {
        en: { "post-1": "launch", "post-2": "changelog" },
        de: { "post-1": "neuigkeiten", "post-2": "neuigkeiten" },
      },
    });

    expect(issues).toStrictEqual([
      {
        code: "segment-collision",
        locale: "de",
        localizedSegment: "angebot",
        keys: ["products", "services"],
      },
      {
        code: "slug-collision",
        locale: "de",
        localizedSlug: "neuigkeiten",
        keys: ["post-1", "post-2"],
      },
    ]);

    expect(() =>
      createRouteManifest({
        segmentsByLocale: {
          en: { products: "products", services: "services" },
          de: { products: "angebot", services: "angebot" },
        },
      }),
    ).toThrow(/segment-collision.*angebot/u);
  });

  it("rejects invalid URL segments (slashes, query, hash, whitespace, params, dot segments)", () => {
    const invalidValues = [
      "",
      ".",
      "..",
      "a/b",
      "a\\b",
      "products?ref=1",
      "products#top",
      // The encoded form of `ä` would be a second name for the same URL.
      "%C3%A4",
      "my products",
      "line\nbreak",
      ":slug",
      "$slug",
      "[slug]",
      "[...rest]",
      "*",
      "*splat",
      "$",
    ];

    for (const bad of invalidValues) {
      const issues = validateRouteManifest({
        segmentsByLocale: {
          en: { products: "products" },
          de: { products: bad },
        },
      });
      expect(issues, `expected "${bad}" to be rejected`).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        code: "invalid-segment",
        locale: "de",
        scope: "segment",
        key: "products",
        value: bad,
      });
    }

    // Invalid content slug and missing explicit sourceLocale entry
    const slugAndLocaleIssues = validateRouteManifest({
      locales: ["en", "de"] as const,
      sourceLocale: "en",
      segmentsByLocale: {
        en: { products: "products" },
        de: { products: "produkte" },
      },
      contentSlugsByLocale: {
        de: { "guide:intro": "erste/schritte" },
      },
    });
    expect(slugAndLocaleIssues).toHaveLength(1);
    expect(slugAndLocaleIssues[0]).toMatchObject({
      code: "invalid-segment",
      locale: "de",
      scope: "content-slug",
      key: "guide:intro",
      value: "erste/schritte",
    });

    expect(() =>
      createRouteManifest({
        locales: ["en", "de"] as const,
        // @ts-expect-error Missing locale table exercised at runtime.
        segmentsByLocale: { en: { products: "products" } },
      }),
    ).toThrow(/missing-locale/u);
  });

  it("throws on unknown locales at runtime boundaries", () => {
    const manifest = createRouteManifest(baseManifestData);

    // @ts-expect-error Exercise untyped runtime callers.
    expect(() => manifest.localizePath("/products", "es")).toThrow("Unknown route manifest locale");
    // @ts-expect-error Exercise untyped runtime callers.
    expect(() => manifest.delocalizePath("/products", "es")).toThrow(
      "Unknown route manifest locale",
    );
    // @ts-expect-error Exercise untyped runtime callers.
    expect(() => manifest.localizeSlug("guide:intro", "es")).toThrow(
      "Unknown route manifest locale",
    );
    // @ts-expect-error Exercise untyped runtime callers.
    expect(() => manifest.delocalizeSlug("erste-schritte", "es")).toThrow(
      "Unknown route manifest locale",
    );
  });
});

describe("route patterns (`routes`)", () => {
  const routes = [
    "/products/:slug",
    "/products/compare",
    "/blog/:slug",
    "/tags/:tag",
    "/pricing",
    "/guides/[...path]",
  ];
  const data = {
    locales: ["en", "de"] as const,
    sourceLocale: "en" as const,
    segmentsByLocale: {
      en: {
        products: "products",
        compare: "compare",
        pricing: "pricing",
        blog: "blog",
        guides: "guides",
      },
      de: {
        products: "produkte",
        compare: "vergleich",
        pricing: "preise",
        blog: "blog",
        guides: "anleitungen",
      },
    },
  } satisfies RouteManifestData<"en" | "de">;
  const manifest = createRouteManifest({ ...data, routes });
  const withRoutes = (...patterns: string[]) => createRouteManifest({ ...data, routes: patterns });

  it("keeps parameter values that equal a known segment", () => {
    for (const [canonical, localized, locale] of [
      ["/blog/preise", "/blog/preise", "de"],
      ["/blog/pricing", "/blog/pricing", "de"],
      ["/products/pricing", "/produkte/pricing", "de"],
      ["/products/produkte/", "/produkte/produkte/", "de"],
      ["/tags/produkte", "/tags/produkte", "en"],
      ["/guides/products/pricing?q=blog", "/anleitungen/products/pricing?q=blog", "de"],
      ["/products/compare", "/produkte/vergleich", "de"],
      ["/pricing", "/preise", "de"],
    ] as const) {
      expect(manifest.localizePath(canonical, locale)).toBe(localized);
      expect(manifest.delocalizePath(localized, locale)).toBe(canonical);
    }
    expect(manifest.alternates("/products/pricing")).toStrictEqual({
      en: "/products/pricing",
      de: "/produkte/pricing",
    });
  });

  it("still rejects segments of another locale in static positions", () => {
    expect(manifest.delocalizePath("/products/pricing", "de")).toBeNull();
    expect(manifest.delocalizePath("/preise", "en")).toBeNull();
    // `compare` can't be a German product slug: `/products/compare` is the comparison page.
    expect(manifest.delocalizePath("/produkte/compare", "de")).toBeNull();
  });

  it("maps paths without a matching pattern segment by segment", () => {
    expect(manifest.localizePath("/health/pricing", "de")).toBe("/health/preise");
    expect(manifest.delocalizePath("/health/preise", "de")).toBe("/health/pricing");
    // A relative path is a part of a route, so no position in it is a known parameter.
    expect(manifest.localizePath("blog/pricing", "de")).toBe("blog/preise");
  });

  it("prefers static segments over parameters over splats from left to right", () => {
    const ranked = withRoutes("/*", "/:page/pricing", "/products/:slug", "/:page");

    expect(ranked.localizePath("/products/pricing", "de")).toBe("/produkte/pricing");
    expect(ranked.localizePath("/blog/pricing", "de")).toBe("/blog/preise");
    expect(ranked.localizePath("/pricing", "de")).toBe("/pricing");
    expect(ranked.localizePath("/products/pricing/blog", "de")).toBe("/products/pricing/blog");
    // Falls back from `/products/:slug` when a longer static match leads nowhere.
    expect(withRoutes("/products/compare/blog", "/:a/:b").localizePath("/products/x", "de")).toBe(
      "/products/x",
    );
  });

  it("understands the parameter syntax of the supported routers", () => {
    const expectations = [
      [[":slug", "$slug", "{$slug}", "[slug]", "[slug=word]"], ["/products/pricing"]],
      [
        [":slug?", "{-$slug}", "[[slug]]"],
        ["/products/pricing", "/products"],
      ],
      [
        ["*", "*path", "$", "{$}", "[...path]", "[[...path]]"],
        ["/products", "/products/pricing", "/products/pricing/blog/products"],
      ],
    ] as const;
    for (const [segments, paths] of expectations) {
      for (const segment of segments) {
        const router = withRoutes(`/products/${segment}`);
        for (const path of paths) {
          const localized = path.replace("/products", "/produkte");
          expect({ segment, path: router.localizePath(path, "de") }).toStrictEqual({
            segment,
            path: localized,
          });
          expect({ segment, path: router.delocalizePath(localized, "de") }).toStrictEqual({
            segment,
            path,
          });
        }
      }
    }
  });

  it("rejects patterns whose ranking differs between routers", () => {
    const issues = (route: string) => validateRouteManifest({ ...data, routes: [route] });

    for (const route of ["/guides/[...path]/compare", "/:lang?/products", "/*/*", "/a/$/:b?"]) {
      expect(issues(route)).toStrictEqual([
        {
          code: "invalid-route",
          route,
          reason: expect.stringMatching(/only supported at the end/u),
        },
      ]);
    }
    for (const route of ["/blog/pricing?", "/post-{$id}", "/v[version]", "/files/:path*", "/a?b"]) {
      expect(issues(route)).toStrictEqual([
        { code: "invalid-route", route, reason: expect.stringMatching(/plain text or a single/u) },
      ]);
    }
    expect(() => withRoutes("/*/products")).toThrow(/invalid-route.*\/\*\/products/u);
  });

  it("finds parameters regardless of case, like TanStack Router and React Router", () => {
    // Only the static segment decides where the slug is. Its own spelling stays for the router.
    expect(manifest.delocalizePath("/Blog/preise", "de")).toBe("/Blog/preise");
    expect(manifest.localizePath("/Blog/pricing", "de")).toBe("/Blog/pricing");
    expect(manifest.delocalizePath("/produkte/Compare", "de")).toBeNull();
    // The canonical URL isn't a German one, in any spelling.
    expect(manifest.delocalizePath("/Products/widget", "de")).toBeNull();
  });

  it("returns null if the router would open another route", () => {
    // German `gift` is `/poison`. In this spelling it isn't translated, but `/gift` would match.
    const friends = createRouteManifest({
      segmentsByLocale: {
        en: { gift: "gift", poison: "poison" },
        de: { gift: "geschenk", poison: "gift" },
      },
      routes: ["/gift", "/poison"],
    });
    expect(friends.delocalizePath("/gift", "de")).toBe("/poison");
    expect(friends.delocalizePath("/Gift", "de")).toBeNull();
  });

  it("keeps repeated slashes inside a path but not in front of it", () => {
    expect(manifest.delocalizePath("/anleitungen/a//pricing/", "de")).toBe("/guides/a//pricing/");
    expect(manifest.localizePath("/guides/a//pricing/", "de")).toBe("/anleitungen/a//pricing/");
    expect(manifest.localizePath("//products", "de")).toBe("/produkte");
    expect(manifest.delocalizePath("//", "de")).toBe("/");
  });

  it("matches percent-encoded segments", () => {
    const encoded = createRouteManifest({
      segmentsByLocale: {
        de: { "über-uns": "über-uns", größe: "größe" },
        en: { "über-uns": "about", größe: "size" },
      },
      routes: ["/über-uns/:topic"],
    });
    const { pathname } = new URL("https://example.com/über-uns/größe");

    expect(encoded.localizePath(pathname, "en")).toBe("/about/gr%C3%B6%C3%9Fe");
    expect(encoded.delocalizePath("/about/gr%C3%B6%C3%9Fe", "en")).toBe(
      "/über-uns/gr%C3%B6%C3%9Fe",
    );
  });

  it("expands nested route configs without treating child paths as full routes", () => {
    const pages = withRoutes("/:page", "/:page/:section");
    const [expanded] = expandLocalizedRoutes(
      pages,
      [{ path: "/products", file: "a.tsx", children: [{ path: "pricing", file: "b.tsx" }] }],
      { locales: ["de"] },
    );
    expect(expanded).toMatchObject({ path: "/de/produkte", children: [{ path: "preise" }] });
  });

  it("expands optional segments in the middle of a pattern", () => {
    const expanded = expandLocalizedRoutes(
      manifest,
      [
        { path: "/products/:id?/pricing", file: "a.tsx" },
        { path: "products?/compare?", file: "b.tsx" },
      ],
      { locales: ["de"] },
    );
    expect(expanded.map((route) => route.path)).toStrictEqual([
      "/de/produkte/:id?/preise",
      "de/produkte?/vergleich?",
    ]);
  });

  it("gives router hooks the parameter value from the URL", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de"] as const,
      defaultLocale: "en",
    });
    const rewrite = createTanStackRewrite(manifest, controls);
    const reroute = createSvelteKitReroute(manifest, controls);

    for (const [external, internal] of [
      ["/de/blog/preise", "/de/blog/preise"],
      ["/de/produkte/pricing", "/de/products/pricing"],
      ["/en/tags/produkte", "/en/tags/produkte"],
    ] as const) {
      const url = new URL(external, "https://example.com");
      const input = rewrite.input({ url }) as URL;
      expect(input.pathname).toBe(internal);
      expect((rewrite.output({ url: input }) as URL).pathname).toBe(external);
      expect(reroute({ url })).toBe(internal.slice(3));
    }
  });

  it("rejects malformed pattern lists", () => {
    for (const bad of ["/products/:slug", [1], {}]) {
      // @ts-expect-error Exercise untyped runtime callers.
      expect(() => createRouteManifest({ ...data, routes: bad })).toThrow(/routes must be/u);
    }
  });
});

describe("createTanStackRewrite", () => {
  const manifest = createRouteManifest(baseManifestData);

  it("round-trips output and input URLs with params, query, hash, and trailing slashes in route mode", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
    });
    const rewrite = createTanStackRewrite(manifest, controls);

    const internal = new URL("https://example.com/de/products/acme-chair?tab=specs#reviews");
    const external = rewrite.output({ url: internal });
    expect(external).toBeInstanceOf(URL);
    expect((external as URL).href).toBe(
      "https://example.com/de/produkte/acme-chair?tab=specs#reviews",
    );
    // Caller's URL object is never mutated
    expect(internal.pathname).toBe("/de/products/acme-chair");

    const restored = rewrite.input({ url: external as URL });
    expect((restored as URL).href).toBe(internal.href);

    // Trailing slash and locale root round-trip
    for (const raw of [
      "https://example.com/de",
      "https://example.com/de/",
      "https://example.com/fr/pricing/?plan=pro#faq",
    ]) {
      const start = new URL(raw);
      const out = rewrite.output({ url: start }) as URL;
      const back = rewrite.input({ url: out }) as URL;
      expect(back.href).toBe(start.href);
    }

    // Unprefixed paths pass through unchanged
    const apiUrl = new URL("https://example.com/api/health");
    expect(rewrite.input({ url: apiUrl })).toBe(apiUrl);
    expect(rewrite.output({ url: apiUrl })).toBe(apiUrl);
  });

  it("supports domain, subdomain, and tld strategies without path prefixes", () => {
    const domainControls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
      protocol: "https",
      hosts: {
        mode: "domain",
        locales: {
          en: "product.example",
          de: "mein-produkt.de",
          fr: "mon-produit.fr",
        },
      },
    });
    const domainRewrite = createTanStackRewrite(manifest, domainControls);

    const internal = new URL("https://mein-produkt.de/products/acme?color=blue#top");
    const external = domainRewrite.output({ url: internal }) as URL;
    expect(external.href).toBe("https://mein-produkt.de/produkte/acme?color=blue#top");
    expect((domainRewrite.input({ url: external }) as URL).href).toBe(internal.href);

    // Subdomain mode without explicit protocol (protocol-relative canonicalUrl)
    const subdomainControls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
      hosts: { mode: "subdomain" },
    });
    const subdomainRewrite = createTanStackRewrite(manifest, subdomainControls);
    const subIn = new URL("https://de.example.com/produkte/acme?v=2");
    expect((subdomainRewrite.input({ url: subIn }) as URL).href).toBe(
      "https://de.example.com/products/acme?v=2",
    );
    expect(
      (subdomainRewrite.output({ url: new URL("https://de.example.com/products/acme?v=2") }) as URL)
        .href,
    ).toBe(subIn.href);

    // TLD mode without explicit protocol
    const tldControls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
      hosts: { mode: "tld", defaultTld: "com", tld: { at: "de" } },
    });
    const tldRewrite = createTanStackRewrite(manifest, tldControls);
    const tldIn = new URL("https://example.at/preise?tier=team");
    expect((tldRewrite.input({ url: tldIn }) as URL).href).toBe(
      "https://example.at/pricing?tier=team",
    );
  });

  describe("with preserveLocalePrefix: false in route mode", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
    });
    const path = (result: URL | string): string => (result as URL).href.slice(19);
    const at = (pathname: string): { url: URL } => ({
      url: new URL(pathname, "https://example.com"),
    });

    it("restores the locale prefix that input removed", () => {
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
      });

      for (const [external, internal] of [
        ["/de/produkte/widget?tab=specs#reviews", "/products/widget?tab=specs#reviews"],
        ["/de/preise/", "/pricing/"],
        ["/de/health", "/health"],
        ["/de", "/"],
      ] as const) {
        expect(path(rewrite.input(at(external)))).toBe(internal);
        expect(path(rewrite.output(at(internal)))).toBe(external);
      }
      // `/de/` and `/de` are the same page, so its links use one form.
      expect(path(rewrite.input(at("/de/")))).toBe("/");
    });

    it("takes the locale of a public URL from its prefix", () => {
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
      });

      expect(path(rewrite.input(at("/fr/produits/widget")))).toBe("/products/widget");
    });

    it("keeps a first parameter that equals a locale", () => {
      // `/:country/pricing`, where `de` and `en` are countries as well.
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
      });

      for (const [external, internal] of [
        ["/de/en/preise", "/en/pricing"],
        ["/de/de/preise", "/de/pricing"],
        ["/de/de", "/de"],
      ] as const) {
        expect(path(rewrite.input(at(external)))).toBe(internal);
        expect(path(rewrite.output(at(internal)))).toBe(external);
      }
    });

    it("removes the prefix from mismatched URLs too, so output can correct them", () => {
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
      });

      expect(path(rewrite.input(at("/de/products/widget")))).toBe("/products/widget");
      expect(path(rewrite.output(at("/products/widget")))).toBe("/de/produkte/widget");
      // A French segment has no German form. The URL stays as it is, and the router finds no route.
      expect(path(rewrite.input(at("/de/produits/widget")))).toBe("/produits/widget");
      expect(path(rewrite.output(at("/produits/widget")))).toBe("/de/produits/widget");

      const strict = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
        onMismatch: ({ url }) => new URL("/404", url),
      });
      expect(path(strict.input(at("/de/products/widget")))).toBe("/404");
    });

    it("ignores repeated slashes in front of the locale", () => {
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale: () => "de",
      });

      expect(path(rewrite.input({ url: new URL("https://example.com//de/preise") }))).toBe(
        "/pricing",
      );
    });

    it("asks the resolver for URLs without a locale and accepts null", () => {
      const seen: string[] = [];
      const rewrite = createTanStackRewrite(manifest, controls, {
        preserveLocalePrefix: false,
        resolveLocale(url) {
          seen.push(url.pathname);
          return url.pathname.startsWith("/api/") ? null : "de";
        },
      });

      const api = at("/api/health");
      expect(rewrite.input(api)).toBe(api.url);
      expect(rewrite.output(api)).toBe(api.url);
      expect(path(rewrite.input(at("/produkte/widget")))).toBe("/products/widget");
      expect(seen).toStrictEqual(["/api/health", "/api/health", "/produkte/widget"]);
    });

    it("requires a resolver, because internal URLs have no locale", () => {
      expect(() =>
        createTanStackRewrite(manifest, controls, { preserveLocalePrefix: false }),
      ).toThrow(/requires resolveLocale/u);
      // With the locale in the host there is no prefix to restore.
      const subdomains = defineLocaleControls({
        locales: ["en", "de", "fr"] as const,
        defaultLocale: "en",
        hosts: { mode: "subdomain" },
      });
      expect(() =>
        createTanStackRewrite(manifest, subdomains, { preserveLocalePrefix: false }),
      ).not.toThrow();
    });
  });

  it("handles cross-locale mismatches cleanly with optional onMismatch hook", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
    });

    const defaultRewrite = createTanStackRewrite(manifest, controls);
    const mismatched = new URL("https://example.com/de/products/acme");
    expect(defaultRewrite.input({ url: mismatched })).toBe(mismatched);

    const strictRewrite = createTanStackRewrite(manifest, controls, {
      onMismatch: ({ url, locale }) => new URL(`/${locale}/404`, url.origin),
    });
    expect((strictRewrite.input({ url: mismatched }) as URL).pathname).toBe("/de/404");
  });
});

describe("createTanStackRewrite redirects", () => {
  const controls = defineLocaleControls({
    locales: ["en", "de", "fr"] as const,
    defaultLocale: "en",
  });
  // The German names of `a` and `b` are swapped.
  const segmentsByLocale = { en: { a: "a", b: "b" }, de: { a: "b", b: "a" }, fr: { a: "only-fr" } };

  it.each([
    ["with routes", ["/a/a", "/a/b"], "/de/A/a"],
    ["without routes", undefined, "/de/only-fr/a"],
  ])("never lead in a circle %s", (_, routes, entry) => {
    const swapped = createRouteManifest({ segmentsByLocale, routes });
    for (const options of [
      {},
      { preserveLocalePrefix: false, resolveLocale: () => "de" as const },
    ]) {
      const rewrite = createTanStackRewrite(swapped, controls, options);
      const next = (url: URL): URL => rewrite.output({ url: rewrite.input({ url }) as URL }) as URL;
      const once = next(new URL(entry, "https://example.com"));
      expect(next(once).href).toBe(once.href);
    }
  });
});

describe("custom locale resolvers with a host-based strategy", () => {
  it("leave a first parameter that equals the locale in place", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de"] as const,
      defaultLocale: "en",
      hosts: { mode: "subdomain" },
    });
    const manifest = createRouteManifest({
      segmentsByLocale: { en: { pricing: "pricing" }, de: { pricing: "preise" } },
      routes: ["/$country/pricing"],
    });
    const resolveLocale = () => "de" as const;
    const rewrite = createTanStackRewrite(manifest, controls, { resolveLocale });
    const url = new URL("https://de.example.com/de/preise");

    const internal = rewrite.input({ url }) as URL;
    expect(internal.pathname).toBe("/de/pricing");
    expect((rewrite.output({ url: internal }) as URL).href).toBe(url.href);
    expect(createSvelteKitReroute(manifest, controls, { resolveLocale })({ url })).toBe(
      "/de/pricing",
    );
  });
});

describe("createSvelteKitReroute", () => {
  const manifest = createRouteManifest(baseManifestData);

  it("rewrites incoming localized route URLs to canonical SvelteKit paths", () => {
    const controls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
    });
    const reroute = createSvelteKitReroute(manifest, controls);

    expect(reroute({ url: new URL("https://example.com/de/produkte/acme-chair?tab=1") })).toBe(
      "/products/acme-chair",
    );
    expect(reroute({ url: new URL("https://example.com/fr/tarifs") })).toBe("/pricing");
    expect(reroute({ url: new URL("https://example.com/de") })).toBe("/");
    expect(reroute({ url: new URL("https://example.com/de/") })).toBe("/");
    expect(reroute({ url: new URL("https://example.com/api/health") })).toBe("/api/health");

    // Cross-locale mismatch stays prefixed so canonical src/routes/products/[slug] 404s
    expect(reroute({ url: new URL("https://example.com/de/products/acme-chair") })).toBe(
      "/de/products/acme-chair",
    );
  });

  it("supports preserveLocalePrefix and domain/subdomain/tld strategies", () => {
    const routeControls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
    });
    const prefixedReroute = createSvelteKitReroute(manifest, routeControls, {
      preserveLocalePrefix: true,
    });
    expect(prefixedReroute({ url: new URL("https://example.com/de/produkte/acme") })).toBe(
      "/de/products/acme",
    );

    const domainControls = defineLocaleControls({
      locales: ["en", "de", "fr"] as const,
      defaultLocale: "en",
      hosts: {
        mode: "domain",
        locales: {
          en: "product.example",
          de: "mein-produkt.de",
          fr: "mon-produit.fr",
        },
      },
    });
    const domainReroute = createSvelteKitReroute(manifest, domainControls);
    expect(domainReroute({ url: new URL("https://mein-produkt.de/produkte/acme") })).toBe(
      "/products/acme",
    );
    expect(domainReroute({ url: new URL("https://mon-produit.fr/tarifs") })).toBe("/pricing");
  });
});

describe("expandLocalizedRoutes", () => {
  const manifest = createRouteManifest(baseManifestData);

  it("expands canonical React Router entries per locale without mutating inputs", () => {
    const canonicalRoutes: ReadonlyArray<CanonicalRouteEntry<"en" | "de" | "fr">> = Object.freeze([
      Object.freeze({
        id: "product",
        path: defineRoute("/products/:slug"),
        file: "routes/product.tsx",
      }),
      Object.freeze({
        id: "pricing",
        path: defineRoute("/pricing"),
        file: "routes/pricing.tsx",
      }),
      Object.freeze({
        id: "imprint",
        path: defineRoute("/imprint"),
        file: "routes/imprint.tsx",
        locales: Object.freeze(["de"] as const),
      }),
    ]);

    const expanded = expandLocalizedRoutes(manifest, canonicalRoutes, {
      locales: ["en", "de"],
      leadingSlash: "strip",
    });

    expect(expanded).toStrictEqual([
      {
        id: "en:product",
        locale: "en",
        canonicalPath: "/products/:slug",
        path: "en/products/:slug",
        file: "routes/product.tsx",
      },
      {
        id: "en:pricing",
        locale: "en",
        canonicalPath: "/pricing",
        path: "en/pricing",
        file: "routes/pricing.tsx",
      },
      {
        id: "de:product",
        locale: "de",
        canonicalPath: "/products/:slug",
        path: "de/produkte/:slug",
        file: "routes/product.tsx",
      },
      {
        id: "de:pricing",
        locale: "de",
        canonicalPath: "/pricing",
        path: "de/preise",
        file: "routes/pricing.tsx",
      },
      {
        id: "de:imprint",
        locale: "de",
        canonicalPath: "/imprint",
        path: "de/impressum",
        file: "routes/imprint.tsx",
      },
    ]);

    // Original input remains completely untouched
    expect(canonicalRoutes[0]!.path).toBe("/products/:slug");
    expect(canonicalRoutes[0]!.id).toBe("product");
  });

  it("supports nested children, domain mode (prefixLocale: false), and index routes", () => {
    const routes: ReadonlyArray<CanonicalRouteEntry<"en" | "de" | "fr">> = [
      {
        id: "guides-layout",
        path: defineRoute("/guides"),
        file: "routes/guides-layout.tsx",
        children: [
          { id: "guides-index", index: true, file: "routes/guides-index.tsx" },
          { id: "guide-detail", path: defineRoute(":slug"), file: "routes/guide-detail.tsx" },
          {
            id: "guide-team",
            path: defineRoute("team/:member"),
            file: "routes/guide-team.tsx",
          },
        ],
      },
    ];

    const expandedRoutePrefix = expandLocalizedRoutes(manifest, routes, {
      locales: ["de", "fr"],
    });
    expect(expandedRoutePrefix).toStrictEqual([
      {
        id: "de:guides-layout",
        locale: "de",
        canonicalPath: "/guides",
        path: "/de/anleitungen",
        file: "routes/guides-layout.tsx",
        children: [
          { id: "de:guides-index", locale: "de", index: true, file: "routes/guides-index.tsx" },
          {
            id: "de:guide-detail",
            locale: "de",
            canonicalPath: ":slug",
            path: ":slug",
            file: "routes/guide-detail.tsx",
          },
          {
            id: "de:guide-team",
            locale: "de",
            canonicalPath: "team/:member",
            path: "team/:member",
            file: "routes/guide-team.tsx",
          },
        ],
      },
      {
        id: "fr:guides-layout",
        locale: "fr",
        canonicalPath: "/guides",
        path: "/fr/guides",
        file: "routes/guides-layout.tsx",
        children: [
          { id: "fr:guides-index", locale: "fr", index: true, file: "routes/guides-index.tsx" },
          {
            id: "fr:guide-detail",
            locale: "fr",
            canonicalPath: ":slug",
            path: ":slug",
            file: "routes/guide-detail.tsx",
          },
          {
            id: "fr:guide-team",
            locale: "fr",
            canonicalPath: "team/:member",
            path: "equipe/:member",
            file: "routes/guide-team.tsx",
          },
        ],
      },
    ]);

    const expandedDomain = expandLocalizedRoutes(
      manifest,
      [{ id: "pricing", path: defineRoute("/pricing"), file: "routes/pricing.tsx" }],
      { locales: ["en", "de"], prefixLocale: false },
    );
    expect(expandedDomain.map((entry) => entry.path)).toStrictEqual(["/pricing", "/preise"]);
  });
});

describe("diffPublishedRoutes", () => {
  it("reports zero breaking changes when published routes are unchanged", () => {
    const snapshot: PublishedRouteSnapshot<"en" | "de"> = {
      en: { pricing: "/pricing", product: "/products/:slug" },
      de: { pricing: "/preise", product: "/produkte/:slug" },
    };

    const diff = diffPublishedRoutes(snapshot, snapshot);
    expect(diff).toStrictEqual({
      moved: [],
      removed: [],
      redirects: [],
      diagnostics: [],
      hasErrors: false,
      hasBreakingChanges: false,
    });
  });

  it("flags moved and removed published paths and emits 301 redirects", () => {
    const previous: PublishedRouteSnapshot<"en" | "de"> = {
      en: { pricing: "/pricing", legacy: "/legacy" },
      de: { pricing: "/tarife", legacy: "/alt" },
    };
    const current: PublishedRouteSnapshot<"en" | "de"> = {
      en: { pricing: "/pricing" },
      de: { pricing: "/preise" },
    };

    const diff = diffPublishedRoutes(previous, current);

    expect(diff.moved).toStrictEqual([
      { locale: "de", pageId: "pricing", from: "/tarife", to: "/preise" },
    ]);
    expect(diff.removed).toStrictEqual([
      { locale: "de", pageId: "legacy", from: "/alt" },
      { locale: "en", pageId: "legacy", from: "/legacy" },
    ]);
    expect(diff.redirects).toStrictEqual([
      { locale: "de", pageId: "pricing", from: "/tarife", to: "/preise", status: 301 },
    ]);
    expect(diff.hasErrors).toBe(true);
    expect(diff.hasBreakingChanges).toBe(true);
    expect(diff.diagnostics).toStrictEqual([
      {
        code: "published-path-removed",
        severity: "error",
        locale: "de",
        pageId: "legacy",
        from: "/alt",
      },
      {
        code: "published-path-moved",
        severity: "warning",
        locale: "de",
        pageId: "pricing",
        from: "/tarife",
        to: "/preise",
      },
      {
        code: "published-path-removed",
        severity: "error",
        locale: "en",
        pageId: "legacy",
        from: "/legacy",
      },
    ]);
  });

  it("collapses multi-release redirect chains and drops self-loops when reverting", () => {
    const v1: PublishedRouteSnapshot<"de"> = { de: { pricing: "/kosten" } };
    const v2: PublishedRouteSnapshot<"de"> = { de: { pricing: "/tarife" } };
    const v3: PublishedRouteSnapshot<"de"> = { de: { pricing: "/preise" } };

    const diff12 = diffPublishedRoutes(v1, v2);
    const diff23 = diffPublishedRoutes(v2, v3, { previousRedirects: diff12.redirects });

    expect(diff23.redirects).toStrictEqual([
      { locale: "de", pageId: "pricing", from: "/kosten", to: "/preise", status: 301 },
      { locale: "de", pageId: "pricing", from: "/tarife", to: "/preise", status: 301 },
    ]);
    expect(diff23.hasErrors).toBe(false);

    // Reverting back to /kosten drops the /kosten -> /kosten self-loop
    const diff34 = diffPublishedRoutes(v3, v1, { previousRedirects: diff23.redirects });
    expect(diff34.redirects).toStrictEqual([
      { locale: "de", pageId: "pricing", from: "/preise", to: "/kosten", status: 301 },
      { locale: "de", pageId: "pricing", from: "/tarife", to: "/kosten", status: 301 },
    ]);
  });

  it("detects redirect collisions against live routes without redirecting past a live route", () => {
    const previous: PublishedRouteSnapshot<"de"> = {
      de: {
        oldShop: "/laden",
        promo: "/aktion",
      },
    };
    const current: PublishedRouteSnapshot<"de"> = {
      de: {
        oldShop: "/archiv",
        // promo moves onto oldShop's former URL `/laden`
        promo: "/laden",
      },
    };

    const diff = diffPublishedRoutes(previous, current);

    // `/aktion` redirects to live `/laden` (promo), NOT collapsed to `/archiv`!
    // `/laden` -> `/archiv` (oldShop) collides with live `promo` at `/laden` and is rejected!
    expect(diff.redirects).toStrictEqual([
      { locale: "de", pageId: "promo", from: "/aktion", to: "/laden", status: 301 },
    ]);
    expect(diff.hasErrors).toBe(true);
    expect(diff.diagnostics).toContainEqual({
      code: "redirect-collision",
      severity: "error",
      locale: "de",
      from: "/laden",
      redirectPageId: "oldShop",
      livePageId: "promo",
    });
  });
});
