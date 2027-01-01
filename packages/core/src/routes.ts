/**
 * Opt-in, zero-dependency, parser-free localized route helpers (`@palamedes/core/routes`).
 *
 * Applications that do not opt into localized routes never import this subpath,
 * keeping `@palamedes/core`, `@palamedes/core/compiled`, `@palamedes/core/macro`,
 * and `@palamedes/runtime` at zero extra bytes.
 */

import type { LocaleControls } from "./locale";

// ---------------------------------------------------------------------------
// Route marker
// ---------------------------------------------------------------------------

/**
 * Identity marker for canonical route patterns.
 *
 * Returns `path` unchanged at runtime so it is safe at module scope and in
 * unbundled Node files (such as React Router `app/routes.ts`) without any
 * compiler plugin.
 */
export function defineRoute<const Path extends string>(path: Path): Path {
  return path;
}

// ---------------------------------------------------------------------------
// Route manifest types & validation
// ---------------------------------------------------------------------------

export type RouteManifestData<TLocale extends string = string> = {
  /** Supported locales covered by this manifest. Defaults to keys of `segmentsByLocale`. */
  locales?: readonly TLocale[];
  /**
   * Explicit source locale (also present in `segmentsByLocale` for forward
   * compatibility with mixed source locales).
   */
  sourceLocale?: NoInfer<TLocale>;
  /**
   * Per-locale static URL segment maps (`canonicalSegment -> localizedSegment`).
   * Include `sourceLocale` explicitly so forward and reverse lookups stay
   * self-contained across mixed source locales.
   */
  segmentsByLocale: Record<TLocale, Record<string, string>>;
  /**
   * Optional canonical route patterns without a locale prefix, such as the
   * strings passed to `defineRoute()`. They tell `localizePath()` and
   * `delocalizePath()` which segments of a real URL are parameter values, so a
   * product called `pricing` keeps its slug in `/products/pricing`.
   *
   * A segment is either plain text or a whole parameter (`:param`, `$param`,
   * `{$param}`, `[param]`). Optional parameters and a splat (`*`, `*splat`, `$`,
   * `[...rest]`) can only end a pattern. A path that matches no pattern is
   * mapped segment by segment, as without this list.
   */
  routes?: readonly string[];
  /**
   * Optional per-locale content/MDX slug tables (`idOrCanonicalSlug -> localizedSlug`).
   * Intended for server/build-time lookups; send only per-page `alternates()`
   * to client bundles.
   */
  contentSlugsByLocale?: Partial<Record<NoInfer<TLocale>, Record<string, string>>>;
};

export type RouteManifestIssue<TLocale extends string = string> =
  | {
      code: "invalid-segment";
      locale: TLocale;
      scope: "segment" | "content-slug";
      key: string;
      value: string;
      reason: string;
    }
  | {
      code: "segment-collision";
      locale: TLocale;
      localizedSegment: string;
      keys: [string, string];
    }
  | {
      code: "slug-collision";
      locale: TLocale;
      localizedSlug: string;
      keys: [string, string];
    }
  | {
      code: "missing-locale";
      locale: TLocale;
      reason: string;
    }
  | {
      code: "invalid-route";
      route: string;
      reason: string;
    };

export type RouteAlternatesOptions<TLocale extends string = string> = {
  /** Restrict output to locales where the current page is available. */
  availableLocales?: readonly TLocale[];
};

