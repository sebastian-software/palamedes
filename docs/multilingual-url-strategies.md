# Multilingual URL And Domain Strategies

Choosing where the language lives in your URLs is an SEO, analytics, consent, and operations decision before it is a routing decision. This guide compares subpaths, subdomains, country-code top-level domains (ccTLDs), explicit language domains, and defensive 301 redirects, then maps each option to Palamedes's locale controls.

## Quick Decision Matrix

For most SaaS products, developer tools, documentation sites, and global companies with one unified offering, **subpaths on a single domain** are the strongest default. Move to subdomains or separate country domains only when a concrete business, legal, or infrastructure constraint outweighs the SEO and operational cost.

| Architecture                           | Example URLs                                                                     | SEO authority                                                  | Geo-targeting                                            | Analytics, ads & consent                                                                        | Ops overhead                                                  | Best fit                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Subpaths** (default)                 | `example.com/`, `example.com/de/`, `example.com/fr/` (or `/en/`, `/de/`, `/fr/`) | Consolidated on one root domain                                | Relies on `hreflang` and content signals                 | Single origin; simplest attribution and one consent banner                                      | Lowest: one domain, one cert, one deploy                      | SaaS, developer tools, docs, global products with one offering                     |
| **Subpaths + defensive ccTLD 301s**    | `example.de` -> `301` -> `example.com/de/`                                       | Consolidated on `example.com`; 301s forward stray link equity  | `hreflang` on `example.com`, plus local type-in capture  | Same single origin on `example.com`; no cross-domain split                                      | Low: DNS + edge 301 rules for bought ccTLDs                   | Global products with a strong home market or regional brand exposure               |
| **Subdomains**                         | `de.example.com`, `fr.example.com`                                               | Partially split across hosts                                   | Relies on `hreflang` and per-host Search Console signals | Cookies can share `.example.com`; browser storage splits; analytics needs cross-subdomain setup | Medium: wildcard DNS/TLS, multi-host CDN/CSP                  | Separate regional clusters, edge origins, or independent team deployments          |
| **Separate ccTLDs / explicit domains** | `example.de`, `example.fr`, or `mein-produkt.de`                                 | Starts at zero per domain; backlinks do not pool automatically | Strongest explicit country signal and local trust        | Separate origins; cross-domain tracking friction and repeated consent banners                   | Highest: per-country domains, TLS, Search Console, host rules | Distinct country catalogs, pricing, legal entities, or local-first consumer brands |

If your application is behind a login wall where search indexing and shareable per-language links do not matter, you do not need locale-carrying URLs at all; use Palamedes's [cookie strategy](./locale-strategies.md#cookie-strategy) instead.

### Decision Rules

- **Start with subpaths** if one team ships one product to multiple languages on one primary domain.
- **Add defensive ccTLD 301 redirects** if customers in key markets naturally type your brand with a local ending (such as a German company buying `example.de` while operating on `example.com`).
- **Choose subdomains** only when hosting topology, regional data residency, or separate deployment pipelines genuinely require separate hostnames.
- **Choose separate ccTLDs or explicit language domains** only when offerings, legal entities, pricing, or local conversion economics differ enough per country to justify building domain authority and operating marketing stacks independently in each market.

## Subpaths And Locale Prefixes (Default Recommendation)

Serving every language under one domain—either with a prefix on every locale (`example.com/en/pricing`, `example.com/de/pricing`, `example.com/fr/pricing`) or with the default language at the root (`example.com/pricing`, `example.com/de/pricing`, `example.com/fr/pricing`)—keeps authority, tracking, and infrastructure unified.

### Why Subpaths Win By Default

- **One pool of SEO domain authority:** Every backlink from German press, a French community forum, or an English release post strengthens `example.com`. New and growing products rarely have enough link volume to build authority from scratch across five separate domains.
- **Clean analytics and ad attribution:** One origin means one analytics property without cross-domain linker parameters, fewer broken referral chains, and cleaner attribution for Google Ads and paid social campaigns. When your marketing site lives on `example.com` and your signed-in product lives on `app.example.com`, keeping all marketing languages on `example.com` preserves straightforward first-party tracking across the same registrable domain.
- **One consent boundary:** Visitors make their cookie and privacy choice once on `example.com`. Switching from English to German does not drop them onto a new registrable domain with another consent banner.
- **Minimal operational surface:** You manage one primary domain, one TLS certificate, one CDN configuration, one Search Console property (with optional URL-prefix properties per language folder if you want separate reporting), and one deployment pipeline.

### Prefixing The Default Locale vs. Leaving Root Unprefixed

Both subpath layouts share the same SEO and operational advantages, but they differ slightly in routing mechanics:

