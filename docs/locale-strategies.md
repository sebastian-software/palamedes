# Locale Strategies And URL Policies

Locale controls support five authoritative strategies: cookie, route, domain,
subdomain, and tld. The example matrix proves cookie, route, subdomain, and tld
integrations plus derived host mapping on top of the route strategy. Domain
mapping and SEO link generation have focused core contract tests.

## Choosing A Strategy

| Strategy                             | Example URL               | Locale policy                                                                       |
| ------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------- |
| Cookie (`cookie`)                    | `example.com/pricing`     | Read a stored choice, then browser preferences.                                     |
| Route prefix (`route`)               | `example.com/de/pricing`  | Read the locale from the path.                                                      |
| Subdomain (`subdomain`)              | `de.example.com/pricing`  | Read and replace the leftmost DNS label.                                            |
| Top-level domain (`tld`)             | `product.de/pricing`      | Read and replace the rightmost DNS label, keeping the rest of the hostname.         |
| Explicit language domains (`domain`) | `mein-produkt.de/pricing` | Look up the complete hostname in a configured map; names may differ across locales. |

Use `tld` for `product.com` and `product.de`: the hostname changes only in its
final label. Use `domain` for `my-product.com` and `mein-produkt.de`, or any other
explicit set of language hosts. Both emit paths without locale prefixes. Domain
mode is an additional option; existing TLD deployments can keep their strategy.

The separate `hosts.mode: "map"` option is advisory host mapping for the route
strategy. It retains `/en/...` and `/de/...` paths; it is not the authoritative
`domain` strategy described here.

If you are still deciding between subpaths, subdomains, separate ccTLDs,
explicit language domains, or defensive ccTLD 301 redirects from an SEO,
analytics, consent, and operations perspective, read
[Multilingual URL And Domain Strategies](./multilingual-url-strategies.md)
first. If you also want to translate URL path segments or MDX page slugs from
your PO/FCL catalogs, see
[Localized Routes And Slugs](./localized-routes.md).

## Language Preference Matching

`preferredLocale()` and the `Accept-Language` fallback in `resolve()` match
preferences case-insensitively and return the original configured locale.
For example, `ZH-hant` selects `zh-Hant` and `PT-br` selects `pt-BR`; catalog
identifiers, cookie values, and canonical URLs keep their configured spelling.

Matching follows the header's quality order, retaining header order for equal
qualities. Each preference first tries an exact tag, then its canonical language
tag without extensions. Remaining candidates must share its language and
script. `Intl.Locale.maximize()` supplies missing script and region fields from
the host's likely-subtag data; explicit scripts are preserved. Within that set,
a unique region match wins, followed by a unique locale without a region, then
a single remaining candidate. Ambiguous matches move on to the next preference.
The order of `locales` never breaks a tie.

With `locales: ["en", "zh-Hans", "zh-Hant"]`:

| Preference                                  | Selected locale                      |
| ------------------------------------------- | ------------------------------------ |
| `zh-Hant`, `ZH-hant`, `zh-Hant-TW`, `zh-TW` | `zh-Hant`                            |
| `zh-Hant-CN`                                | `zh-Hant` (the explicit script wins) |
| `zh-CN`, bare `zh`                          | `zh-Hans`                            |
| `zh-Latn`                                   | `en` (unsupported script)            |

Likewise, bare `pt` selects `pt-BR` when both `pt-BR` and `pt-PT` are supported.
A `pt-AO` preference is ambiguous with those two regional catalogs and falls
back to the next preference or `defaultLocale`. No application-specific alias
map is provided; applications needing another policy can choose a configured
locale before calling their request integration.

A `q=0` range excludes its matching configured tags, subtags, and equivalent
maximized tags from preference matching, so inference cannot reintroduce an
excluded locale. These comparisons use canonical language tags too: `iw;q=0`
excludes Hebrew catalogs under their canonical `he` spelling. A more specific
positive range overrides a broader exclusion:
`de-CH, de;q=0` can select configured `de-CH`, but cannot select generic `de`.
A supported positive preference also overrides `*;q=0`. Malformed or unsupported
tags without a configured exact match are ignored. If no preference
matches, controls return `defaultLocale`, including when every candidate was
excluded; the helper does not produce an HTTP 406 response. A wildcard does not
select an arbitrary configured locale.