export type RouteManifest<TLocale extends string = string> = {
  readonly locales: readonly TLocale[];
  readonly sourceLocale: TLocale | undefined;

  /**
   * Translate static segments in `canonicalPath` using `segmentsByLocale[locale]`.
   * Preserves dynamic parameter tokens (`:param`, `$param`, `[param]`, `[...rest]`,
   * `*`, `*splat`, `$`), leading/trailing slash policy, and query/hash suffixes.
   *
   * With `routes` in the manifest data, parameter values stay untouched as well.
   * Only paths with a leading slash are matched against `routes`; a relative path
   * is a fragment of a route and has all its known segments translated.
   */
  localizePath(canonicalPath: string, locale: TLocale): string;

  /**
   * Reverse a localized path back to its canonical path using `locale`'s reverse
   * segment map. Returns `null` when a segment belongs to another locale (or is
   * an untranslated canonical segment that has a different translation in `locale`),
   * while passing through unknown dynamic parameter values cleanly.
   *
   * With `routes` in the manifest data, parameter values stay untouched even if
   * they equal a known segment. Returns `null` when the canonical path would
   * belong to another route than the localized one. Matching ignores case, but
   * only a segment in its exact spelling is translated.
   */
  delocalizePath(localizedPath: string, locale: TLocale): string | null;

  /** Forward lookup for server/build-side content or MDX slugs. */
  localizeSlug(idOrSlug: string, locale: TLocale): string | null;

  /** Reverse lookup for server/build-side content or MDX slugs. */
  delocalizeSlug(localizedSlug: string, locale: TLocale): string | null;

  /**
   * Return only the current page's localized pathnames (`O(locales)` bytes)
   * for passing to `controls.seoLinks()`, `controls.suggest()`, or a client
   * locale switcher without shipping the full route manifest to the browser.
   */
  alternates(
    canonicalPath: string,
    options?: RouteAlternatesOptions<TLocale>,
  ): Partial<Record<TLocale, string>>;
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isDynamicRouteSegment(segment: string): boolean {
  if (segment === "*" || segment === "$") {
    return true;
  }
  if (segment.startsWith(":") || segment.startsWith("$") || segment.startsWith("*")) {
    return true;
  }
  if (segment.startsWith("[") && segment.endsWith("]") && segment.length >= 3) {
    return true;
  }
  return false;
}

function validateStaticSegmentValue(segment: unknown): string | null {
  if (typeof segment !== "string" || segment.length === 0) {
    return "segment must be a non-empty string";
  }
  if (segment === "." || segment === "..") {
    return "dot segments are not allowed";
  }
  if (isDynamicRouteSegment(segment)) {
    return "dynamic parameter syntax is not allowed in static route segments";
  }
  if (/[/\\]/.test(segment)) {
    return "path separators are not allowed inside a single URL segment";
  }
  if (/[?#]/.test(segment)) {
    return "query (?) and hash (#) delimiters are not allowed in URL segments";
  }
  if (segment.includes("%")) {
    return "percent signs are not allowed in URL segments; write encoded characters as plain text";
  }
  if (/\s/.test(segment)) {
    return "whitespace is not allowed in URL segments";
  }
  for (let index = 0; index < segment.length; index += 1) {
    const code = segment.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return "control characters are not allowed in URL segments";
    }
  }
  return null;
}

function splitPathSuffix(input: string): { pathname: string; suffix: string } {
  const queryIndex = input.indexOf("?");
  const hashIndex = input.indexOf("#");
  let cutIndex = -1;
  if (queryIndex !== -1 && hashIndex !== -1) {
    cutIndex = Math.min(queryIndex, hashIndex);
  } else if (queryIndex !== -1) {
    cutIndex = queryIndex;
  } else if (hashIndex !== -1) {
    cutIndex = hashIndex;
  }
  if (cutIndex === -1) {
    return { pathname: input, suffix: "" };
  }
  return { pathname: input.slice(0, cutIndex), suffix: input.slice(cutIndex) };
}

/**
 * Map the segments of a path and keep its slashes, query, and hash. Only
 * leading slashes collapse, because `//host` would be another origin.
 */
function mapPathSegments(
  path: string,
  map: (segments: string[], isAbsolute: boolean) => string[] | null,
): string | null {
  const { pathname, suffix } = splitPathSuffix(path);
  const isAbsolute = pathname.startsWith("/");
  const parts = pathname.replace(/^\/+/, "").split("/");
  const mapped = map(parts.filter(Boolean), isAbsolute);
  if (mapped === null) {
    return null;
  }
  let index = 0;
  const joined = parts.map((part) => (part === "" ? part : mapped[index++])).join("/");
  return `${isAbsolute ? "/" : ""}${joined}${suffix}`;
}

function tryDecodeSegment(segment: string): string | null {
  if (!segment.includes("%")) {
    return null;
  }
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** Look up a URL segment, which may be percent-encoded, by its plain name. */
function lookupSegment(
  table: ReadonlyMap<string, string>,
  segment: string,
  ignoreCase = false,
): string | undefined {
  const find = (name: string) => table.get(ignoreCase ? name.toLowerCase() : name);
  const decoded = tryDecodeSegment(segment);
  return find(segment) ?? (decoded === null ? undefined : find(decoded));
}

function withLowercaseKeys(table: ReadonlyMap<string, string>): Map<string, string> {
  return new Map([...table].map(([key, value]) => [key.toLowerCase(), value]));
}

// ---------------------------------------------------------------------------
// Route pattern matching
// ---------------------------------------------------------------------------

const PARAM_SEGMENT = /^(?::[\w-]+|\$[^{}]+|\{\$[^{}]+\}|\[[\w-]+(?:=[\w-]+)?\])$/;
const OPTIONAL_PARAM_SEGMENT = /^(?::[\w-]+\?|\{-\$[^{}]+\}|\[\[[\w-]+(?:=[\w-]+)?\]\])$/;
const SPLAT_SEGMENT = /^(?:\*[\w-]*|\$|\{\$\}|\[\.{3}[\w-]+(?:=[\w-]+)?\]|\[\[\.{3}[\w-]+\]\])$/;

type RoutePattern = {
  /** Lowercase static segments, and `null` for each parameter. */
  head: Array<string | null>;
  /** How many more segments the optional parameters and the splat accept. */
  tail: number;
};

/** Parse a route pattern, or explain why it isn't supported. */
function parseRoutePattern(route: string): RoutePattern | string {
  const head: RoutePattern["head"] = [];
  let tail = 0;
  for (const segment of route.split("/").filter(Boolean)) {
    if (tail !== Infinity && SPLAT_SEGMENT.test(segment)) {
      tail = Infinity;
    } else if (tail !== Infinity && OPTIONAL_PARAM_SEGMENT.test(segment)) {
      tail += 1;
    } else if (tail > 0) {
      // Routers disagree about which route wins in these cases.
      return "optional parameters and splats are only supported at the end; list each variant instead";
    } else if (PARAM_SEGMENT.test(segment)) {
      head.push(null);
    } else if (/[:*$?#[\]{}]/.test(segment)) {
      return `segment "${segment}" must be either plain text or a single parameter`;
    } else {
      head.push((tryDecodeSegment(segment) ?? segment).toLowerCase());
    }
  }
  return { head, tail };
}

/** One position in the tree of canonical route patterns. */
type RouteNode = {
  fixed: Map<string, RouteNode>;
  param?: RouteNode;
  /** The `tail` of a pattern whose `head` ends here. */
  tail?: number;
};

function addRoutePattern(root: RouteNode, { head, tail }: RoutePattern): void {
  let node = root;
  for (const segment of head) {
    let next = segment === null ? node.param : node.fixed.get(segment);
    if (!next) {
      next = { fixed: new Map() };
      if (segment === null) {
        node.param = next;
      } else {
        node.fixed.set(segment, next);
      }
    }
    node = next;
  }
  node.tail = Math.max(node.tail ?? 0, tail);
}

/**
 * Find the most specific pattern for a path. Returns its static segment for each
 * path segment, and `null` where a parameter or splat takes the value.
 *
 * Static segments beat parameters, and parameters beat the end of a shorter
 * pattern, from left to right. TanStack Router and SvelteKit rank these patterns
 * the same way. Like TanStack Router and React Router by default, it ignores case.
 *
 * `names` holds the canonical segment each path segment stands for, if any.
 */
function matchRoutePattern(
  node: RouteNode,
  names: ReadonlyArray<string | undefined>,
  index = 0,
): Array<string | null> | null {
  if (index < names.length) {
    const name = names[index]?.toLowerCase();
    const fixed = name === undefined ? undefined : node.fixed.get(name);
    const match = fixed ? matchRoutePattern(fixed, names, index + 1) : null;
    if (match) {
      match[index] = name!;
      return match;
    }
    const paramMatch = node.param ? matchRoutePattern(node.param, names, index + 1) : null;
    if (paramMatch) {
      return paramMatch;
    }
  }
  return node.tail !== undefined && names.length - index <= node.tail
    ? names.map(() => null)
    : null;
}

function resolveManifestLocales<TLocale extends string>(
  data: RouteManifestData<TLocale>,
): TLocale[] {
  if (!isPlainRecord(data)) {
    throw new TypeError("Route manifest data must be an object.");
  }
  if (!isPlainRecord(data.segmentsByLocale)) {
    throw new TypeError("Route manifest requires a segmentsByLocale object.");
  }

  if (data.locales !== undefined) {
    if (!Array.isArray(data.locales) || data.locales.length === 0) {
      throw new TypeError("Route manifest locales must be a non-empty array when provided.");
    }
    const seen = new Set<TLocale>();
    const resolved: TLocale[] = [];
    for (const locale of data.locales) {
      if (typeof (locale as unknown) !== "string" || locale.length === 0) {
        throw new TypeError("Route manifest locales must be non-empty strings.");
      }
      if (!seen.has(locale)) {
        seen.add(locale);
        resolved.push(locale);
      }
    }
    return resolved;
  }

  const keys = Object.keys(data.segmentsByLocale) as TLocale[];
  if (keys.length === 0) {
    throw new TypeError("Route manifest segmentsByLocale must include at least one locale.");
  }
  return keys;
}

/**
 * Validate a `RouteManifestData` object without throwing on content errors.
 *
 * Detects missing locale tables, invalid URL segments (`/`, `?`, `#`, `%`,
 * whitespace, control characters, dot segments, or parameter syntax), and
 * per-locale forward/reverse collisions in both `segmentsByLocale` and
 * `contentSlugsByLocale`.
 */
export function validateRouteManifest<TLocale extends string>(
  data: RouteManifestData<TLocale>,
): Array<RouteManifestIssue<TLocale>> {
  const locales = resolveManifestLocales(data);
  const localeSet = new Set<string>(locales);
  const issues: Array<RouteManifestIssue<TLocale>> = [];

  const routes: unknown = data.routes;
  if (
    routes !== undefined &&
    !(Array.isArray(routes) && routes.every((route) => typeof route === "string"))
  ) {
    throw new TypeError("Route manifest routes must be an array of strings when provided.");
  }
  for (const route of data.routes ?? []) {
    const reason = parseRoutePattern(route);
    if (typeof reason === "string") {
      issues.push({ code: "invalid-route", route, reason });
    }
  }

  if (data.sourceLocale !== undefined) {
    if (
      !localeSet.has(data.sourceLocale) ||
      !Object.hasOwn(data.segmentsByLocale, data.sourceLocale)
    ) {
      issues.push({
        code: "missing-locale",
        locale: data.sourceLocale,
        reason: `sourceLocale "${data.sourceLocale}" must have an explicit entry in segmentsByLocale.`,
      });
    }
  }

  for (const locale of locales) {
    const rawTable = Object.hasOwn(data.segmentsByLocale, locale)
      ? data.segmentsByLocale[locale]
      : undefined;
    if (!isPlainRecord(rawTable)) {
      issues.push({
        code: "missing-locale",
        locale,
        reason: `segmentsByLocale is missing an object entry for locale "${locale}".`,
      });
      continue;
    }

    const seenLocalized = new Map<string, string>();
    for (const [canonicalSegment, localizedSegment] of Object.entries(rawTable)) {
      const keyError = validateStaticSegmentValue(canonicalSegment);
      if (keyError) {
        issues.push({
          code: "invalid-segment",
          locale,
          scope: "segment",
          key: canonicalSegment,
          value: String(localizedSegment),
          reason: `canonical key "${canonicalSegment}": ${keyError}`,
        });
        continue;
      }

      const valueError = validateStaticSegmentValue(localizedSegment);
      if (valueError) {
        issues.push({
          code: "invalid-segment",
          locale,
          scope: "segment",
          key: canonicalSegment,
          value: String(localizedSegment),
          reason: valueError,
        });
        continue;
      }

      const existingKey = seenLocalized.get(localizedSegment);
      if (existingKey !== undefined && existingKey !== canonicalSegment) {
        issues.push({
          code: "segment-collision",
          locale,
          localizedSegment,
          keys: [existingKey, canonicalSegment],
        });
        continue;
      }
      seenLocalized.set(localizedSegment, canonicalSegment);
    }
  }

  if (data.contentSlugsByLocale !== undefined) {
    if (!isPlainRecord(data.contentSlugsByLocale)) {
      throw new TypeError("Route manifest contentSlugsByLocale must be an object when provided.");
    }

    for (const [rawLocale, rawSlugTable] of Object.entries(data.contentSlugsByLocale)) {
      const locale = rawLocale as TLocale;
      if (rawSlugTable === undefined) {
        continue;
      }
      if (!localeSet.has(locale)) {
        issues.push({
          code: "missing-locale",
          locale,
          reason: `contentSlugsByLocale references unconfigured locale "${locale}".`,
        });
        continue;
      }
      if (!isPlainRecord(rawSlugTable)) {
        issues.push({
          code: "missing-locale",
          locale,
          reason: `contentSlugsByLocale.${locale} must be an object.`,
        });
        continue;
      }

      const seenSlugs = new Map<string, string>();
      for (const [idOrSlug, localizedSlug] of Object.entries(rawSlugTable)) {
        if (idOrSlug.length === 0) {
          issues.push({
            code: "invalid-segment",
            locale,
            scope: "content-slug",
            key: idOrSlug,
            value: String(localizedSlug),
            reason: "content slug key must be a non-empty string",
          });
          continue;
        }

        const slugError = validateStaticSegmentValue(localizedSlug);
        if (slugError || typeof localizedSlug !== "string") {
          issues.push({
            code: "invalid-segment",
            locale,
            scope: "content-slug",
            key: idOrSlug,
            value: String(localizedSlug),
            reason: slugError ?? "segment must be a non-empty string",
          });
          continue;
        }

        const existingId = seenSlugs.get(localizedSlug);
        if (existingId !== undefined && existingId !== idOrSlug) {
          issues.push({
            code: "slug-collision",
            locale,
            localizedSlug,
            keys: [existingId, idOrSlug],
          });
          continue;
        }
        seenSlugs.set(localizedSlug, idOrSlug);
      }
    }
  }

  return issues;
}

function formatManifestIssues<TLocale extends string>(
  issues: ReadonlyArray<RouteManifestIssue<TLocale>>,
): string {
  return issues
    .map((issue) => {
      switch (issue.code) {
        case "missing-locale":
          return `[missing-locale] ${issue.locale}: ${issue.reason}`;
        case "invalid-segment":
          return `[invalid-segment] ${issue.locale} (${issue.scope} "${issue.key}" -> "${issue.value}"): ${issue.reason}`;
        case "segment-collision":
          return `[segment-collision] ${issue.locale}: "${issue.localizedSegment}" collides for "${issue.keys[0]}" and "${issue.keys[1]}"`;
        case "invalid-route":
          return `[invalid-route] "${issue.route}": ${issue.reason}`;
        case "slug-collision":
          return `[slug-collision] ${issue.locale}: "${issue.localizedSlug}" collides for "${issue.keys[0]}" and "${issue.keys[1]}"`;
        default:
          return String(issue);
      }
    })
    .join("; ");
}

/**
 * Create a validated, parser-free localized route manifest with forward/reverse
 * path mapping and server-side content slug lookup.
 */
export function createRouteManifest<TLocale extends string>(
  data: RouteManifestData<TLocale>,
): RouteManifest<TLocale> {
  const issues = validateRouteManifest(data);
  if (issues.length > 0) {
    throw new TypeError(`Invalid route manifest: ${formatManifestIssues(issues)}`);
  }

  const locales = Object.freeze(resolveManifestLocales(data));
  const localeSet = new Set<string>(locales);
  const sourceLocale = data.sourceLocale;

  const forwardSegments = new Map<TLocale, Map<string, string>>();
  const reverseSegments = new Map<TLocale, Map<string, string>>();
  const allKnownSegments = new Set<string>();

  for (const locale of locales) {
    const forward = new Map<string, string>();
    const reverse = new Map<string, string>();
    for (const [canonical, localized] of Object.entries(data.segmentsByLocale[locale])) {
      forward.set(canonical, localized);
      reverse.set(localized, canonical);
      allKnownSegments.add(canonical);
      allKnownSegments.add(localized);
    }
    forwardSegments.set(locale, forward);
    reverseSegments.set(locale, reverse);
  }

  const forwardSlugs = new Map<TLocale, Map<string, string>>();
  const reverseSlugs = new Map<TLocale, Map<string, string>>();
  for (const locale of locales) {
    const forward = new Map<string, string>();
    const reverse = new Map<string, string>();
    const rawSlugs = data.contentSlugsByLocale?.[locale];
    if (rawSlugs) {
      for (const [idOrSlug, localizedSlug] of Object.entries(rawSlugs)) {
        forward.set(idOrSlug, localizedSlug);
        reverse.set(localizedSlug, idOrSlug);
      }
    }
    forwardSlugs.set(locale, forward);
    reverseSlugs.set(locale, reverse);
  }

  const assertKnownLocale = (locale: TLocale): void => {
    if (typeof locale !== "string" || !localeSet.has(locale)) {
      throw new TypeError(`Unknown route manifest locale "${String(locale)}".`);
    }
  };

  let routeTree: RouteNode | undefined;
  for (const route of data.routes ?? []) {
    routeTree ??= { fixed: new Map() };
    addRoutePattern(routeTree, parseRoutePattern(route) as RoutePattern);
  }
  const caselessForward = new Map<TLocale, Map<string, string>>();
  const caselessReverse = new Map<TLocale, Map<string, string>>();
  for (const locale of routeTree ? locales : []) {
    caselessForward.set(locale, withLowercaseKeys(forwardSegments.get(locale)!));
    caselessReverse.set(locale, withLowercaseKeys(reverseSegments.get(locale)!));
  }

  const matchCanonicalSegments = (segments: readonly string[]): Array<string | null> | null =>
    matchRoutePattern(
      routeTree!,
      segments.map((segment) => tryDecodeSegment(segment) ?? segment),
    );

  const localizePath = (canonicalPath: string, locale: TLocale): string => {
    if (typeof canonicalPath !== "string") {
      throw new TypeError("localizePath: canonicalPath must be a string.");
    }
    assertKnownLocale(locale);

    return mapPathSegments(canonicalPath, (segments, isAbsolute) => {
      const forward = forwardSegments.get(locale)!;
      const route = routeTree && isAbsolute ? matchCanonicalSegments(segments) : null;

      return segments.map((segment, index) => {
        const translate = route ? route[index] !== null : !isDynamicRouteSegment(segment);
        return translate ? (lookupSegment(forward, segment) ?? segment) : segment;
      });
    })!;
  };

  /** Match a localized path against the route patterns, `undefined` if none fits. */
  const delocalizeByRoute = (
    segments: readonly string[],
    locale: TLocale,
  ): string[] | null | undefined => {
    const route = matchRoutePattern(
      routeTree!,
      segments.map((segment) => {
        const name = lookupSegment(caselessReverse.get(locale)!, segment, true);
        // A segment without a table entry has the same form in every locale.
        const isKnown = lookupSegment(caselessForward.get(locale)!, segment, true) !== undefined;
        return name ?? (isKnown ? undefined : (tryDecodeSegment(segment) ?? segment));
      }),
    );
    if (!route) {
      return undefined;
    }

    const reverse = reverseSegments.get(locale)!;
    const canonical = segments.map((segment, index) =>
      route[index] === null ? segment : (lookupSegment(reverse, segment) ?? segment),
    );
    // A parameter value can equal a static canonical segment next to it. The
    // router would then open that other route, so the path has no canonical form.
    const reached = matchCanonicalSegments(canonical);
    return reached?.every((value, index) => value === route[index]) ? canonical : null;
  };

  const delocalizePath = (localizedPath: string, locale: TLocale): string | null => {
    if (typeof localizedPath !== "string") {
      throw new TypeError("delocalizePath: localizedPath must be a string.");
    }
    assertKnownLocale(locale);

    return mapPathSegments(localizedPath, (segments, isAbsolute) => {
      if (routeTree && isAbsolute) {
        const byRoute = delocalizeByRoute(segments, locale);
        if (byRoute !== undefined) {
          return byRoute;
        }
      }

      const reverse = reverseSegments.get(locale)!;
      const canonicalSegments: string[] = [];
      for (const segment of segments) {
        if (isDynamicRouteSegment(segment)) {
          canonicalSegments.push(segment);
          continue;
        }

        const direct = reverse.get(segment);
        if (direct !== undefined) {
          canonicalSegments.push(direct);
          continue;
        }

        if (allKnownSegments.has(segment)) {
          return null;
        }

        const decoded = tryDecodeSegment(segment);
        if (decoded !== null) {
          const decodedMatch = reverse.get(decoded);
          if (decodedMatch !== undefined) {
            canonicalSegments.push(decodedMatch);
            continue;
          }
          if (allKnownSegments.has(decoded)) {
            return null;
          }
        }

        canonicalSegments.push(segment);
      }
      // No route has this localized path, so its canonical path must not open one.
      return routeTree && isAbsolute && matchCanonicalSegments(canonicalSegments)
        ? null
        : canonicalSegments;
    });
  };

  const localizeSlug = (idOrSlug: string, locale: TLocale): string | null => {
    if (typeof idOrSlug !== "string") {
      throw new TypeError("localizeSlug: idOrSlug must be a string.");
    }
    assertKnownLocale(locale);
    return forwardSlugs.get(locale)!.get(idOrSlug) ?? null;
  };

  const delocalizeSlug = (localizedSlug: string, locale: TLocale): string | null => {
    if (typeof localizedSlug !== "string") {
      throw new TypeError("delocalizeSlug: localizedSlug must be a string.");
    }
    assertKnownLocale(locale);

    const reverse = reverseSlugs.get(locale)!;
    const direct = reverse.get(localizedSlug);
    if (direct !== undefined) {
      return direct;
    }

    const decoded = tryDecodeSegment(localizedSlug);
    if (decoded !== null) {
      return reverse.get(decoded) ?? null;
    }

    return null;
  };

  const alternates = (
    canonicalPath: string,
    options?: RouteAlternatesOptions<TLocale>,
  ): Partial<Record<TLocale, string>> => {
    const targetLocales = options?.availableLocales ?? locales;
    const result: Partial<Record<TLocale, string>> = {};
    for (const locale of targetLocales) {
      assertKnownLocale(locale);
      result[locale] = localizePath(canonicalPath, locale);
    }
    return result;
  };

  return {
    locales,
    sourceLocale,
    localizePath,
    delocalizePath,
    localizeSlug,
    delocalizeSlug,
    alternates,
  };
}

// ---------------------------------------------------------------------------
// Router hook adapters (TanStack Router/Start, SvelteKit, React Router)
// ---------------------------------------------------------------------------

type RouterLocaleStrategy = "route" | "domain" | "subdomain" | "tld";

function detectControlsStrategy<TLocale extends string>(
  controls: LocaleControls<TLocale>,
): RouterLocaleStrategy {
  try {
    controls.resolve({ strategy: "domain", requestHost: null });
    return "domain";
  } catch {
    // Not in domain mode; probe canonicalUrl once to distinguish route vs subdomain vs tld.
  }

  const probeUrl = controls.canonicalUrl({
    locale: controls.defaultLocale,
    pathname: "/__palamedes_probe__",
    requestHost: "palamedes-probe.test",
  });

  if (probeUrl.startsWith("/") && !probeUrl.startsWith("//")) {
    return "route";
  }

  try {
    const parsed = new URL(probeUrl.startsWith("//") ? `https:${probeUrl}` : probeUrl);
    if (parsed.pathname !== "/__palamedes_probe__") {
      return "route";
    }
    if (parsed.hostname.endsWith(".palamedes-probe.test")) {
      return "subdomain";
    }
    if (parsed.hostname.startsWith("palamedes-probe.")) {
      return "tld";
    }
  } catch {
    // Fall back to route prefix mode.
  }

  return "route";
}

function resolveUrlLocale<TLocale extends string>(
  url: URL,
  controls: LocaleControls<TLocale>,
  strategy: RouterLocaleStrategy,
  customResolver?: (url: URL) => TLocale | null,
): { locale: TLocale; strippedPrefix: boolean } | null {
  if (customResolver) {
    const resolved = customResolver(url);
    if (!resolved) {
      return null;
    }
    // With a host-based strategy, a first segment like `de` is a parameter value.
    const strippedPrefix =
      strategy === "route" && controls.extractLocaleFromPath(url.pathname) === resolved;
    return { locale: resolved, strippedPrefix };
  }

  switch (strategy) {
    case "route": {
      const locale = controls.extractLocaleFromPath(url.pathname);
      return locale ? { locale, strippedPrefix: true } : null;
    }
    case "domain": {
      const result = controls.resolve({ strategy: "domain", requestHost: url.host });
      return result.source === "host" ? { locale: result.locale, strippedPrefix: false } : null;
    }
    case "subdomain": {
      const result = controls.resolve({ strategy: "subdomain", requestHost: url.host });
      return result.source === "subdomain"
        ? { locale: result.locale, strippedPrefix: false }
        : null;
    }
    case "tld": {
      const result = controls.resolve({ strategy: "tld", requestHost: url.host });
      return result.source === "tld" ? { locale: result.locale, strippedPrefix: false } : null;
    }
  }
}

function stripLeadingLocaleSegment(pathname: string, locale: string): string {
  // `extractLocaleFromPath()` finds the locale behind repeated slashes as well.
  const path = pathname.replace(/^\/+/, "/");
  const prefix = `/${locale}`;
  if (path === prefix) {
    return "";
  }
  if (path.startsWith(`${prefix}/`)) {
    return path.slice(prefix.length);
  }
  return path;
}

function restoreLeadingLocaleSegment(innerPath: string, locale: string): string {
  if (innerPath === "") {
    return `/${locale}`;
  }
  if (innerPath === "/") {
    return `/${locale}/`;
  }
  return innerPath.startsWith("/") ? `/${locale}${innerPath}` : `/${locale}/${innerPath}`;
}

export type TanStackRewriteOptions<TLocale extends string = string> = {
  /** Override auto-detected locale strategy (`route`, `domain`, `subdomain`, `tld`). */
  strategy?: RouterLocaleStrategy;
  /**
   * Custom locale resolver for a URL when not using the standard strategy rules.
   *
   * Required in route mode with `preserveLocalePrefix: false`: internal URLs
   * have no locale there, so `output` asks this function which one to add.
   * Return the locale of the current page, or `null` if its URL has none. Then
   * `output` adds no locale, while `input` still removes one.
   */
  resolveLocale?: (url: URL) => TLocale | null;
  /**
   * Whether the internal TanStack Router route tree keeps the leading `/{locale}`
   * segment (e.g. `routes/$locale.tsx`). Defaults to `true` in route mode and
   * `false` in host-based (`domain`/`subdomain`/`tld`) modes.
   *
   * With `false` in route mode, `input` always removes the prefix and `output`
   * always adds the locale from `resolveLocale`.
   */
  preserveLocalePrefix?: boolean;
  /**
   * Optional handler invoked when `input` encounters a cross-locale segment
   * mismatch. Returns the internal URL, the one the router matches its routes against.
   */
  onMismatch?: (context: { url: URL; locale: TLocale }) => URL | string;
};

export type TanStackRewrite = {
  input: (context: { url: URL }) => URL | string;
  output: (context: { url: URL }) => URL | string;
};

/**
 * Create a `{ input, output }` URL rewrite pair directly consumable by
 * TanStack Router / TanStack Start `createRouter({ rewrite })`.
 */
export function createTanStackRewrite<TLocale extends string>(
  manifest: RouteManifest<TLocale>,
  controls: LocaleControls<TLocale>,
  options?: TanStackRewriteOptions<TLocale>,
): TanStackRewrite {
  const strategy = options?.strategy ?? detectControlsStrategy(controls);
  const preserveLocalePrefix = options?.preserveLocalePrefix ?? strategy === "route";
  const resolveLocale = options?.resolveLocale;
  const addsLocalePrefix = strategy === "route" && !preserveLocalePrefix;

  if (addsLocalePrefix && !resolveLocale) {
    throw new TypeError(
      "createTanStackRewrite: preserveLocalePrefix: false requires resolveLocale when the locale is part of the path, because internal URLs don't contain it.",
    );
  }

  return {
    input({ url }: { url: URL }): URL | string {
      const detected =
        // The prefix of a public URL beats the resolver, which may still report the page being left.
        (addsLocalePrefix ? resolveUrlLocale(url, controls, strategy) : null) ??
        resolveUrlLocale(url, controls, strategy, resolveLocale);
      if (!detected) {
        return url;
      }

      const { locale, strippedPrefix } = detected;
      const innerPath = strippedPrefix
        ? stripLeadingLocaleSegment(url.pathname, locale)
        : url.pathname;
      let canonicalInner = manifest.delocalizePath(innerPath, locale);

      if (canonicalInner === null) {
        if (options?.onMismatch) {
          return options.onMismatch({ url, locale });
        }
        if (!addsLocalePrefix) {
          return url;
        }
        // `output` adds a prefix to every URL, so this one has to lose its own.
        canonicalInner = innerPath;
      }

      const nextPathname =
        strippedPrefix && preserveLocalePrefix
          ? restoreLeadingLocaleSegment(canonicalInner, locale)
          : canonicalInner || "/";

      const next = new URL(url.href);
      next.pathname = nextPathname;
      return next;
    },

    output({ url }: { url: URL }): URL | string {
      const detected = resolveUrlLocale(url, controls, strategy, resolveLocale);
      if (!detected) {
        return url;
      }

      const { locale } = detected;
      // Without a prefix, a first segment like `de` is a parameter value.
      const strippedPrefix = detected.strippedPrefix && !addsLocalePrefix;
      const innerPath = strippedPrefix
        ? stripLeadingLocaleSegment(url.pathname, locale)
        : url.pathname;
      const translated = manifest.localizePath(innerPath, locale);
      // `input` must be able to read the result. Otherwise the router could redirect
      // from one translation to the next, so such a path stays as it is.
      const localizedInner =
        manifest.delocalizePath(translated, locale) === null ? innerPath : translated;

      let nextPathname = localizedInner || "/";
      if (strippedPrefix) {
        nextPathname = restoreLeadingLocaleSegment(localizedInner, locale);
      } else if (addsLocalePrefix) {
        // The internal root becomes `/{locale}`, the form `canonicalUrl()` returns.
        nextPathname = restoreLeadingLocaleSegment(
          localizedInner === "/" ? "" : localizedInner,
          locale,
        );
      }

      const next = new URL(url.href);
      next.pathname = nextPathname;
      return next;
    },
  };
}

export type SvelteKitRerouteOptions<TLocale extends string = string> = {
  /** Override auto-detected locale strategy (`route`, `domain`, `subdomain`, `tld`). */
  strategy?: RouterLocaleStrategy;
  /** Custom locale resolver for a URL when not using the standard strategy rules. */
  resolveLocale?: (url: URL) => TLocale | null;
  /**
   * Keep the leading `/{locale}` segment in the returned pathname (for apps
   * using a `[locale]` root param folder). Defaults to `false`, stripping the
   * locale prefix so `src/routes/...` matches canonical paths directly.
   */
  preserveLocalePrefix?: boolean;
  /** Optional handler invoked when a URL has a cross-locale segment mismatch. */
  onMismatch?: (context: { url: URL; locale: TLocale }) => string;
};

export type SvelteKitReroute = (context: { url: URL }) => string;

/**
 * Create a `reroute` hook directly consumable by SvelteKit `src/hooks.ts`.
 */
export function createSvelteKitReroute<TLocale extends string>(
  manifest: RouteManifest<TLocale>,
  controls: LocaleControls<TLocale>,
  options?: SvelteKitRerouteOptions<TLocale>,
): SvelteKitReroute {
  const strategy = options?.strategy ?? detectControlsStrategy(controls);
  const preserveLocalePrefix = options?.preserveLocalePrefix ?? false;

  return ({ url }: { url: URL }): string => {
    const detected = resolveUrlLocale(url, controls, strategy, options?.resolveLocale);
    if (!detected) {
      return url.pathname;
    }

    const { locale, strippedPrefix } = detected;
    const innerPath = strippedPrefix
      ? stripLeadingLocaleSegment(url.pathname, locale)
      : url.pathname;
    const canonicalInner = manifest.delocalizePath(innerPath, locale);

    if (canonicalInner === null) {
      return options?.onMismatch ? options.onMismatch({ url, locale }) : url.pathname;
    }

    if (strippedPrefix && preserveLocalePrefix) {
      return restoreLeadingLocaleSegment(canonicalInner, locale);
    }

    return canonicalInner || "/";
  };
}

// ---------------------------------------------------------------------------
// Static route config expansion (React Router `app/routes.ts` & similar)
// ---------------------------------------------------------------------------

export type CanonicalRouteEntry<TLocale extends string = string> = {
  /** Canonical route path (e.g. `defineRoute("/products/:slug")`). */
  path?: string;
  /** Route module file path (e.g. `"routes/product.tsx"`). */
  file: string;
  /** Optional stable route identifier. */
  id?: string;
  /** Marks an index route. */
  index?: boolean;
  /** Optional subset of locales where this route is available. */
  locales?: readonly TLocale[];
  /** Optional nested child routes. */
  children?: ReadonlyArray<CanonicalRouteEntry<TLocale>>;
};

export type ExpandedLocalizedRoute<
  TLocale extends string = string,
  TRoute extends CanonicalRouteEntry<TLocale> = CanonicalRouteEntry<TLocale>,
> = Omit<TRoute, "children" | "locales" | "path" | "id"> & {
  locale: TLocale;
  canonicalPath?: string;
  path?: string;
  id?: string;
  children?: Array<ExpandedLocalizedRoute<TLocale, TRoute>>;
};

export type ExpandLocalizedRoutesOptions<TLocale extends string = string> = {
  /** Locales to expand for. Defaults to `manifest.locales`. */
  locales?: readonly TLocale[];
  /**
   * Prefix top-level route paths with the locale segment (e.g. `"/de/produkte/:slug"`).
   * Defaults to `true`. Set `false` for domain/subdomain/TLD routing or when
   * nesting inside a parent locale layout route.
   */
  prefixLocale?: boolean;
  /**
   * Leading slash policy for emitted `path` values:
   * - `"preserve"` (default): matches the input route's leading slash style
   * - `"strip"`: omits leading `/` (e.g. `"de/produkte/:slug"`)
   * - `"ensure"`: guarantees leading `/` (e.g. `"/de/produkte/:slug"`)
   */
  leadingSlash?: "preserve" | "strip" | "ensure";
  /**
   * Custom per-locale route ID formatter. Defaults to `${locale}:${route.id}`
   * when `route.id` is set.
   */
  formatId?: (
    locale: TLocale,
    canonicalId: string | undefined,
    canonicalPath: string | undefined,
  ) => string | undefined;
};

function formatExpandedPath(
  localizedPath: string,
  locale: string,
  addLocalePrefix: boolean,
  originalHadLeadingSlash: boolean,
  leadingSlashPolicy: "preserve" | "strip" | "ensure",
): string {
  let path = localizedPath;

  if (addLocalePrefix) {
    if (path === "" || path === "/") {
      path = `/${locale}`;
    } else if (path.startsWith("/")) {
      path = `/${locale}${path}`;
    } else {
      path = `/${locale}/${path}`;
    }
  }

  const shouldHaveLeadingSlash =
    leadingSlashPolicy === "ensure"
      ? true
      : leadingSlashPolicy === "strip"
        ? false
        : originalHadLeadingSlash;

  if (shouldHaveLeadingSlash) {
    return path.startsWith("/") ? path : `/${path}`;
  }
  return path.startsWith("/") ? path.slice(1) : path;
}

/**
 * Translate the static segments of a pattern, including optional ones (`edit?`).
 * Each is passed on its own, as a relative path: a pattern has no parameter
 * values to protect, and the `?` of an optional segment starts no query.
 */
function localizeRoutePattern<TLocale extends string>(
  manifest: RouteManifest<TLocale>,
  pattern: string,
  locale: TLocale,
): string {
  return pattern
    .split("/")
    .map((segment) => {
      if (segment === "" || isDynamicRouteSegment(segment)) {
        return segment;
      }
      const name = segment.replace(/\?$/, "");
      return `${manifest.localizePath(name, locale)}${segment.slice(name.length)}`;
    })
    .join("/");
}

/**
 * Pure build-time helper for static route configs (such as React Router
 * `app/routes.ts`) that expands canonical route definitions into localized
 * per-locale route entries without mutating inputs.
 */
export function expandLocalizedRoutes<
  TLocale extends string,
  TRoute extends CanonicalRouteEntry<TLocale>,
>(
  manifest: RouteManifest<TLocale>,
  routes: ReadonlyArray<TRoute>,
  options?: ExpandLocalizedRoutesOptions<TLocale>,
): Array<ExpandedLocalizedRoute<TLocale, TRoute>> {
  const targetLocales = options?.locales ?? manifest.locales;
  const prefixLocale = options?.prefixLocale ?? true;
  const leadingSlashPolicy = options?.leadingSlash ?? "preserve";
  const formatId = options?.formatId;

  const expandOne = (
    route: TRoute,
    locale: TLocale,
    isTopLevel: boolean,
  ): ExpandedLocalizedRoute<TLocale, TRoute> | null => {
    if (route.locales && !route.locales.includes(locale)) {
      return null;
    }

    const { children, locales: _ignoredLocales, path, id, ...rest } = route;
    const expanded: Record<string, unknown> = {
      ...rest,
      locale,
    };

    const nextId = formatId
      ? formatId(locale, id, path)
      : id !== undefined
        ? `${locale}:${id}`
        : undefined;
    if (nextId !== undefined) {
      expanded.id = nextId;
    }

    if (path !== undefined) {
      expanded.canonicalPath = path;
      const localized = localizeRoutePattern(manifest, path, locale);
      expanded.path = formatExpandedPath(
        localized,
        locale,
        isTopLevel && prefixLocale,
        path.startsWith("/"),
        leadingSlashPolicy,
      );
    }

    if (children !== undefined) {
      const expandedChildren: Array<ExpandedLocalizedRoute<TLocale, TRoute>> = [];
      for (const child of children) {
        const expandedChild = expandOne(child as TRoute, locale, false);
        if (expandedChild) {
          expandedChildren.push(expandedChild);
        }
      }
      expanded.children = expandedChildren;
    }

    return expanded as ExpandedLocalizedRoute<TLocale, TRoute>;
  };

  const result: Array<ExpandedLocalizedRoute<TLocale, TRoute>> = [];
  for (const locale of targetLocales) {
    for (const route of routes) {
      const expanded = expandOne(route, locale, true);
      if (expanded) {
        result.push(expanded);
      }
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Sticky / breaking-change detection & chain-collapsed 301 redirects
// ---------------------------------------------------------------------------

export type PublishedRouteSnapshot<TLocale extends string = string> = Partial<
  Record<TLocale, Record<string, string>>
>;

export type PublishedRouteRedirect<TLocale extends string = string> = {
  locale: TLocale;
  pageId: string;
  from: string;
  to: string;
  status: 301;
};

export type PublishedRouteDiagnostic<TLocale extends string = string> =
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

export type DiffPublishedRoutesOptions<TLocale extends string = string> = {
  /** Existing redirects from earlier releases to chain-collapse against current routes. */
  previousRedirects?: ReadonlyArray<PublishedRouteRedirect<TLocale>>;
};

export type PublishedRoutesDiff<TLocale extends string = string> = {
  moved: Array<{ locale: TLocale; pageId: string; from: string; to: string }>;
  removed: Array<{ locale: TLocale; pageId: string; from: string }>;
  redirects: Array<PublishedRouteRedirect<TLocale>>;
  diagnostics: Array<PublishedRouteDiagnostic<TLocale>>;
  hasErrors: boolean;
  hasBreakingChanges: boolean;
};

function normalizePublishedPath(pathname: string): string {
  const collapsed = pathname.replace(/\/+/g, "/");
  if (collapsed === "") {
    return "/";
  }
  return collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
}

/**
 * Compare a previously published route snapshot (`Record<TLocale, Record<pageId, path>>`)
 * against the current build's routes. Flags moved and removed published paths,
 * generates chain-collapsed `301` redirect descriptors, and reports redirect
 * collisions with live published routes.
 */
export function diffPublishedRoutes<TLocale extends string>(
  previous: PublishedRouteSnapshot<TLocale>,
  current: PublishedRouteSnapshot<TLocale>,
  options?: DiffPublishedRoutesOptions<TLocale>,
): PublishedRoutesDiff<TLocale> {
  if (!isPlainRecord(previous) || !isPlainRecord(current)) {
    throw new TypeError("diffPublishedRoutes: previous and current must be objects.");
  }

  const localeSet = new Set<TLocale>();
  for (const locale of Object.keys(previous) as TLocale[]) {
    localeSet.add(locale);
  }
  for (const locale of Object.keys(current) as TLocale[]) {
    localeSet.add(locale);
  }
  for (const prior of options?.previousRedirects ?? []) {
    localeSet.add(prior.locale);
  }
  const sortedLocales = [...localeSet].sort((left, right) => left.localeCompare(right));

  const currentByLocale = new Map<TLocale, Map<string, string>>();
  const liveOwnerByLocale = new Map<TLocale, Map<string, string>>();
  for (const locale of sortedLocales) {
    const pages = new Map<string, string>();
    const liveOwners = new Map<string, string>();
    const rawCurrent = current[locale];
    if (rawCurrent) {
      for (const [pageId, pathname] of Object.entries(rawCurrent)) {
        const normalized = normalizePublishedPath(pathname);
        pages.set(pageId, normalized);
        if (!liveOwners.has(normalized)) {
          liveOwners.set(normalized, pageId);
        }
      }
    }
    currentByLocale.set(locale, pages);
    liveOwnerByLocale.set(locale, liveOwners);
  }

  const moved: Array<{ locale: TLocale; pageId: string; from: string; to: string }> = [];
  const removed: Array<{ locale: TLocale; pageId: string; from: string }> = [];
  const diagnostics: Array<PublishedRouteDiagnostic<TLocale>> = [];

  const candidateRedirectsByLocale = new Map<
    TLocale,
    Map<string, PublishedRouteRedirect<TLocale>>
  >();
  for (const locale of sortedLocales) {
    candidateRedirectsByLocale.set(locale, new Map());
  }

  // Seed with previous redirects updated to each page's latest target when known.
  for (const prior of options?.previousRedirects ?? []) {
    const from = normalizePublishedPath(prior.from);
    const currentTarget = currentByLocale.get(prior.locale)?.get(prior.pageId);
    const to = currentTarget ?? normalizePublishedPath(prior.to);
    if (from === to) {
      continue;
    }
    candidateRedirectsByLocale.get(prior.locale)!.set(from, {
      locale: prior.locale,
      pageId: prior.pageId,
      from,
      to,
      status: 301,
    });
  }

  // Compare previous published routes against current routes.
  for (const locale of sortedLocales) {
    const rawPrev = previous[locale];
    if (!rawPrev) {
      continue;
    }
    const currPages = currentByLocale.get(locale)!;
    const localeRedirects = candidateRedirectsByLocale.get(locale)!;

    const sortedPageIds = Object.keys(rawPrev).sort((left, right) => left.localeCompare(right));
    for (const pageId of sortedPageIds) {
      const prevPath = normalizePublishedPath(rawPrev[pageId]!);
      const currPath = currPages.get(pageId);

      if (currPath === undefined) {
        removed.push({ locale, pageId, from: prevPath });
        diagnostics.push({
          code: "published-path-removed",
          severity: "error",
          locale,
          pageId,
          from: prevPath,
        });
        continue;
      }

      if (currPath !== prevPath) {
        moved.push({ locale, pageId, from: prevPath, to: currPath });
        diagnostics.push({
          code: "published-path-moved",
          severity: "warning",
          locale,
          pageId,
          from: prevPath,
          to: currPath,
        });
        localeRedirects.set(prevPath, {
          locale,
          pageId,
          from: prevPath,
          to: currPath,
          status: 301,
        });
      }
    }
  }

  // Collapse redirect chains (`A -> B -> C` becomes `A -> C`), drop self-loops,
  // and reject any redirect whose source shadows a live route in the same locale.
  const redirects: Array<PublishedRouteRedirect<TLocale>> = [];
  for (const locale of sortedLocales) {
    const localeRedirects = candidateRedirectsByLocale.get(locale)!;
    const liveOwners = liveOwnerByLocale.get(locale)!;

    const sortedFroms = [...localeRedirects.keys()].sort((left, right) =>
      left.localeCompare(right),
    );
    for (const from of sortedFroms) {
      const initial = localeRedirects.get(from)!;
      let target = initial.to;
      const visited = new Set<string>([from]);

      while (!liveOwners.has(target) && localeRedirects.has(target) && !visited.has(target)) {
        visited.add(target);
        target = localeRedirects.get(target)!.to;
      }

      if (target === from) {
        continue;
      }

      const livePageId = liveOwners.get(from);
      if (livePageId !== undefined) {
        diagnostics.push({
          code: "redirect-collision",
          severity: "error",
          locale,
          from,
          redirectPageId: initial.pageId,
          livePageId,
        });
        continue;
      }

      redirects.push({
        locale,
        pageId: initial.pageId,
        from,
        to: target,
        status: 301,
      });
    }
  }

  const hasErrors = diagnostics.some((item) => item.severity === "error");
  return {
    moved,
    removed,
    redirects,
    diagnostics,
    hasErrors,
    hasBreakingChanges: moved.length > 0 || removed.length > 0 || hasErrors,
  };
}