- **Mandatory prefix (`/:locale/...`)**: Every locale—including the default—has an explicit path segment (`/en/pricing`, `/de/pricing`). Routing rules stay symmetric, static paths never collide with a page named `/de`, and caching rules remain uniform. This is the exact layout generated by `defineLocaleControls()` in route mode (`replaceLocaleInPath()`, `canonicalUrl()`, and `seoLinks()`) and verified across Palamedes's `route` framework examples.
- **Unprefixed default locale (`/pricing`, `/de/pricing`)**: Keeps the default language at the root URL and prefixes secondary locales. Because Palamedes leaves routing to your framework rather than shipping a proprietary router wrapper, your app can use unprefixed default URLs; format those default-locale paths and `<link rel="alternate">` tags in your router or head helper rather than calling `replaceLocaleInPath()` directly, since `defineLocaleControls()` always emits a leading `/:locale/...` segment in route mode.

## Hybrid Pattern: Subpaths Plus Defensive ccTLD 301 Redirects

Companies with a strong home market—for example, a German team launching a global developer tool on `example.com`—often feel torn between `example.com/de/` and `example.de`. In practice, you do not have to host a second site to capture local brand traffic.

Buy the key regional ccTLDs defensively (`example.de`, `example.fr`, `example.co.uk`) and point them with a permanent HTTP `301` redirect straight to the matching subpath on your canonical domain:

```text
https://example.de/         -> 301 -> https://example.com/de/
https://example.de/pricing  -> 301 -> https://example.com/de/pricing
https://example.fr/         -> 301 -> https://example.com/fr/
```

This hybrid setup gives you the practical benefits of owning local domains without their ongoing tax:

- **Brand protection and type-in capture:** Local visitors who guess `example.de` land directly on your German pages instead of an error page or a squatter.
- **Preserved link equity:** When a local publication links to `example.de` out of habit, the `301` forwards that authority into `example.com/de/`.
- **Single-origin simplicity:** Your application, analytics, ad pixels, consent banner, TLS setup, and Search Console strategy stay centered on `example.com`.

Keep these rules in mind when running defensive redirects:

- Terminate the `301` at your CDN, reverse proxy, or DNS redirect service so the redirecting ccTLDs never serve application HTML.
- Emit `<link rel="canonical">`, `hreflang` alternates, and XML sitemap entries **only** for `https://example.com/...`—never include the redirecting ccTLDs in `seoLinks()`.
- Wire Palamedes with the normal `route` strategy on `example.com`; the app itself does not need a `tld` or `domain` host configuration.

## Subdomains (`de.example.com`, `fr.example.com`)

Subdomains sit between subpaths and separate country domains. They keep a recognizable brand root while giving each locale its own hostname.

### When Subdomains Make Sense

- **Regional hosting or edge isolation:** You want EU traffic routed to an EU origin and another region routed to a different cluster via DNS without path-based reverse-proxy routing.
- **Independent deployment lifecycles:** Regional teams maintain separate applications, CMS instances, or release schedules that happen to share one root domain.
- **Legacy migration constraints:** An existing regional portal already runs on `de.example.com` and moving it to `/de/` is not yet worth the redirect risk.

### Tradeoffs To Weigh

- **Partial SEO split:** Search engines treat subdomains more independently than subpaths. Links earned by `de.example.com` do not lift `example.com` or `fr.example.com` as reliably as links inside one host. A Search Console Domain property aggregates all subdomains, while URL-prefix properties track each host separately.
- **Shared cookies, split browser storage:** Cookies can be shared across `example.com`, `de.example.com`, and `app.example.com` if explicitly scoped with `Domain=example.com`, which can keep login and consent state unified. However, `localStorage`, `sessionStorage`, and IndexedDB remain isolated per origin, and analytics tools still need explicit cross-subdomain configuration so switching languages is not recorded as an external referral.
- **Extra operational surface:** You need wildcard DNS and TLS certificates (or per-locale certs), multi-host CDN routing, and allowlisted origins across CORS and CSP rules. Because changing hostnames is a cross-origin navigation, every language switch is a full document load.

