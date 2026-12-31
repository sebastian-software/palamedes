import { describe, expect, it, vi } from "vitest";
import { buildLocaleSwitchItems, defineLocaleControls, parseAcceptLanguage } from "./locale";

const controls = defineLocaleControls({
  locales: ["en", "de", "es"] as const,
  defaultLocale: "en",
});

const hosted = defineLocaleControls({
  locales: ["en", "de", "es"] as const,
  defaultLocale: "en",
  hosts: {
    locales: {
      de: "de.lvh.me:4100",
      en: "en.lvh.me:4100",
      es: "es.lvh.me:4100",
    },
  },
});

const subdomained = defineLocaleControls({
  locales: ["en", "de", "es"] as const,
  defaultLocale: "en",
  hosts: { mode: "subdomain" },
});

const tlded = defineLocaleControls({
  locales: ["en", "de", "es", "fr"] as const,
  defaultLocale: "en",
  hosts: { mode: "tld", tld: { at: "de" }, defaultTld: "com" },
});

describe("locale controls", () => {
  it("resolves cookie locale before accept-language", () => {
    expect(
      controls.resolve({
        strategy: "cookie",
        acceptLanguageHeader: "de",
        cookieHeader: "locale=es",
      }),
    ).toStrictEqual({ locale: "es", source: "cookie" });
  });

  it("falls through to accept-language when the cookie locale is unsupported", () => {
    expect(
      controls.resolve({
        strategy: "cookie",
        acceptLanguageHeader: "de",
        cookieHeader: "locale=en-US",
      }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("resolves the route locale before accept-language", () => {
    expect(controls.resolve({ strategy: "route", routeLocale: "de" })).toStrictEqual({
      locale: "de",
      source: "route",
    });
    expect(
      controls.resolve({ strategy: "route", routeLocale: "xx", acceptLanguageHeader: "de" }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("prefers supported accept-language entries", () => {
    expect(controls.preferredLocale("fr-CA, de;q=0.9, en;q=0.8")).toBe("de");
    expect(controls.preferredLocale("it, fr")).toBe("en");
  });

  it("negotiates a repeated accept-language header once per configuration", () => {
    const header = "fr-CA, de;q=0.9, en;q=0.8";
    const french = defineLocaleControls({ locales: ["fr", "en"], defaultLocale: "en" });
    const german = defineLocaleControls({ locales: ["de", "en"], defaultLocale: "en" });
    const maximize = vi.spyOn(Intl.Locale.prototype, "maximize");
    try {
      expect(french.preferredLocale(header)).toBe("fr");
      expect(german.preferredLocale(header)).toBe("de");
      const parsed = maximize.mock.calls.length;
      expect(parsed).toBeGreaterThan(0);
      expect(french.preferredLocale(header)).toBe("fr");
      expect(german.preferredLocale(header)).toBe("de");
      expect(maximize).toHaveBeenCalledTimes(parsed);
    } finally {
      maximize.mockRestore();
    }
  });

  it("bounds the remembered accept-language headers by count and length", () => {
    const german = defineLocaleControls({ locales: ["de", "en"], defaultLocale: "en" });
    const long = `de-AT, ${"x".repeat(300)};q=0.5`;
    const maximize = vi.spyOn(Intl.Locale.prototype, "maximize");
    const parses = (header: string) => {
      const before = maximize.mock.calls.length;
      expect(german.preferredLocale(header)).toBe("de");
      return maximize.mock.calls.length > before;
    };
    try {
      expect([parses("de-AT"), parses("de-AT")]).toEqual([true, false]);
      expect([parses(long), parses(long)]).toEqual([true, true]);
      const lookup = vi.spyOn(Map.prototype, "get");
      german.preferredLocale(long);
      expect(lookup.mock.calls.filter(([key]) => key === long)).toHaveLength(0);
      lookup.mockRestore();
      for (let index = 0; index < 255; index += 1) parses(`de-AT, en;q=0.${index + 100}`);
      expect(parses("de-AT")).toBe(false);
      parses("de-AT, en;q=0.99");
      expect(parses("de-AT")).toBe(true);
    } finally {
      maximize.mockRestore();
    }
  });

  it("derives stable locale labels from Intl.DisplayNames", () => {
    expect(controls.labels).toStrictEqual({ en: "English", de: "Deutsch", es: "español" });
    expect(controls.label("es")).toBe("español");
  });

  it("honours label overrides", () => {
    const custom = defineLocaleControls({
      locales: ["en", "de"] as const,
      defaultLocale: "en",
      labels: { de: "Deutsch (DE)" },
    });
    expect(custom.label("de")).toBe("Deutsch (DE)");
  });

  it("reads and serializes the deliberate-choice cookie", () => {
    expect(controls.readChoice("foo=bar; locale-choice=de")).toBe("de");
    expect(controls.readChoice("locale-choice=xx")).toBeNull();
    expect(controls.serializeChoice("de")).toContain("locale-choice=de");
  });

  it("preserves cookie-safe equals signs in custom locale identifiers", () => {
    const custom = defineLocaleControls({
      locales: ["en", "experiment=v2"] as const,
      defaultLocale: "en",
      labels: { "experiment=v2": "Experiment" },
    });
    expect(custom.readChoice("locale-choice=experiment=v2")).toBe("experiment=v2");
    expect(custom.preferredLocale("EXPERIMENT=v2")).toBe("experiment=v2");
  });

  it("supports custom cookie names", () => {
    const custom = defineLocaleControls({
      locales: ["en", "de"] as const,
      defaultLocale: "en",
      cookies: { choice: "lang-pick" },
    });
    expect(custom.readChoice("lang-pick=de")).toBe("de");
    expect(custom.serializeChoice("de")).toContain("lang-pick=de");
  });

  it("extracts and replaces locale path segments", () => {
    expect(controls.extractLocaleFromPath("/de/products")).toBe("de");
    expect(controls.replaceLocaleInPath("/de/products", "es")).toBe("/es/products");
    expect(controls.replaceLocaleInPath("/", "de")).toBe("/de");
  });

  it("builds canonical urls across hosts", () => {
    expect(
      hosted.canonicalUrl({
        locale: "es",
        pathname: "/de/docs",
        requestHost: "de.lvh.me:4100",
        search: "?probe=1",
      }),
    ).toBe("//es.lvh.me:4100/es/docs?probe=1");
  });

  it("emits absolute urls when a protocol is configured", () => {
    const secured = defineLocaleControls({
      locales: ["en", "de", "es"] as const,
      defaultLocale: "en",
      protocol: "https",
      hosts: { mode: "subdomain" },
    });

    expect(
      secured.canonicalUrl({
        locale: "es",
        pathname: "/",
        requestHost: "de.example.com",
      }),
    ).toBe("https://es.example.com/");
  });

  it("suggests on accept-language and host mismatch", () => {
    expect(
      controls.suggest({ acceptLanguageHeader: "de", currentLocale: "en", pathname: "/en" })
        ?.recommendedLocale,
    ).toBe("de");

    expect(
      hosted.suggest({ currentLocale: "en", pathname: "/en", requestHost: "de.lvh.me:4100" })
        ?.reason,
    ).toBe("host");
  });

  it("silences the suggestion after a deliberate choice", () => {
    // choice=en overrides the German browser preference
    expect(
      controls.suggest({
        acceptLanguageHeader: "de",
        cookieHeader: "locale-choice=en",
        currentLocale: "en",
        pathname: "/en",
      }),
    ).toBeNull();
  });

  it.each(["es", "fr"])(
    "does not report a previous %s choice as the browser preference",
    (choice) => {
      const preferenceControls = defineLocaleControls({
        locales: ["en", "de", "es", "fr"] as const,
        defaultLocale: "en",
      });
      expect(
        preferenceControls.suggest({
          acceptLanguageHeader: "de-DE,de;q=0.9,en;q=0.8",
          cookieHeader: `locale-choice=${choice}`,
          currentLocale: "de",
          pathname: "/de",
        }),
      ).toBeNull();
      const suggestion = preferenceControls.suggest({
        acceptLanguageHeader: "de-DE,de;q=0.9,en;q=0.8",
        cookieHeader: `locale-choice=${choice}`,
        currentLocale: "en",
        pathname: "/en",
      });
      expect(suggestion?.recommendedLocale).toBe("de");
      expect(suggestion?.reason).toBe("accept-language");
      expect(suggestion?.description).toBe(
        "You prefer Deutsch, but this page is currently rendering English.",
      );
    },
  );

  it("keeps host mismatches independent of a deliberate locale choice", () => {
    expect(
      hosted.suggest({
        acceptLanguageHeader: "en",
        cookieHeader: "locale-choice=en",
        currentLocale: "en",
        pathname: "/en",
        requestHost: "de.lvh.me:4100",
      })?.reason,
    ).toBe("host");
  });

  it("builds headless switch items", () => {
    const items = controls.switchItems({ currentLocale: "de" });
    expect(items.map((item) => item.locale)).toStrictEqual(["en", "de", "es"]);
    expect(items.find((item) => item.locale === "de")?.active).toBe(true);
    expect(items.find((item) => item.locale === "en")?.testId).toBe("locale-switch-en");
  });

  it("exposes buildLocaleSwitchItems standalone", () => {
    const items = buildLocaleSwitchItems({ currentLocale: "en", locales: ["en", "de"] as const });
    expect(items).toHaveLength(2);
    expect(items[0]?.active).toBe(true);
  });
});

describe("language preference matching", () => {
  const scripts = defineLocaleControls({
    locales: ["en", "zh-Hant", "zh-Hans"] as const,
    defaultLocale: "en",
  });

  it.each([
    ["zh-Hant", "zh-Hant"],
    ["ZH-hant", "zh-Hant"],
    ["zh-Hant-TW", "zh-Hant"],
    ["zh-Hant-CN", "zh-Hant"],
    ["zh-TW", "zh-Hant"],
    ["zh-CN", "zh-Hans"],
    ["zh", "zh-Hans"],
  ])("matches %s to configured %s", (header, locale) => {
    expect(scripts.resolve({ strategy: "cookie", acceptLanguageHeader: header })).toStrictEqual({
      locale,
      source: "accept-language",
    });
  });

  it("does not substitute a different explicit script", () => {
    expect(scripts.preferredLocale("zh-Latn, en;q=0.5")).toBe("en");
    expect(scripts.preferredLocale("zh-Latn-TW, zh-Hant;q=0.5")).toBe("zh-Hant");
  });

  it("matches canonical regions and inferred defaults without configuration-order ties", () => {
    const regions = defineLocaleControls({
      locales: ["en", "pt-PT", "pt-BR"] as const,
      defaultLocale: "en",
    });
    expect(regions.preferredLocale("PT-br")).toBe("pt-BR");
    expect(regions.preferredLocale("pt-Latn-BR")).toBe("pt-BR");
    expect(regions.preferredLocale("pt")).toBe("pt-BR");
    expect(regions.preferredLocale("pt-AO")).toBe("en");
  });

  it("retains quality order across inferred and base-language matches", () => {
    expect(scripts.preferredLocale("zh-TW;q=0.4, zh-CN;q=0.9")).toBe("zh-Hans");
    expect(scripts.preferredLocale("zh-TW, zh-CN")).toBe("zh-Hant");
    expect(controls.preferredLocale("de-CH;q=0.9, es;q=0.8")).toBe("de");
  });

  it("does not reintroduce excluded locales through inference or base fallback", () => {
    expect(scripts.preferredLocale("zh-Hant;q=0, zh-TW, zh-CN;q=0.5")).toBe("zh-Hans");
    expect(scripts.preferredLocale("zh;q=0, zh-TW, es;q=0.5")).toBe("en");
    expect(controls.preferredLocale("de;q=0, de-CH, es;q=0.5")).toBe("es");
    expect(scripts.preferredLocale("zh-Hant;q=0")).toBe("en");
  });

  it("lets specific positive ranges override broader zero-quality ranges", () => {
    expect(controls.preferredLocale("de, *;q=0")).toBe("de");
    const regional = defineLocaleControls({
      locales: ["en", "de-CH"] as const,
      defaultLocale: "en",
    });
    expect(regional.preferredLocale("de-CH, de;q=0")).toBe("de-CH");
    expect(controls.preferredLocale("de-CH, de;q=0, es;q=0.5")).toBe("es");
  });

  it("canonicalizes aliases for exclusions and more specific accepted ranges", () => {
    const hebrew = defineLocaleControls({
      locales: ["en", "he-US"] as const,
      defaultLocale: "en",
    });
    expect(hebrew.preferredLocale("iw;q=0, he")).toBe("en");
    expect(hebrew.preferredLocale("iw;q=0, he-US")).toBe("he-US");
    expect(hebrew.preferredLocale("he;q=0, iw-US")).toBe("he-US");
  });

  it("ignores malformed and unsupported preferences without throwing", () => {
    expect(scripts.preferredLocale("zh_@@, *, xx-YY, zh-Hant;q=0.5")).toBe("zh-Hant");
    expect(scripts.preferredLocale("invalid_tag, xx-YY")).toBe("en");
    expect(scripts.preferredLocale(null)).toBe("en");
  });

  it("keeps persisted and route identities exact while suggestions use preferences", () => {
    expect(scripts.isLocale("zh-hant")).toBe(false);
    expect(scripts.normalizeLocale("zh-hant")).toBe("en");
    expect(scripts.readChoice("locale-choice=zh-hant")).toBeNull();
    expect(scripts.extractLocaleFromPath("/zh-hant/docs")).toBeNull();
    expect(scripts.resolve({ strategy: "route", routeLocale: "zh-hant" }).locale).toBe("en");
    expect(scripts.resolve({ strategy: "cookie", cookieHeader: "locale=zh-hant" }).locale).toBe(
      "en",
    );
    expect(
      scripts.suggest({ currentLocale: "en", pathname: "/en", acceptLanguageHeader: "zh-TW" })
        ?.recommendedUrl,
    ).toBe("/zh-Hant");
  });
});

describe("locale controls configuration", () => {
  it("rejects an empty or duplicate locale set", () => {
    expect(() => defineLocaleControls({ locales: [], defaultLocale: "en" } as never)).toThrowError(
      "defineLocaleControls: locales must contain at least one locale.",
    );
    expect(() => defineLocaleControls({ locales: ["en", "en"], defaultLocale: "en" })).toThrowError(
      'defineLocaleControls: locales contains duplicate locale "en".',
    );
  });

  it("requires the default locale to be supported", () => {
    expect(() =>
      defineLocaleControls({ locales: ["en", "de"], defaultLocale: "fr" } as never),
    ).toThrowError("defineLocaleControls: defaultLocale must be included in locales.");
  });

  it("rejects unsafe cookie names and locale cookie values", () => {
    expect(() =>
      defineLocaleControls({
        locales: ["en"],
        defaultLocale: "en",
        cookies: { choice: "bad; Path" },
      }),
    ).toThrowError("defineLocaleControls: cookies.choice must be a valid cookie name.");
    expect(() =>
      defineLocaleControls({ locales: ["en; Path=/"], defaultLocale: "en; Path=/" }),
    ).toThrowError("defineLocaleControls: locales[0] must be a non-empty, cookie-safe string.");
  });

  it("allows only HTTP URL schemes", () => {
    expect(() =>
      defineLocaleControls({ locales: ["en"], defaultLocale: "en", protocol: "javascript" }),
    ).toThrowError('defineLocaleControls: protocol must be "http" or "https".');
    expect(
      defineLocaleControls({ locales: ["en"], defaultLocale: "en", protocol: "https:" })
        .defaultLocale,
    ).toBe("en");
  });

  it("validates configured hosts and TLD labels", () => {
    expect(() =>
      defineLocaleControls({
        locales: ["en", "de"],
        defaultLocale: "en",
        hosts: { locales: { de: "https://de.example.test" } },
      }),
    ).toThrowError(
      "defineLocaleControls: hosts.locales.de must be a DNS hostname with an optional port.",
    );
    expect(() =>
      defineLocaleControls({
        locales: ["en", "de"],
        defaultLocale: "en",
        hosts: { mode: "domain", locales: { en: "example.test", de: "127.1" } },
      }),
    ).toThrowError(
      "defineLocaleControls: hosts.locales.de must be a DNS hostname with an optional port.",
    );
    expect(() =>
      defineLocaleControls({
        locales: ["en", "de"],
        defaultLocale: "en",
        hosts: { defaultHost: "shop.example.123" },
      }),
    ).toThrowError(
      "defineLocaleControls: hosts.defaultHost must be a DNS hostname with an optional port.",
    );
    expect(() =>
      defineLocaleControls({
        locales: ["en", "de"],
        defaultLocale: "en",
        hosts: { mode: "tld", defaultTld: "-com" },
      }),
    ).toThrowError("defineLocaleControls: hosts.defaultTld must be a valid DNS label.");
    expect(() =>
      defineLocaleControls({
        locales: ["en", "de"],
        defaultLocale: "en",
        hosts: { mode: "tld", tld: { "not.valid": "de" } },
      }),
    ).toThrowError('defineLocaleControls: hosts.tld key "not.valid" must be a valid DNS label.');
  });

  it("keeps custom route locale identifiers that are not used as host labels", () => {
    const custom = defineLocaleControls({
      locales: ["en_US"] as const,
      defaultLocale: "en_US",
      labels: { en_US: "Custom English" },
    });
    expect(custom.replaceLocaleInPath("/docs", "en_US")).toBe("/en_US/docs");

    expect(() =>
      defineLocaleControls({
        locales: ["en_US"] as const,
        defaultLocale: "en_US",
        labels: { en_US: "Custom English" },
        hosts: { mode: "subdomain" },
      }),
    ).toThrowError(
      'defineLocaleControls: locale "en_US" must be a valid DNS label for hosts.mode "subdomain".',
    );
  });

  it("keeps the validated configuration isolated from later caller mutations", () => {
    const config = {
      locales: ["en", "de"],
      defaultLocale: "en",
      protocol: "https",
      hosts: { mode: "subdomain" as const },
    };
    const isolated = defineLocaleControls(config);

    config.protocol = "javascript";
    config.locales.push("bad; Path=/");

    expect(
      isolated.canonicalUrl({
        locale: "de",
        pathname: "/",
        requestHost: "en.example.test",
      }),
    ).toBe("https://de.example.test/");
    expect(isolated.locales).toStrictEqual(["en", "de"]);
  });
});

describe("subdomain strategy", () => {
  it("resolves the locale authoritatively from the leftmost host label", () => {
    expect(
      subdomained.resolve({ strategy: "subdomain", requestHost: "de.example.com" }),
    ).toStrictEqual({ locale: "de", source: "subdomain" });
  });

  it("strips the port and lowercases the label before matching", () => {
    expect(
      subdomained.resolve({ strategy: "subdomain", requestHost: "DE.lvh.me:4012" }),
    ).toStrictEqual({ locale: "de", source: "subdomain" });
  });

  it("beats accept-language: the host wins over the browser preference", () => {
    expect(
      subdomained.resolve({
        strategy: "subdomain",
        requestHost: "es.nextjs-subdomain.examples.palamedes.dev",
        acceptLanguageHeader: "de",
      }),
    ).toStrictEqual({ locale: "es", source: "subdomain" });
  });

  it("falls back to accept-language for an unknown leftmost label", () => {
    expect(
      subdomained.resolve({
        strategy: "subdomain",
        requestHost: "www.example.com",
        acceptLanguageHeader: "de",
      }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("treats a language-shaped but unsupported label as unknown", () => {
    // "fr" looks like a locale but is not in the supported set.
    expect(
      subdomained.resolve({
        strategy: "subdomain",
        requestHost: "fr.example.com",
        acceptLanguageHeader: "de",
      }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("falls back to the default locale when no host is given", () => {
    expect(subdomained.resolve({ strategy: "subdomain" })).toStrictEqual({
      locale: "en",
      source: "default",
    });
  });

  it("builds switch urls by swapping the leftmost label and keeping the path", () => {
    expect(
      subdomained.canonicalUrl({
        locale: "en",
        pathname: "/checkout",
        requestHost: "de.nextjs-subdomain.examples.palamedes.dev",
        search: "?seat=1",
      }),
    ).toBe("//en.nextjs-subdomain.examples.palamedes.dev/checkout?seat=1");
  });

  it("preserves the request port in switch urls", () => {
    expect(
      subdomained.canonicalUrl({
        locale: "es",
        pathname: "/",
        requestHost: "de.lvh.me:4012",
      }),
    ).toBe("//es.lvh.me:4012/");
  });

  it("prepends the locale label when the host has none yet", () => {
    expect(
      subdomained.canonicalUrl({
        locale: "de",
        pathname: "/",
        requestHost: "nextjs-subdomain.examples.palamedes.dev",
      }),
    ).toBe("//de.nextjs-subdomain.examples.palamedes.dev/");
  });

  it("returns a bare path when no request host is available", () => {
    expect(
      subdomained.canonicalUrl({ locale: "de", pathname: "/checkout", search: "?seat=1" }),
    ).toBe("/checkout?seat=1");
  });

  it("raises no host banner when the host matches the rendered locale", () => {
    // Accept-Language also matches, so the only banner that could fire is the
    // host one — and it must stay silent because the host encodes the locale.
    expect(
      subdomained.suggest({
        acceptLanguageHeader: "de",
        currentLocale: "de",
        pathname: "/",
        requestHost: "de.lvh.me:4012",
      }),
    ).toBeNull();
  });

  it("still surfaces an accept-language mismatch under the subdomain strategy", () => {
    const suggestion = subdomained.suggest({
      acceptLanguageHeader: "es",
      currentLocale: "de",
      pathname: "/",
      requestHost: "de.lvh.me:4012",
    });
    expect(suggestion?.reason).toBe("accept-language");
    expect(suggestion?.recommendedLocale).toBe("es");
    expect(suggestion?.recommendedUrl).toBe("//es.lvh.me:4012/");
  });
});

describe("tld strategy", () => {
  it("resolves the locale authoritatively when the tld label is a supported locale", () => {
    expect(
      tlded.resolve({ strategy: "tld", requestHost: "nextjs.palamedes-i18n.de" }),
    ).toStrictEqual({ locale: "de", source: "tld" });
  });

  it("resolves the newly added fourth locale from its tld", () => {
    expect(
      tlded.resolve({ strategy: "tld", requestHost: "nextjs.palamedes-i18n.fr" }),
    ).toStrictEqual({ locale: "fr", source: "tld" });
  });

  it("strips the port and lowercases the tld before matching", () => {
    expect(tlded.resolve({ strategy: "tld", requestHost: "palamedes-i18n.DE:4013" })).toStrictEqual(
      { locale: "de", source: "tld" },
    );
  });

  it("resolves an explicit tld override whose label is not a locale code", () => {
    // `.at` is Austria, not a language code, but is mapped to German.
    expect(tlded.resolve({ strategy: "tld", requestHost: "shop.palamedes-i18n.at" })).toStrictEqual(
      { locale: "de", source: "tld" },
    );
  });

  it("beats accept-language: the tld wins over the browser preference", () => {
    expect(
      tlded.resolve({
        strategy: "tld",
        requestHost: "palamedes-i18n.fr",
        acceptLanguageHeader: "de",
      }),
    ).toStrictEqual({ locale: "fr", source: "tld" });
  });

  it("treats an unmapped tld (.com) as non-authoritative and uses the browser locale", () => {
    expect(
      tlded.resolve({
        strategy: "tld",
        requestHost: "palamedes-i18n.com",
        acceptLanguageHeader: "de",
      }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("keeps a multilingual country tld (.ch) non-authoritative and expands the browser region", () => {
    // Switzerland has four official languages, so `.ch` cannot be authoritative;
    // the browser's `de-CH` expands to the supported base language `de`.
    expect(
      tlded.resolve({
        strategy: "tld",
        requestHost: "palamedes-i18n.ch",
        acceptLanguageHeader: "de-CH,de;q=0.9",
      }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("falls back to the default locale for an unmapped tld without a browser preference", () => {
    expect(tlded.resolve({ strategy: "tld", requestHost: "palamedes-i18n.com" })).toStrictEqual({
      locale: "en",
      source: "default",
    });
  });

  it("treats a bare single-label host as having no tld", () => {
    expect(
      tlded.resolve({ strategy: "tld", requestHost: "localhost", acceptLanguageHeader: "de" }),
    ).toStrictEqual({ locale: "de", source: "accept-language" });
  });

  it("falls back to the default locale when no host is given", () => {
    expect(tlded.resolve({ strategy: "tld" })).toStrictEqual({
      locale: "en",
      source: "default",
    });
  });

  it("builds switch urls by swapping the tld and keeping the path", () => {
    expect(
      tlded.canonicalUrl({
        locale: "fr",
        pathname: "/checkout",
        requestHost: "nextjs.palamedes-i18n.de",
        search: "?seat=1",
      }),
    ).toBe("//nextjs.palamedes-i18n.fr/checkout?seat=1");
  });

  it("routes the default locale to defaultTld (.com), which has no authoritative tld", () => {
    expect(
      tlded.canonicalUrl({
        locale: "en",
        pathname: "/",
        requestHost: "nextjs.palamedes-i18n.de",
      }),
    ).toBe("//nextjs.palamedes-i18n.com/");
  });

  it("preserves the request port in switch urls", () => {
    expect(
      tlded.canonicalUrl({
        locale: "es",
        pathname: "/",
        requestHost: "palamedes-i18n.de:4013",
      }),
    ).toBe("//palamedes-i18n.es:4013/");
  });

  it("returns a bare path when no request host is available", () => {
    expect(tlded.canonicalUrl({ locale: "de", pathname: "/checkout", search: "?seat=1" })).toBe(
      "/checkout?seat=1",
    );
  });

  it("returns a bare path for a single-label host with no tld", () => {
    expect(
      tlded.canonicalUrl({ locale: "de", pathname: "/checkout", requestHost: "localhost" }),
    ).toBe("/checkout");
  });

  it("raises no host banner when the tld matches the rendered locale", () => {
    expect(
      tlded.suggest({
        acceptLanguageHeader: "de",
        currentLocale: "de",
        pathname: "/",
        requestHost: "palamedes-i18n.de:4013",
      }),
    ).toBeNull();
  });

  it("surfaces a host banner when the tld and the rendered locale disagree", () => {
    const suggestion = tlded.suggest({
      currentLocale: "de",
      pathname: "/",
      requestHost: "nextjs.palamedes-i18n.fr",
    });
    expect(suggestion?.reason).toBe("host");
    expect(suggestion?.recommendedLocale).toBe("fr");
    expect(suggestion?.recommendedUrl).toBe("//nextjs.palamedes-i18n.fr/");
  });
});

describe("security hardening", () => {
  const mappedWithDefault = defineLocaleControls({
    locales: ["en", "de", "es"] as const,
    defaultLocale: "en",
    hosts: {
      locales: { de: "de.example.test" },
      defaultHost: "example.test",
    },
  });

  const domains = defineLocaleControls({
    locales: ["en", "de"] as const,
    defaultLocale: "en",
    protocol: "https",
    hosts: {
      mode: "domain",
      locales: { en: "product.example", de: "mein-produkt.de" },
    },
  });

  describe("requestHost validation", () => {
    const malformedHosts = [
      "evil.example@de.example.test",
      "de.example.test/evil",
      "de.example.test\\evil",
      "de.example.test evil",
      "de.example.test\r\nX-Injected: 1",
      "de..example.test",
      "de.example.test..",
      ".",
      ".example.test",
      "-de.example.test",
      "de.example.test:0",
      "de.example.test:00000",
      "de.example.test:65536",
      "de.example.test:99999",
      "de.example.test:abc",
      "de.example.test:",
      "[::1::2]:3000",
      "[::1]/evil",
      "[::1]@evil",
      "[::1]:0",
      "[::1]:65536",
      "[invalid]",
      "shop.example.123",
      "shop.example.123.",
      "127.0.0.999",
      "123",
      "0x7f.1",
      "127.0.0.1.",
    ];

    it.each(malformedHosts)(
      "ignores malformed requestHost %j across subdomain, tld, map, and domain modes",
      (malformedHost) => {
        expect(
          subdomained.resolve({
            strategy: "subdomain",
            requestHost: malformedHost,
            acceptLanguageHeader: "es",
          }),
        ).toStrictEqual({ locale: "es", source: "accept-language" });

        expect(
          subdomained.canonicalUrl({
            locale: "de",
            pathname: "/checkout",
            requestHost: malformedHost,
          }),
        ).toBe("/checkout");

        expect(
          subdomained.suggest({
            currentLocale: "en",
            pathname: "/checkout",
            requestHost: malformedHost,
            acceptLanguageHeader: "de",
          })?.recommendedUrl,
        ).toBe("/checkout");

        expect(
          subdomained.seoLinks({
            locale: "de",
            pathname: "/checkout",
            requestHost: malformedHost,
          })[0]?.href,
        ).toBe("/checkout");

        expect(
          tlded.resolve({
            strategy: "tld",
            requestHost: malformedHost,
            acceptLanguageHeader: "es",
          }),
        ).toStrictEqual({ locale: "es", source: "accept-language" });

        expect(
          tlded.canonicalUrl({
            locale: "fr",
            pathname: "/checkout",
            requestHost: malformedHost,
          }),
        ).toBe("/checkout");

        expect(
          mappedWithDefault.canonicalUrl({
            locale: "en",
            pathname: "/docs",
            requestHost: malformedHost,
          }),
        ).toBe("//example.test/en/docs");

        expect(
          mappedWithDefault.canonicalUrl({
            locale: "de",
            pathname: "/docs",
            requestHost: malformedHost,
          }),
        ).toBe("//de.example.test/de/docs");

        expect(
          domains.resolve({
            strategy: "domain",
            requestHost: malformedHost,
            acceptLanguageHeader: "de",
          }),
        ).toStrictEqual({ locale: "de", source: "accept-language" });
      },
    );

    it("preserves legitimate localhost and port-bearing hosts", () => {
      expect(
        mappedWithDefault.canonicalUrl({
          locale: "en",
          pathname: "/docs",
          requestHost: "localhost:3000",
        }),
      ).toBe("//localhost:3000/en/docs");

      expect(
        subdomained.canonicalUrl({
          locale: "de",
          pathname: "/docs",
          requestHost: "en.example.test:4010",
        }),
      ).toBe("//de.example.test:4010/docs");

      expect(
        subdomained.canonicalUrl({
          locale: "de",
          pathname: "/docs",
          requestHost: "localhost:3000",
        }),
      ).toBe("//de.localhost:3000/docs");
    });

    it("preserves valid IPv6 request hosts in map mode while keeping subdomain and tld modes DNS-only", () => {
      expect(
        mappedWithDefault.canonicalUrl({
          locale: "en",
          pathname: "/docs",
          requestHost: "[::1]",
        }),
      ).toBe("//[::1]/en/docs");

      expect(
        mappedWithDefault.canonicalUrl({
          locale: "en",
          pathname: "/docs",
          requestHost: "[::1]:3000",
        }),
      ).toBe("//[::1]:3000/en/docs");

      expect(
        mappedWithDefault.canonicalUrl({
          locale: "en",
          pathname: "/docs",
          requestHost: "127.0.0.1:3000",
        }),
      ).toBe("//127.0.0.1:3000/en/docs");

      expect(
        subdomained.canonicalUrl({
          locale: "de",
          pathname: "/checkout",
          requestHost: "127.0.0.1:3000",
        }),
      ).toBe("/checkout");

      expect(
        tlded.canonicalUrl({
          locale: "de",
          pathname: "/checkout",
          requestHost: "127.0.0.1:3000",
        }),
      ).toBe("/checkout");

      expect(
        mappedWithDefault.canonicalUrl({
          locale: "de",
          pathname: "/docs",
          requestHost: "[::1]:3000",
        }),
      ).toBe("//de.example.test:3000/de/docs");

      expect(
        subdomained.canonicalUrl({
          locale: "de",
          pathname: "/checkout",
          requestHost: "[::1]:3000",
        }),
      ).toBe("/checkout");

      expect(
        tlded.canonicalUrl({
          locale: "fr",
          pathname: "/checkout",
          requestHost: "[::1]:3000",
        }),
      ).toBe("/checkout");
    });

    it("preserves fully qualified DNS hosts with a single trailing root dot and leading-zero ports", () => {
      expect(
        subdomained.resolve({ strategy: "subdomain", requestHost: "de.example.test." }),
      ).toStrictEqual({ locale: "de", source: "subdomain" });

      expect(
        subdomained.canonicalUrl({
          locale: "es",
          pathname: "/docs",
          requestHost: "de.example.test.",
        }),
      ).toBe("//es.example.test./docs");

      expect(
        subdomained.canonicalUrl({
          locale: "es",
          pathname: "/docs",
          requestHost: "de.example.test.:04012",
        }),
      ).toBe("//es.example.test.:4012/docs");

      expect(
        subdomained.resolve({ strategy: "subdomain", requestHost: "de.example.test:004010" }),
      ).toStrictEqual({ locale: "de", source: "subdomain" });

      expect(
        subdomained.canonicalUrl({
          locale: "es",
          pathname: "/docs",
          requestHost: "de.example.test:004010",
        }),
      ).toBe("//es.example.test:4010/docs");

      expect(
        mappedWithDefault.canonicalUrl({
          locale: "en",
          pathname: "/docs",
          requestHost: "[::1]:004010",
        }),
      ).toBe("//[::1]:4010/en/docs");

      const leadingZeroConfigured = defineLocaleControls({
        locales: ["en", "de"] as const,
        defaultLocale: "en",
        hosts: { locales: { de: "de.example.test:08443" } },
      });
      expect(leadingZeroConfigured.canonicalUrl({ locale: "de", pathname: "/docs" })).toBe(
        "//de.example.test:08443/de/docs",
      );
    });

    it("falls back to a bare path if subdomain or tld substitution would exceed DNS limits", () => {
      const longHost = `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.example`;
      expect(
        subdomained.canonicalUrl({
          locale: "de",
          pathname: "/docs",
          requestHost: longHost,
        }),
      ).toBe("/docs");
    });
  });

  describe("pathname and search redirect hardening", () => {
    it.each([
      ["//evil.example", "/evil.example"],
      ["///evil.example/path", "/evil.example/path"],
      ["/\\evil.example", "/evil.example"],
      ["\\evil.example", "/evil.example"],
      ["\\\\evil.example/path", "/evil.example/path"],
      ["/\\/evil.example", "/evil.example"],
      ["  //evil.example", "/evil.example"],
      ["\u00a0//docs", "/\u00a0//docs"],
      ["/ about", "/ about"],
      [" /docs", "/ /docs"],
      [" team", "/ team"],
      ["@evil.example", "/@evil.example"],
      ["/@evil.example", "/@evil.example"],
      [":8080/evil", "/:8080/evil"],
      ["", "/"],
    ])("normalizes %j to %j without open redirects across all modes", (pathname, expectedPath) => {
      expect(domains.canonicalUrl({ locale: "de", pathname })).toBe(
        `https://mein-produkt.de${expectedPath}`,
      );
      expect(
        subdomained.canonicalUrl({ locale: "de", pathname, requestHost: "en.example.test" }),
      ).toBe(`//de.example.test${expectedPath}`);
      expect(subdomained.canonicalUrl({ locale: "de", pathname })).toBe(expectedPath);
      expect(tlded.canonicalUrl({ locale: "fr", pathname, requestHost: "shop.example.de" })).toBe(
        `//shop.example.fr${expectedPath}`,
      );
      expect(tlded.canonicalUrl({ locale: "fr", pathname })).toBe(expectedPath);

      const pathOnly = controls.canonicalUrl({ locale: "de", pathname });
      expect(pathOnly.startsWith("/de")).toBe(true);
      expect(new URL(pathOnly, "https://app.example").origin).toBe("https://app.example");

      const mapped = mappedWithDefault.canonicalUrl({
        locale: "de",
        pathname,
        requestHost: "en.example.test",
      });
      expect(new URL(mapped, "https://app.example").origin).toBe("https://de.example.test");

      const subdomainResolved = new URL(
        subdomained.canonicalUrl({ locale: "de", pathname }),
        "https://app.example",
      );
      expect(subdomainResolved.origin).toBe("https://app.example");

      const domainResolved = new URL(domains.canonicalUrl({ locale: "de", pathname }));
      expect(domainResolved.origin).toBe("https://mein-produkt.de");

      const links = domains.seoLinks({ locale: "de", pathname });
      expect(links.every((link) => link.href.endsWith(expectedPath))).toBe(true);
    });

    it("rejects control characters in pathname and invalid search values", () => {
      expect(() =>
        domains.canonicalUrl({ locale: "de", pathname: "/\t/evil.example" }),
      ).toThrowError(TypeError);
      expect(() =>
        domains.canonicalUrl({ locale: "de", pathname: "/docs\r\nLocation: https://evil.example" }),
      ).toThrowError(TypeError);

      for (const badSearch of [
        "foo=bar",
        "/evil.example",
        "\\evil.example",
        "@evil.example",
        "?ok=1\r\nSet-Cookie: evil=1",
        "?ok=1\n",
        "?ok=1\r",
        "?ok=1\t",
      ]) {
        expect(() =>
          controls.canonicalUrl({ locale: "de", pathname: "/", search: badSearch }),
        ).toThrowError(TypeError);
        expect(() =>
          domains.seoLinks({ locale: "de", pathname: "/", search: badSearch }),
        ).toThrowError(TypeError);
        expect(() =>
          controls.suggest({
            currentLocale: "en",
            acceptLanguageHeader: "de",
            pathname: "/en",
            search: badSearch,
          }),
        ).toThrowError(TypeError);
      }

      expect(controls.canonicalUrl({ locale: "de", pathname: "/", search: "" })).toBe("/de");
      expect(controls.canonicalUrl({ locale: "de", pathname: "/", search: null })).toBe("/de");
      expect(controls.canonicalUrl({ locale: "de", pathname: "/", search: "?tab=1" })).toBe(
        "/de?tab=1",
      );
    });

    it("rejects unconfigured locales in canonicalUrl across all modes", () => {
      expect(() => controls.canonicalUrl({ locale: "fr" as never, pathname: "/" })).toThrowError(
        TypeError,
      );
      expect(() =>
        subdomained.canonicalUrl({ locale: "evil.example@" as never, pathname: "/" }),
      ).toThrowError(TypeError);
    });
  });

  describe("Accept-Language CPU DoS hardening", () => {
    it("bounds oversized headers, entry counts, and overly long tags", () => {
      const oversizedHeader = `${Array.from({ length: 5000 }, (_, i) => `xx-r${i};q=0.5`).join(",")},de;q=0.9`;
      const start = performance.now();
      expect(controls.preferredLocale(oversizedHeader)).toBe("en");
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(200);

      const manyEntries = `${Array.from({ length: 40 }, () => "xx-YY;q=0.5").join(",")},de;q=0.9`;
      expect(parseAcceptLanguage(manyEntries).length).toBeLessThanOrEqual(64);
      expect(controls.preferredLocale(manyEntries)).toBe("en");

      const withinCap = `${Array.from({ length: 31 }, () => "xx-YY;q=0.5").join(",")},de;q=0.9`;
      expect(controls.preferredLocale(withinCap)).toBe("de");

      const longTag = `${"a".repeat(260)}-US`;
      expect(parseAcceptLanguage(`${longTag}, de;q=0.8`)).toStrictEqual(["de"]);
      expect(controls.preferredLocale(`${longTag}, de;q=0.8`)).toBe("de");
    });

    it("does not negotiate from truncated headers when an exclusion appears past either cap", () => {
      // Entry cap: 33 entries where de-AT precedes a dropped de;q=0 exclusion.
      const overEntryCap = `de-AT,${Array.from({ length: 31 }, () => "xx").join(",")},de;q=0`;
      expect(controls.preferredLocale(overEntryCap)).toBe("en");
      expect(parseAcceptLanguage(overEntryCap)).toStrictEqual([]);

      // Length cap: >2048 chars where de-AT precedes a late de;q=0 exclusion.
      const overLengthCap = `de-AT,${"xx,".repeat(700)}de;q=0`;
      expect(controls.preferredLocale(overLengthCap)).toBe("en");
      expect(parseAcceptLanguage(overLengthCap)).toStrictEqual([]);

      // Structurally valid over-budget exclusion tag (>256 chars) still excludes its matching locale
      // without discarding unrelated positive preferences.
      const validOverBudgetExclusion = `de-AT,de-u-ca-gregory-co-phonebk-hc-h23-kf-upper-kn-true-nu-latn-tz-deber-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(validOverBudgetExclusion)).toBe("en");

      const longNonPosixVariantExclusion = `de-AT,de-u-va-${Array.from({ length: 60 }, (_, i) => `var${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(longNonPosixVariantExclusion)).toBe("en");

      const longTransformedLangExclusion = `de-AT,de-t-en-${Array.from({ length: 25 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}-x-${Array.from({ length: 40 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(longTransformedLangExclusion)).toBe("en");

      const unrelatedOverBudgetExclusion = `de-AT,fr-u-ca-gregory-co-phonebk-hc-h23-kf-upper-kn-true-nu-latn-tz-frpar-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(unrelatedOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(unrelatedOverBudgetExclusion)).toStrictEqual(["de-at", "de"]);

      // Structurally malformed over-budget exclusion tags are ignored instead of dropping valid preferences.
      const malformedOverBudgetExclusion = `de-AT,${"a".repeat(260)}-US;q=0`;
      expect(controls.preferredLocale(malformedOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedOverBudgetExclusion)).toStrictEqual(["de-at", "de"]);

      const numericPrimaryOverBudgetExclusion = `de-AT,123-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(numericPrimaryOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(numericPrimaryOverBudgetExclusion)).toStrictEqual(["de-at", "de"]);

      const duplicateVariantOverBudgetExclusion = `de-AT,de-${Array.from({ length: 45 }, () => "abcde").join("-")};q=0`;
      expect(controls.preferredLocale(duplicateVariantOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(duplicateVariantOverBudgetExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);

      const malformedUnicodeKeyOverBudgetExclusion = `de-AT,de-u-c1-gregory-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(malformedUnicodeKeyOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedUnicodeKeyOverBudgetExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);

      const malformedTransformedOverBudgetExclusion = `de-AT,de-t-0a-ungegn-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(malformedTransformedOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedTransformedOverBudgetExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);

      const malformedTransformedLangOverBudgetExclusion = `de-AT,de-t-en-posix-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(malformedTransformedLangOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedTransformedLangOverBudgetExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);

      const malformedTransformedAliasOverBudgetExclusion = `de-AT,de-t-en-arevela-posix-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(malformedTransformedAliasOverBudgetExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedTransformedAliasOverBudgetExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);

      const malformedTransformedCollisionExclusion = `de-AT,de-t-ja-latn-hepburn-heploc-alalc97-${Array.from({ length: 18 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}-x-${Array.from({ length: 40 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(controls.preferredLocale(malformedTransformedCollisionExclusion)).toBe("de");
      expect(parseAcceptLanguage(malformedTransformedCollisionExclusion)).toStrictEqual([
        "de-at",
        "de",
      ]);
    });

    it("keeps exact, canonical, and extension-insensitive matching working for short and long configured locales", () => {
      const regional = defineLocaleControls({
        locales: ["en", "de-DE"] as const,
        defaultLocale: "en",
      });
      const extendedGerman =
        "de-DE-u-ca-gregory-co-phonebk-hc-h23-kf-upper-kn-true-nu-latn-tz-deber";
      expect(regional.preferredLocale(extendedGerman)).toBe("de-DE");
      expect(parseAcceptLanguage(extendedGerman)).toContain("de");

      const overlongExtendedGerman = `de-DE-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")}`;
      expect(regional.preferredLocale(overlongExtendedGerman)).toBe("de-DE");
      expect(parseAcceptLanguage(overlongExtendedGerman)).toStrictEqual(["de-de", "de"]);

      const overlongVariantGerman = `de-DE-${Array.from({ length: 21 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}`;
      expect(regional.preferredLocale(overlongVariantGerman)).toBe("de-DE");
      expect(regional.preferredLocale(`${overlongVariantGerman};q=0, de-DE`)).toBe("de-DE");
      expect(parseAcceptLanguage(overlongVariantGerman)).toContain("de");

      const regionalWithVariant = defineLocaleControls({
        locales: ["en", "fr", "de-DE", "de-DE-1996"] as const,
        defaultLocale: "en",
      });
      expect(regionalWithVariant.preferredLocale(`${overlongVariantGerman}, fr`)).toBe("fr");

      const overlongLegacyVariantGerman = `de-DE-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")}-lvariant-1996`;
      expect(regionalWithVariant.preferredLocale(overlongLegacyVariantGerman)).toBe("de-DE-1996");
      expect(regionalWithVariant.preferredLocale(`${overlongLegacyVariantGerman};q=0, de-DE`)).toBe(
        "de-DE",
      );
      expect(
        regionalWithVariant.preferredLocale(`${overlongLegacyVariantGerman};q=0, de-DE-1996`),
      ).toBe("de-DE");
      expect(parseAcceptLanguage(overlongLegacyVariantGerman)).toStrictEqual(["de-de-1996", "de"]);

      const malformedLegacyVariantGerman = `de-DE-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")}-lvariant-a`;
      expect(
        regionalWithVariant.preferredLocale(`${malformedLegacyVariantGerman};q=0, de-DE`),
      ).toBe("de-DE");

      const armenian = defineLocaleControls({
        locales: ["en", "hy", "hyw"] as const,
        defaultLocale: "en",
      });
      const overlongWesternArmenian = `hy-arevmda-${Array.from({ length: 21 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}`;
      expect(armenian.preferredLocale(overlongWesternArmenian)).toBe("hyw");
      expect(armenian.preferredLocale(`${overlongWesternArmenian};q=0, hyw`)).toBe("hyw");

      const cyrillic = defineLocaleControls({
        locales: ["en", "ru"] as const,
        defaultLocale: "en",
      });
      const overlongUndCyrillic = `und-Cyrl-${Array.from({ length: 21 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}`;
      expect(cyrillic.preferredLocale(overlongUndCyrillic)).toBe("ru");

      const longCustomCatalogId = `custom_${"x".repeat(300)}`;
      const withLongCustomCatalog = defineLocaleControls({
        locales: ["en", "de-DE", longCustomCatalogId] as const,
        defaultLocale: "en",
        labels: { [longCustomCatalogId]: "Custom" },
      });
      const longVariantGerman = `de-DE-${Array.from({ length: 25 }, (_, i) => `v${String(i).padStart(4, "0")}`).join("-")}`;
      expect(withLongCustomCatalog.preferredLocale(longVariantGerman)).toBe("de-DE");
      expect(withLongCustomCatalog.preferredLocale(longCustomCatalogId)).toBe(longCustomCatalogId);
      expect(
        withLongCustomCatalog.preferredLocale(`${longCustomCatalogId};q=0, ${longCustomCatalogId}`),
      ).toBe("en");

      const longExtendedSpanish = `es-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")}`;
      const withLongExtendedSpanish = defineLocaleControls({
        locales: ["en", "de-DE", "es", longExtendedSpanish] as const,
        defaultLocale: "en",
        labels: { [longExtendedSpanish]: "Español (Custom)" },
      });
      expect(withLongExtendedSpanish.preferredLocale(longVariantGerman)).toBe("de-DE");
      expect(withLongExtendedSpanish.preferredLocale(longExtendedSpanish)).toBe(
        longExtendedSpanish,
      );

      const signLanguages = defineLocaleControls({
        locales: ["en", "gsg", "gsg-AX"] as const,
        defaultLocale: "en",
      });
      const overlongGermanSign = `sgn-DD-${Array.from({ length: 25 }, (_, i) => String(1000 + i)).join("-")}-aaland-x-${Array.from({ length: 40 }, (_, i) => `p${i}`).join("-")}`;
      expect(signLanguages.preferredLocale(overlongGermanSign)).toBe("gsg");

      const ambiguousRegional = defineLocaleControls({
        locales: ["en", "fr", "de-DE", "de-DE-u-co-phonebk"] as const,
        defaultLocale: "en",
        labels: { "de-DE-u-co-phonebk": "Deutsch (Telefonbuch)" },
      });
      expect(ambiguousRegional.preferredLocale(`${overlongExtendedGerman}, fr`)).toBe("fr");
      expect(ambiguousRegional.preferredLocale("de-DE-x-foo, fr")).toBe("fr");

      const longLocale = "de-DE-abcdefg-bcdefgh-cdefghi-defghij-efghijk-fghijkl-ghijklm-hijklmn";
      const reorderedLongLocale =
        "de-DE-hijklmn-abcdefg-bcdefgh-cdefghi-defghij-efghijk-fghijkl-ghijklm";
      const custom = defineLocaleControls({
        locales: ["en", longLocale] as const,
        defaultLocale: "en",
        labels: { [longLocale]: "Deutsch (Custom)" },
      });

      expect(custom.preferredLocale("de-DE")).toBe(longLocale);
      expect(custom.preferredLocale(longLocale)).toBe(longLocale);
      expect(custom.preferredLocale(longLocale.toUpperCase())).toBe(longLocale);
      expect(custom.preferredLocale(reorderedLongLocale)).toBe(longLocale);
      expect(custom.preferredLocale(`${longLocale}-u-ca-gregory`)).toBe(longLocale);
      expect(custom.preferredLocale(`${longLocale}-u-ca-gregory;q=0, de-DE`)).toBe("en");
      expect(custom.preferredLocale(`${longLocale}-notanextension`)).toBe("en");
      expect(custom.preferredLocale(`${longLocale};q=0, de-DE`)).toBe("en");

      const posixControls = defineLocaleControls({
        locales: ["de", "en-US", "en-US-posix"] as const,
        defaultLocale: "de",
      });
      expect(posixControls.preferredLocale("en-US-u-va-posix")).toBe("en-US-posix");

      const overlongPosixExclusion = `en-US-u-va-posix-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(posixControls.preferredLocale(`${overlongPosixExclusion}, en-US`)).toBe("en-US");
      expect(posixControls.preferredLocale(`${overlongPosixExclusion}, en-US-posix`)).toBe(
        posixControls.preferredLocale("en-US-u-va-posix;q=0, en-US-posix"),
      );

      const posixOnlyControls = defineLocaleControls({
        locales: ["de", "en-US-posix"] as const,
        defaultLocale: "de",
      });
      expect(posixOnlyControls.preferredLocale(`${overlongPosixExclusion}, en-US-posix`)).toBe(
        "de",
      );

      const overlongRepeatedVaPosixExclusion = `en-US-u-va-foobar-va-posix-x-${Array.from({ length: 80 }, (_, i) => `p${i}`).join("-")};q=0`;
      expect(posixControls.preferredLocale(`${overlongRepeatedVaPosixExclusion}, en-US`)).toBe(
        "en-US",
      );
      expect(
        posixOnlyControls.preferredLocale(`${overlongRepeatedVaPosixExclusion}, en-US-posix`),
      ).toBe("de");
    });

    it("handles adversarial exclusion combinations in bounded time", () => {
      const crafted = [
        ...Array.from({ length: 1000 }, (_, i) => `zh-Hans-CN-u-ca-x${i};q=0`),
        ...Array.from({ length: 1000 }, (_, i) => `zh-Hant-TW-u-ca-x${i};q=0.5`),
        "de;q=0.4",
      ].join(",");
      const start = performance.now();
      expect(controls.preferredLocale(crafted)).toBe("en");
      expect(performance.now() - start).toBeLessThan(200);
    });
  });

  describe("serializeChoice validation and Secure attribute", () => {
    it("supports optional Secure attribute while staying backwards-compatible", () => {
      expect(controls.serializeChoice("de")).toBe(
        "locale-choice=de; Path=/; Max-Age=31536000; SameSite=Lax",
      );
      expect(controls.serializeChoice("de", { secure: false })).toBe(
        "locale-choice=de; Path=/; Max-Age=31536000; SameSite=Lax",
      );
      expect(controls.serializeChoice("de", { secure: true })).toBe(
        "locale-choice=de; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
      );
    });

    it("rejects unconfigured or header/attribute-injecting locale values and invalid options", () => {
      for (const invalidLocale of [
        "fr",
        "de; HttpOnly",
        "de\r\nSet-Cookie: evil=1",
        "de\n",
        "",
        null,
        undefined,
      ]) {
        expect(() => controls.serializeChoice(invalidLocale as never)).toThrowError(TypeError);
      }

      expect(() => controls.serializeChoice("de", { secure: "true" as never })).toThrowError(
        TypeError,
      );
      expect(() => controls.serializeChoice("de", null as never)).toThrowError(TypeError);
    });
  });
});