Persisted choices and route identifiers have a separate exact contract:
`isLocale()`, `normalizeLocale()`, `readChoice()`, cookie resolution, and route
resolution accept only configured spelling. Use preference matching for browser
language input, and exact validation for catalog and route identity.

## Cookie Strategy

Cookie examples follow this rule set:

- if no locale cookie is present, the server picks the best supported locale
  from `Accept-Language`
- a supported locale cookie is authoritative; an unsupported value falls back
  to `Accept-Language`, then the default locale
- there is no recurring mismatch banner once the cookie strategy has an
  explicit cookie value
- locale switches update the cookie and the next request renders with that
  locale
- locale resolution and read-only handlers do not write or renew cookies
- selecting an already stored locale does not submit another switch; the
  mutation handler also skips `Set-Cookie` when the preference is unchanged
- an initial explicit choice still persists the currently rendered locale when
  the cookie is missing or unsupported

This is the verified path for apps that do not encode locale in the URL. On
HTTPS deployments, set `SameSite=Lax; Secure` (and `HttpOnly` when client
JavaScript does not need to read or write the cookie) on server-managed locale
cookies; see [Cookie Attributes And HTTPS](./security.md#cookie-attributes-and-https).

Use a GET resource loader for read-only React Router queries. A POST action
triggers the framework's normal loader revalidation even when it writes no
cookie. The cookie example's server status panel uses a GET resource route for
this reason. Real mutations keep the framework's normal revalidation behavior.

The shared browser contract checks missing, unsupported, and stored cookies in
the TanStack Start, Solid, Waku, React Router, and Remix cookie examples. It
checks read-only response headers, first-time persistence, unchanged selections,
the server mutation guard, and document navigation after a real switch. Next.js
has focused production verifiers for its Server Function transports. Frameworks may refresh route data after a Server Function; the common
contract requires read-only locale resolution without cookie mutation.

## Route Strategy

Route examples use a mandatory locale prefix:

- `/:locale/...`

Route examples follow this rule set:

- the locale in the URL is authoritative
- `Accept-Language` is advisory, not authoritative
- if the browser prefers another supported locale, the page shows a small info
  bar with a switch CTA
- unsupported locale values fall back to the default locale in app-specific
  framework code

This is the verified path for SEO-oriented or shareable locale URLs. For a
complete offline static export combining a route table, page availability,
trailing-slash normalization, and host-owned redirects, see
[Static Multilingual Route Table](#static-multilingual-route-table).

## Advisory Host Mapping For Routes

`hosts.mode: "map"` adds host validation to the route strategy. The route locale
remains authoritative.

The examples treat host mapping as:

- a host-to-locale map such as `de.lvh.me` -> `de`
- an additional validation signal on top of `/:locale/...`
- a source of mismatch hints, not an automatic redirect

When host mapping disagrees with the rendered locale, the example shows the same
info bar used for `Accept-Language` mismatches, but the CTA points to the
canonical host plus path for the recommended locale.

## Domain Strategy

Use `hosts.mode: "domain"` when each locale has an explicit canonical host and
paths have no language prefix. This strategy is called **explicit language
domains**: it maps complete hostnames instead of deriving them from a shared
name as `tld` does. The domains may have unrelated names:

```ts
import { defineLocaleControls } from "@palamedes/core/locale";

const locales = defineLocaleControls({
  locales: ["en", "de"],
  defaultLocale: "en",
  protocol: "https",
  hosts: {
    mode: "domain",
    locales: { en: "product.example", de: "mein-produkt.de" },
  },
});

locales.resolve({ strategy: "domain", requestHost: "mein-produkt.de" });
// { locale: "de", source: "host" }
locales.canonicalUrl({ locale: "de", pathname: "/pricing" });
// https://mein-produkt.de/pricing
locales.seoLinks({ locale: "de", pathname: "/pricing" });
// canonical, en/de alternates, and the English x-default
```

Every configured locale must have a distinct host. Host matching ignores DNS
case and request ports. Destination URLs use the configured host and its optional
port; a development request's port is never copied to another domain. Unknown
hosts fall back to `Accept-Language` and then `defaultLocale`. Applications can
keep a prerendered build's locale authoritative instead of calling `resolve()`.

This is an opt-in strategy. Existing `hosts.mode: "map"` integrations continue
to use locale-prefixed paths and host mismatch suggestions. Switching to domain
mode changes public URLs, so move existing prefixed URLs with application-owned
redirects when adopting it. Language changes still load a new document. For the
SEO authority, cross-domain tracking, consent, and defensive-redirect tradeoffs
against subpaths and subdomains, see
[Multilingual URL And Domain Strategies](./multilingual-url-strategies.md).

### SEO link descriptors

`seoLinks()` returns framework-neutral descriptors with `href`, `rel`, and, for
alternates, `hrefLang`. It uses exactly the URL policy of `canonicalUrl()` and
orders links as the current canonical, one alternate per configured locale, and
an `x-default` pointing to `defaultLocale`. Set `xDefaultLocale` to another
configured locale or `false` to omit that link. Unsupported locale inputs throw
`TypeError`. Query strings are included only when passed as `search`.

Set `protocol: "https"` for absolute production SEO URLs. Without an explicit
protocol, host-based URLs remain protocol-relative; route-only configurations
return paths. For TLD and subdomain strategies, pass the canonical build host as
`requestHost` during prerendering so previews cannot change the public SEO URLs.
The caller owns page availability, rendering the descriptors, sitemap XML, and
any application-specific path normalization.

## Subdomain Strategy

Subdomain examples make the leftmost DNS label authoritative for the locale:

- `de.<app>-subdomain.examples.palamedes.dev` -> `de`

Subdomain examples follow this rule set:

- the leftmost host label is authoritative, resolved by
  `resolve({ strategy: "subdomain", requestHost })`; there is no `/:locale/...`
  path prefix
- `Accept-Language` is advisory, not authoritative: if the browser prefers
  another supported locale, the page shows the same info bar with a switch CTA
- an unknown or missing leftmost label falls back to the best `Accept-Language`
  match, then the default locale
- switching locale loads a different host (the control swaps the leftmost label
  via `canonicalUrl`), so it is always a full document load
- `canonicalUrl` and `suggest` return protocol-relative URLs (`//de.example.com/…`)
  unless the config sets `protocol` (for example `protocol: "https"`). The
  default keeps the same configuration correct on http locally and https in
  production; set it when the URLs must be absolute, as in canonical link tags,
  `hreflang` alternates, or sitemaps. See
  [`defineLocaleControls`](api/core.md#locale-controls).

This is distinct from advisory host mapping. Host mapping is a _validation
signal on top of_ the route strategy, matched against fully configured per-locale
hosts. The authoritative subdomain strategy needs no per-locale host map: the same
`hosts: { mode: "subdomain" }` configuration works unchanged across `lvh.me`
locally and `*.examples.palamedes.dev` in production, because the locale is read
from the label rather than compared to a fixed host.

## TLD Strategy

TLD examples make the top-level domain (the rightmost DNS label) authoritative
for the locale:

- `<app>.examples.palamedes-i18n.de` -> `de`
- `<app>.examples.palamedes-i18n.fr` -> `fr`
- `<app>.examples.palamedes-i18n.com` -> `en` (explicit override)

TLD examples follow this rule set:

- the tld is resolved by `resolve({ strategy: "tld", requestHost })`, three-tiered:
  1. a tld label that already _is_ a supported locale is authoritative
     automatically (`.de` -> `de`, `.es` -> `es`, `.fr` -> `fr`), because the
     country code equals the language code
  2. a tld whose label is not a language code is authoritative when listed in the
     `tld` map. These demos map the generic `.com` to `en`
     (`hosts: { mode: "tld", tld: { com: "en" } }`); real deployments might add
     entries such as `{ at: "de", uk: "en" }`
  3. anything else is deliberately not authoritative and falls back to the best
     `Accept-Language` match (region tags expand, so `de-CH` yields `de`), then
     the default locale
- there is no `/:locale/...` path prefix; the locale lives in the domain
- switching locale swaps the top-level domain (the control swaps the rightmost
  label via `canonicalUrl`), so it is always a full document load. The default
  locale `en` switches to `defaultTld`
  (`hosts: { mode: "tld", defaultTld: "com" }`, so `en` -> `.com`), which the
  `.com` -> `en` override above also serves authoritatively
- as with the subdomain strategy, the emitted URLs are protocol-relative unless
  the config sets `protocol` (for example `protocol: "https"`). See
  [`defineLocaleControls`](api/core.md#locale-controls).

### Why real TLDs need an explicit policy

Unlike the subdomain label — which the operator fully controls, so the label can
simply _be_ the locale — real top-level domains carry meaning the app does not
own. `.de`, `.es`, and `.fr` happen to match a language code and resolve
automatically. `.com` is generic and matches no language, so these demos map it
explicitly to `en` (`{ com: "en" }`), the natural default for a generic TLD.
`.ch` (Switzerland) has four official languages, so it _cannot_ be authoritative
for one of them; left unmapped, it follows the browser's regional preference
(`de-CH` -> `de`) and then the default locale. Country codes whose language is
unambiguous but differs from the code (`.at` -> German, `.uk` -> English) are
opt-in through the same `tld` map. This is why the tld strategy resolves through
an explicit, three-tiered policy rather than the subdomain strategy's pure
label-is-locale rule.

## Client-Side Suggestions For Prerendered Pages

Static sites can keep locale selection in the build and URL while offering a
client-side language suggestion. `suggest()` already provides the decision and
canonical destination; the app supplies browser context and renders any UI it
wants. Palamedes does not read browser globals or change the prerendered page.

```ts
import {
  consumeChoiceHandoff,
  createChoiceHandoffUrl,
  defineLocaleControls,
} from "@palamedes/core/locale";

const locales = defineLocaleControls({
  locales: ["en", "de"],
  defaultLocale: "en",
  hosts: { mode: "tld", defaultTld: "com", tld: { com: "en" } },
});

const currentLocale = locales.preferredLocale(document.documentElement.lang);
const suggestion = locales.suggest({
  currentLocale,
  acceptLanguageHeader: navigator.languages.join(","),
  cookieHeader: document.cookie,
  pathname: location.pathname,
  requestHost: location.host,
  search: location.search,
});

if (suggestion) {
  const href = createChoiceHandoffUrl({
    url: suggestion.recommendedUrl,
    locale: suggestion.recommendedLocale,
    currentOrigin: location.origin,
  });
  const onSelectSuggestion = () => {
    document.cookie = locales.serializeChoice(suggestion.recommendedLocale);
  };
  // Render your own localized link with href and onSelectSuggestion.
}
```

The URL helper carries an explicit choice to a different origin so the
destination can persist its own choice cookie and avoid suggesting a switch
back immediately. On the destination, consume the parameter before making
another suggestion:

```ts
const handoff = consumeChoiceHandoff({
  search: location.search,
  currentLocale,
  locales: locales.locales,
});

if (handoff.choice) {
  document.cookie = locales.serializeChoice(handoff.choice);
}
if (handoff.search !== location.search) {
  history.replaceState(history.state, "", `${location.pathname}${handoff.search}${location.hash}`);
}
```

The helpers are pure. The app owns the rendered copy and markup, the timing of
cookie writes, and URL replacement. Browser language detection alone does not
persist a preference or navigate.

`locales.serializeChoice()` emits `Path=/; Max-Age=31536000; SameSite=Lax` without
`Secure` or `HttpOnly` so it works with `document.cookie` and local HTTP. On HTTPS
deployments, append `; Secure` when writing client-side choice cookies, and set
`Secure` (plus `HttpOnly` only when client JavaScript neither reads nor writes the
cookie) on server-managed locale cookies. See
[Cookie Attributes And HTTPS](./security.md#cookie-attributes-and-https).

## Static Multilingual Route Table

For a static or prerendered site with a route prefix (`/:locale/...`), keep the
host in charge of the route table, page availability, trailing-slash policy, and
redirects while delegating locale validation, prefix manipulation, switch
metadata, and base SEO descriptors to `defineLocaleControls()`.

Keep **stable page IDs** (content keys such as `root`, `team`, and `legal`)
separate from **emitted public paths** and **exported static files**. A content
key identifies the page in code and content collections; it is neither a public
URL nor a filename:

| Page ID (content key) | Logical path | Available locales | Emitted public paths        | Exported static files                        |
| --------------------- | ------------ | ----------------- | --------------------------- | -------------------------------------------- |
| `root`                | `/`          | `en`, `de`        | `/en/`, `/de/`              | `/en/index.html`, `/de/index.html`           |
| `team`                | `/team`      | `en`, `de`        | `/en/team/`, `/de/team/`    | `/en/team/index.html`, `/de/team/index.html` |
| `legal`               | `/legal`     | `de` only         | `/de/legal/` (no `/en/...`) | `/de/legal/index.html`                       |

Notice the difference for `team`: `"team"` is the language-neutral content key,
`/en/team/` and `/de/team/` are the emitted canonical paths,
`/en/team/index.html` and `/de/team/index.html` are the exported files, and an
existing unprefixed inbound link like `/team` is a host redirect rather than a
rendered page. Similarly, `root` maps to `/en/` and `/de/`, never `/en/root/`.

```ts
import { defineLocaleControls } from "@palamedes/core/locale";

type Locale = "en" | "de";
type PageId = "root" | "team" | "legal";

const SITE_ORIGIN = "https://example.com";
const locales = defineLocaleControls({
  locales: ["en", "de"] as const,
  defaultLocale: "en",
});

const ROUTE_TABLE: ReadonlyArray<{
  id: PageId;
  routePath: string;
  availableLocales: readonly Locale[];
}> = [
  { id: "root", routePath: "/", availableLocales: ["en", "de"] },
  { id: "team", routePath: "/team", availableLocales: ["en", "de"] },
  { id: "legal", routePath: "/legal", availableLocales: ["de"] },
];

function ensureTrailingSlash(pathname: string): string {
  const collapsed = pathname.replace(/\/+/gu, "/");
  return collapsed === "" || collapsed === "/"
    ? "/"
    : collapsed.endsWith("/")
      ? collapsed
      : `${collapsed}/`;
}

function emitPublicPath(routePath: string, locale: Locale): string {
  return ensureTrailingSlash(locales.canonicalUrl({ locale, pathname: routePath }));
}

function buildLocaleSwitches(page: (typeof ROUTE_TABLE)[number], currentLocale: Locale) {
  return locales.switchItems({ currentLocale }).map((item) => {
    const available = page.availableLocales.includes(item.locale);
    return {
      ...item,
      available,
      href: available ? emitPublicPath(page.routePath, item.locale) : null,
    };
  });
}

function buildPageSeoLinks(page: (typeof ROUTE_TABLE)[number], currentLocale: Locale) {
  const xDefaultLocale = page.availableLocales.includes(locales.defaultLocale)
    ? locales.defaultLocale
    : false;

  return locales
    .seoLinks({ locale: currentLocale, pathname: page.routePath, xDefaultLocale })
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
```

For `root` and `team`, both `en` and `de` emit self-referencing canonicals,
reciprocal `en` and `de` `hreflang` alternates, and `x-default` pointing to the
English canonical URL (`https://example.com/en/` and
`https://example.com/en/team/`).

### Trailing-Slash Normalization And Unprefixed Inbound Links

In route mode, `defineLocaleControls()` strips trailing slashes
(`canonicalUrl({ locale: "de", pathname: "/team/" })` returns `"/de/team"` and
`replaceLocaleInPath("/en/", "de")` returns `"/de"`). Pick one canonical slash
policy in the host and apply it consistently across emitted links and inbound
redirects:

- **Trailing-slash canonical URLs (directory index exports):** append a single
  trailing slash when emitting public paths (`/en/`, `/en/team/`, `/de/team/`,
  `/de/legal/`) so static hosts serve `<path>/index.html` directly without an
  extra hop. Redirect non-canonical slash forms with a host-owned `301`
  (`/en` -> `/en/`, `/en/team` -> `/en/team/`, `/de/team///` -> `/de/team/`),
  preserving query strings.
- **Slashless canonical URLs (clean-URL hosts):** keep `defineLocaleControls()`'s
  slashless paths directly and redirect incoming trailing slashes (`/en/team/`
  -> `301` -> `/en/team`).

Handle existing unprefixed inbound links in the host as well:

- Use `locales.extractLocaleFromPath(pathname)` to detect requests without a
  configured locale prefix (`null` for `/`, `/team`, `/team/`, and `/legal`).
- Redirect legacy unprefixed links to the canonical prefixed URL owned by the
  host (`/team` and `/team/` -> `301` -> `/en/team/`, preserving query strings).
- For `/`, either emit a static `301` to `/en/` or negotiate at the edge with
  `locales.preferredLocale(acceptLanguageHeader)` returning `302` plus
  `Vary: Accept-Language`.
- When an unprefixed inbound link targets a page unavailable in `defaultLocale`
  (such as `/legal` when only `/de/legal/` exists), redirect only to an
  available translation (`/de/legal/`) or return `404`—never redirect to a
  missing `/en/legal/`.
- Keep every redirect rule in the host (static `_redirects`, CDN edge rules,
  reverse proxy, or framework middleware). Never include redirecting source URLs
  in `canonical`, `hreflang`, `x-default`, or sitemaps.

### Unavailable Translations

When a page exists in only a subset of configured locales (like `legal` in `de`
only), keep unavailable destinations out of every generated link and response:

- **SEO links:** filter `locales.seoLinks()` alternates to `page.availableLocales`
  and pass `xDefaultLocale: false` when `defaultLocale` is unavailable (or pass
  an explicit available locale such as `"de"` only if you intentionally want
  that language to serve all other regions). Calling `seoLinks()` unfiltered on
  `/de/legal/` would otherwise point both `hrefLang: "en"` and `x-default` at a
  missing `/en/legal/`.
- **Locale switches:** wrap `locales.switchItems({ currentLocale })` with the
  route table and mark unavailable locales `{ available: false, href: null }`
  (or omit them). If your UI offers a separate fallback link to `/en/`, keep it
  out of `hreflang`.
- **Client-side suggestions:** gate `locales.suggest()` against
  `page.availableLocales`. Because `suggest()` does not know which pages exist,
  an English browser on `/de/legal/` would otherwise receive a suggestion for
  `/en/legal`.
- **Direct requests:** return `404` for `/en/legal/` instead of rendering German
  copy under an English URL.

### Checking Generated Links Against Exported Files

Validate the static build offline by mapping every generated page path, active
switch `href`, `canonical`, `hreflang`, `x-default`, and host redirect target to
its expected file in the build output set (appending `index.html` for
trailing-slash paths or `.html` otherwise) and failing the build on any
missing destination:

- A complete export (`{"/en/index.html", "/de/index.html", "/en/team/index.html",
"/de/team/index.html", "/de/legal/index.html"}`) produces zero broken links.
- Omitting one file—for example `/de/team/index.html`—immediately flags the
  broken `team:de` page, `team:en` switch, `de` `hreflang` alternates, `team:de`
  canonical, and `/de/team` redirect target.
- The same check catches unfiltered `seoLinks()` output on `legal` because
  `/en/legal/index.html` is absent from the exported file set.

The offline contract test in
`packages/core/src/locale-static-route-table.test.ts` exercises this complete
`root`, `team`, and `legal` route table end to end.

### What `defineLocaleControls` Covers vs. Application Logic

| Concern                                                                                                     | Covered by `defineLocaleControls` today                                                                                                                             | Owned by host / application logic                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configured locale checks (`isLocale`, `normalizeLocale`) and `Accept-Language` matching (`preferredLocale`) | Yes                                                                                                                                                                 | Choosing whether `/` redirects statically to `defaultLocale` (`301`) or negotiates per request (`302` with `Vary: Accept-Language`)                                                                                                         |
| Reading or swapping the leading `/:locale` segment (`extractLocaleFromPath`, `replaceLocaleInPath`)         | Yes (always emits a leading `/:locale` segment without a trailing slash)                                                                                            | Mapping stable page IDs (`root`, `team`, `legal`) to logical paths and exported file paths; for catalog-driven translated URL segments and MDX slugs (such as `/de/impressum/`), opt into [`@palamedes/core/routes`](./localized-routes.md) |
| Headless locale-switch metadata (`switchItems`: `locale`, `label`, `active`, `testId`)                      | Yes                                                                                                                                                                 | Attaching target `href`s and hiding or disabling locales where the current page has no translation                                                                                                                                          |
| Base `canonical`, `hreflang`, and `x-default` descriptors (`canonicalUrl`, `seoLinks`)                      | Yes, including per-locale translated URLs via optional `pathnames` (for example from `routeManifest.alternates()`); `xDefaultLocale` overrides or omits `x-default` | Prepending the fixed production origin in route-only mode, enforcing trailing-slash normalization, and deciding which locales have a published page                                                                                         |
| Mismatch suggestion (`suggest`) and choice cookie helpers (`readChoice`, `serializeChoice`)                 | Yes (pure decision and cookie serialization; accepts optional `pathnames` and returns `null` when unavailable)                                                      | Rendering UI and writing/securing cookies                                                                                                                                                                                                   |
| HTTP redirects, status codes, and `404` responses                                                           | No                                                                                                                                                                  | Trailing-slash redirects (`/en/team` -> `301` -> `/en/team/`), unprefixed inbound links (`/team` -> `301` -> `/en/team/`), and `404` responses for unavailable translations (`/en/legal/`)                                                  |
| Exported-file link integrity verification                                                                   | No                                                                                                                                                                  | Checking generated switches, SEO links, and redirect destinations against the exported static file set and failing the build on missing destinations                                                                                        |

## Security Considerations For Host And Cookie Strategies

Every host-based strategy (`domain`, `subdomain`, `tld`, and advisory `hosts.mode: "map"`)
accepts `requestHost` as caller-supplied input. In `subdomain` and `tld` modes (and as a
fallback in `map` mode), `canonicalUrl()`, `seoLinks()`, and `suggest()` derive destination
URLs directly from `requestHost`.

- Validate `Host` against an allowlist of your canonical production hostnames and pass the
  normalized hostname (stripping or separately validating any port) as `requestHost` to
  `resolve()`, `canonicalUrl()`, `seoLinks()`, or `suggest()`, because `canonicalUrl()`
  copies a request port in `subdomain`, `tld`, and `map` modes when the destination has none.
- Read `X-Forwarded-Host` only behind a trusted reverse proxy that strips and overwrites
  client-supplied forwarding headers on ingress.
- Set `protocol: "https"` for production SEO URLs and pass a fixed canonical build host during
  static prerendering so previews or spoofed headers cannot poison canonical links or redirects.
- Append `; Secure` to `serializeChoice()` on HTTPS and keep server-managed locale cookies
  `SameSite=Lax; Secure` (plus `HttpOnly` only when browser scripts neither read nor write them).

See the full [Security And Deployment Hardening](./security.md) guide for the SSR deployment
checklist, CSP nonce guidance, and catalog/plugin trust boundaries.

## Switching Locale

Locale _strategy_ (cookie, route, subdomain, TLD, or explicit language domains) is independent from the
browser lifecycle. Palamedes treats the selected locale as immutable document
bootstrap state. A switch updates the strategy input and loads a new document:
write the cookie and call `window.location.assign(...)`, submit a normal form,
or follow a plain locale URL.

- the whole app re-renders from a single, consistent server locale
- there is no client-side reactivity contract to uphold
- module-level caches, memoized `Intl` formatters, and already-fetched data are
  discarded and rebuilt, so mixed-locale states cannot occur
- the tradeoff is the navigation UX: scroll and transient client state reset,
  and data may be fetched again

All official examples use this mechanism.

### Why Palamedes Does Not Provide Live Switching

Changing only the active i18n instance would require **every** locale-derived
value in the application to be reactive or keyed by locale. Translation
components are only one part of that state. Common stale values include:

- memoized `Intl.NumberFormat` / `Intl.DateTimeFormat` instances not keyed by locale
- data fetched server-side or cached client-side in the previous locale
- third-party components that snapshot strings on mount

Any of these can silently retain the previous language. Palamedes therefore
does not expose framework subscriptions or claim that an i18n-instance swap is
a safe locale change.

### Unsupported Root-Key Escape Hatch

If an application knowingly accepts the responsibility, it can initialize a
new client i18n instance and remount its entire localized UI:

```tsx
<LocalizedApplication key={locale}>{children}</LocalizedApplication>
```

The new instance must be active **before** the keyed subtree mounts. The key
only resets framework-owned state below that point; module caches, external
stores, query clients, browser state, and third-party code remain the
application's responsibility. Palamedes intentionally provides no convenience
API or correctness guarantee for this pattern.

## Why The Matrix Is Split Per Framework

Each framework family implements routing, request state, and server-side actions
differently. The example matrix is therefore intentionally explicit:

- one cookie app per framework
- one route app per framework
- one subdomain app per framework
- one tld app per framework

This keeps the integration legible and gives Palamedes a real regression
baseline for:

- tests
- docs
- benchmark-style verification artifacts
- future evolution of the shared public locale-control APIs