In Palamedes, subdomains map directly to `hosts: { mode: "subdomain" }`, where the leftmost DNS label is authoritative (`de.example.com/pricing` -> `de`) with no `/:locale/...` path prefix. Every configured locale in `subdomain` mode must be a valid DNS label. See [Subdomain Strategy](./locale-strategies.md#subdomain-strategy).

## Separate ccTLDs And Explicit Language Domains (`example.de`, `example.fr`)

Dedicated country domains (`example.de`, `example.fr`) and localized brand domains (`my-product.com`, `mein-produkt.de`) give each market its own top-level identity.

### When Separate Domains Are Worth The Cost

- **Strong local trust and geo-targeting:** A ccTLD is the clearest country-targeting signal search engines receive, and in consumer e-commerce, local services, legal, finance, or healthcare, buyers often trust a domestic domain noticeably more than a generic `.com`.
- **Genuinely different regional offerings:** Prices, tax rules, product catalogs, fulfillment, legal entities, or terms of service differ substantially by country rather than just by translation.
- **Dedicated regional marketing:** Local teams run independent PR, link-building, and paid acquisition programs in each market and can build domain authority per country.

### Tradeoffs To Weigh

- **Every domain starts at zero authority:** Launching `example.fr` does not inherit the backlink profile of `example.com`. You have to earn authority in every country separately.
- **Cross-domain analytics and ad attribution friction:** Distinct registrable domains cannot share first-party cookies or client storage. Tracking users across `example.de`, `example.com`, and `app.example.com` requires cross-domain linker parameters and degrades more easily under strict browser privacy protections.
- **Repeated consent prompts:** Consent stored on `example.com` is invisible on `example.de`. Unless you build explicit consent transfer across domains, switching languages prompts visitors again.
- **Higher operational and registry overhead:** Each domain requires registration, renewal, registry eligibility checks (some ccTLDs enforce local presence rules), TLS management, its own Search Console property, and explicit host routing.
- **Countries and languages are not 1:1:** A ccTLD identifies a _country_, not a _language_. Switzerland (`.ch`), Belgium (`.be`), and Canada (`.ca`) have multiple official languages, so a country domain alone cannot select a single language without browser negotiation or an additional language path segment.

### Choosing Between Palamedes's `tld` And `domain` Modes

Palamedes separates country-domain setups into two distinct host modes so you do not have to maintain boilerplate maps when only the suffix changes:

- **`hosts.mode: "tld"`** (`example.com`, `example.de`, `example.fr`): Swaps only the rightmost DNS label. A TLD that already matches a supported locale resolves automatically (`.de` -> `de`, `.fr` -> `fr`). Generic or non-matching TLDs use explicit overrides (`tld: { com: "en", at: "de" }`, plus `defaultTld: "com"` for outbound links to the default locale). Unmapped multilingual TLDs such as `.ch` intentionally stay non-authoritative and fall back to `Accept-Language` and then `defaultLocale`. See [TLD Strategy](./locale-strategies.md#tld-strategy).
- **`hosts.mode: "domain"`** (`my-product.com`, `mein-produkt.de`, `mon-produit.fr`): Maps every configured locale to an explicit, distinct complete hostname in `hosts.locales`. Use this when hostnames differ beyond the final label, when you want fixed destination hosts and ports regardless of the incoming `requestHost`, or when locale identifiers are not single DNS labels. See [Domain Strategy](./locale-strategies.md#domain-strategy).

Do not confuse `hosts.mode: "domain"` with `hosts.mode: "map"`. `hosts.mode: "map"` (the default when `hosts` is passed without `mode`) is an advisory host check on top of `route` prefixes (`/en/...`, `/de/...`), not a prefix-free domain strategy. See [Advisory Host Mapping For Routes](./locale-strategies.md#advisory-host-mapping-for-routes).

## Mapping Your Choice To Palamedes

Palamedes keeps message authoring, catalog extraction, and compiled runtime delivery completely independent of your URL architecture. Switching URL strategy later changes your router, redirects, and locale-control wiring—it does not touch your macros or `.po`/`.fcl` catalogs.

| URL architecture                               | Palamedes config in `defineLocaleControls()`                                         | Path shape                    | `seoLinks()` output                                                           | Verification coverage                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------- |
| Subpaths (and subpaths + defensive ccTLD 301s) | Omit `hosts` (use `strategy: "route"`)                                               | `/:locale/...`                | Root-relative paths (`/de/pricing`); prepend your canonical production origin | Full framework example matrix (smoke + Playwright) |
| Subdomains                                     | `hosts: { mode: "subdomain" }`, `protocol: "https"`                                  | No locale prefix (`/pricing`) | Absolute URLs (`https://de.example.com/pricing`) derived from `requestHost`   | Full framework example matrix (smoke + Playwright) |
| Shared-name ccTLDs                             | `hosts: { mode: "tld", defaultTld: "com", tld: { com: "en" } }`, `protocol: "https"` | No locale prefix (`/pricing`) | Absolute URLs (`https://example.de/pricing`) derived from `requestHost`       | Full framework example matrix (smoke + Playwright) |
| Explicit language domains                      | `hosts: { mode: "domain", locales: { ... } }`, `protocol: "https"`                   | No locale prefix (`/pricing`) | Absolute URLs (`https://mein-produkt.de/pricing`) from configured hosts       | Focused core contract tests in `@palamedes/core`   |

### Verified Configuration Examples

All four configurations come from [`defineLocaleControls()`](./api/core.md#locale-controls) in `@palamedes/core/locale`:

```ts
import { defineLocaleControls } from "@palamedes/core/locale";

// 1. Subpaths (default recommendation; pair with edge 301s from defensive ccTLDs)
export const routeLocales = defineLocaleControls({
  locales: ["en", "de", "fr"],
  defaultLocale: "en",
});

// Route-only controls return paths such as "/de/pricing", so resolve them
// against your fixed canonical origin when rendering canonical/hreflang links.
const routeLinks = routeLocales
  .seoLinks({ locale: "de", pathname: "/de/pricing" })
  .map((link) => ({ ...link, href: new URL(link.href, "https://example.com").href }));

// 2. Subdomains
export const subdomainLocales = defineLocaleControls({
  locales: ["en", "de", "fr"],
  defaultLocale: "en",
  protocol: "https",
  hosts: { mode: "subdomain" },
});

// 3. Separate ccTLDs sharing one domain name
export const tldLocales = defineLocaleControls({
  locales: ["en", "de", "fr"],
  defaultLocale: "en",
  protocol: "https",
  hosts: {
    mode: "tld",
    defaultTld: "com",
    tld: { com: "en", at: "de" },
  },
});

// 4. Explicit language domains with distinct hostnames
export const domainLocales = defineLocaleControls({
  locales: ["en", "de", "fr"],
  defaultLocale: "en",
  protocol: "https",
  hosts: {
    mode: "domain",
    locales: {
      en: "example.com",
      de: "mein-produkt.de",
      fr: "mon-produit.fr",
    },
  },
});
```

### Cross-Origin Switching And Host Hardening

When users switch between subdomains, ccTLDs, or explicit language domains on a prerendered site, a host-only choice cookie set on the source origin does not carry across to the destination origin. Use `createChoiceHandoffUrl()` and `consumeChoiceHandoff()` from `@palamedes/core/locale` so the destination origin can persist the user's explicit choice and avoid immediately showing a language mismatch banner. See [Client-Side Suggestions For Prerendered Pages](./locale-strategies.md#client-side-suggestions-for-prerendered-pages).

For any host-based strategy (`subdomain`, `tld`, `domain`, or advisory `map`):

- Allowlist the incoming `Host` header (and strip or validate ports) before passing `requestHost` to `resolve()`, `canonicalUrl()`, `seoLinks()`, or `suggest()`.
- Set `protocol: "https"` for production SEO tags; otherwise host-carrying URLs default to protocol-relative (`//host/path`).
- Pass a fixed canonical build host when prerendering `subdomain` or `tld` sites so preview hostnames never leak into `<link rel="canonical">` or `hreflang` alternates.
- Confirm you own every derived destination host in `subdomain` and `tld` modes—owning `example.com` does not guarantee owning `example.de`.

See [Trusted Proxies And Host Allowlisting](./security.md#trusted-proxies-and-host-allowlisting) for the complete SSR security checklist.

## Checklist Before Locking In URLs

URL structures are cheap to pick early and expensive to change once search engines index your pages. Before shipping to production, verify each item:

1. **Match the URL model to your business structure:** Default to subpaths on one domain unless regional offerings, legal entities, local buyer trust, or deployment topology clearly justify splitting hosts.
2. **Protect key local domains without splitting authority:** Register high-priority ccTLDs (`example.de`, `example.fr`) and point them with edge `301` redirects to the corresponding subpath (`https://example.com/de/`) instead of running duplicate sites.
3. **Check analytics, ads, and app-subdomain continuity:** Confirm how first-party cookies, ad attribution, and analytics behave between your marketing URLs and any separate app host (`app.example.com`).
4. **Check consent scope:** Verify whether switching languages triggers a repeat cookie/privacy banner, and avoid cross-domain consent friction unless separate country domains are genuinely required.
5. **Emit reciprocal `canonical`, `hreflang`, and `x-default` tags:** Use `seoLinks()` (prepending your canonical production origin in route-only mode, or setting `protocol: "https"` in host modes) and make sure every alternate points to the final canonical URL, never to a redirecting domain.
6. **Harden host inputs and redirects:** Allowlist `requestHost` on the server, verify ownership of every generated host, and keep permanent redirects in your reverse proxy, CDN, or framework router.

## Related Documentation

- [Locale Strategies And URL Policies](./locale-strategies.md) — technical rules for `cookie`, `route`, `subdomain`, `tld`, `domain`, `Accept-Language` matching, `seoLinks()`, and choice handoff
- [Security And Deployment Hardening](./security.md#trusted-proxies-and-host-allowlisting) — host allowlisting, forwarding headers, HTTPS cookies, and CSP nonces
- [`@palamedes/core` Locale Controls](./api/core.md#locale-controls) — API signatures and validation guarantees
- [Framework Example Notes](./framework-example-notes.md) — how the example matrix exercises `cookie`, `route`, `subdomain`, and `tld` across supported hosts
