# @palamedes/core

[![npm version](https://img.shields.io/npm/v/%40palamedes%2Fcore?logo=npm)](https://www.npmjs.com/package/@palamedes/core)
[![CI](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml)
[![Sponsored by Sebastian Software](https://img.shields.io/badge/Sponsored%20by-Sebastian%20Software-0f172a.svg)](https://oss.sebastian-software.com/)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-0f172a.svg)](https://github.com/sebastian-software/palamedes#license)

Palamedes-owned i18n instance creation and macro entry points.

Use this package when you want the app-facing runtime piece of Palamedes: create
an i18n instance, author messages with macros, and let the surrounding tooling
handle extraction and catalogs.

## Installation

```bash
pnpm add @palamedes/core
```

## Minimal Example

The framework adapters create the instance and load compiled catalogs for you.
Without an adapter, load a generated catalog module before translated code
runs. `pmds catalog compile --target js --output generated` writes one
`<locale>.mjs` module per locale:

```ts
import { createI18n } from "@palamedes/core";
import { setClientI18n } from "@palamedes/runtime";
import { messages } from "./generated/de.mjs";

const i18n = createI18n({ locale: "de" });
i18n.load("de", messages);

setClientI18n(i18n);
```

An instance without a loaded catalog throws `MissingCompiledMessageError` on
every message lookup.

## Compiled Runtime and Errors

The package root and `@palamedes/core/compiled` share one parser-free runtime.
Load generated `CompiledCatalogMessages` before executing messages. Plain ICU
maps are build-time inputs and are rejected by `load()`; compiled constant
strings remain valid. Standard framework integrations own loading.

`createI18n({ locale, timeZone, onMissing, onError })` starts with `locale`
(default `"en"`). Use the same IANA `timeZone` on server and client. Date-only
ISO strings preserve their civil calendar date; other date values are instants.

A missing compiled entry throws `MissingCompiledMessageError`; formatter failures
also propagate to ordinary host error handling. Hooks observe these failures
and cannot suppress them. Source metadata is diagnostic information, never a
replacement message. Valid translation fallbacks are compiled at build time.

See the [v2 migration guide](https://github.com/sebastian-software/palamedes/blob/main/docs/migration-v2.md)
for removed parser APIs and direct-component replacements.

For authoring imports, use:

```ts
import { t } from "@palamedes/core/macro";
```

The macro entry exports `t`, `plural`, `select`, and `selectOrdinal`.
These eager macros must be used inside a function, method, or callback so they
run after the relevant i18n instance has been activated. The transformer and
extractor reject module-scope usage. Class field initializers do not count as
function scope; use a method or getter instead.

## Locale Controls

Use `@palamedes/core/locale` for framework-agnostic locale resolution and
switch UI data:

```ts
import { defineLocaleControls } from "@palamedes/core/locale";

const localeControls = defineLocaleControls({
  locales: ["en", "de"],
  defaultLocale: "en",
});

const locale = localeControls.preferredLocale(request.headers.get("accept-language"));
```

The subpath also exports `parseAcceptLanguage()`, `buildLocaleSwitchItems()`,
and their related types. React and Solid re-export the switch-item helper for
component packages.

`defineLocaleControls` also binds deliberate-choice cookies, canonical URLs, and
suggestion decisions for the cookie, route, domain, subdomain, and tld strategies. Under
the host strategies a locale switch changes the host, so `canonicalUrl()` and
`suggest()` return host-carrying URLs. Those are protocol-relative
(`//host/path`) by default — correct on http locally and https in production —
until the config pins a scheme:

```ts
const localeControls = defineLocaleControls({
  locales: ["en", "de"],
  defaultLocale: "en",
  hosts: { mode: "subdomain" },
  protocol: "https",
});
```

Set `protocol` when the emitted URLs must be absolute, for example in canonical
link tags, `hreflang` alternates, or sitemaps. See
[Locale strategies](https://github.com/sebastian-software/palamedes/blob/main/docs/locale-strategies.md)
and the [core API reference](https://github.com/sebastian-software/palamedes/blob/main/docs/api/core.md#locale-controls).

`defineLocaleControls()` validates its configuration immediately, including a
non-empty unique locale set, the default locale, cookie names, `http`/`https`
protocols, and configured DNS hosts/TLD labels. Locale identifiers only need to
be DNS labels when the `subdomain` or `tld` strategy places them in a host.

**Top-level domain (`tld`)** mode changes `product.com` to `product.de`, keeping
the rest of the hostname. **Explicit language domains (`domain`)** also support
unrelated names such as `my-product.com` and `mein-produkt.de`. Configure
`hosts: { mode: "domain", locales: { en: "product.example", de: "mein-produkt.de" } }`
and resolve requests with `strategy: "domain"`. The map must include every
locale with a distinct host. Both TLD and domain mode omit locale path prefixes;
existing TLD sites do not need to change modes. Existing `mode: "map"` keeps its
prefixed paths and advisory host checks on top of route-based resolution.
`controls.seoLinks({ locale, pathname })` derives canonical and language alternate
link descriptors, including `x-default`; `xDefaultLocale: false` omits the latter.
Use `protocol: "https"` for absolute SEO URLs. Static builds supply their
canonical `requestHost` for TLD/subdomain URLs and retain their build locale.

## Client-Side Language Suggestions

`LocaleControls.suggest()` returns a recommendation and canonical URL without
choosing the UI. Pass browser language preferences, the current page locale,
cookie, host, path, and query from your app. Render a localized link or another
hint that fits the site. Browser preference alone never redirects or writes a
cookie.

For links that cross origins, the `createChoiceHandoffUrl()` helper carries the
deliberate locale choice to the destination. There,
`consumeChoiceHandoff({ search, currentLocale, locales })` validates the choice
against the rendered locale and removes the parameter from the returned search
string. The app decides when to write the choice cookie and replace the visible
URL.

See the [locale strategy guide](https://github.com/sebastian-software/palamedes/blob/main/docs/locale-strategies.md#client-side-suggestions-for-prerendered-pages)
for a complete browser integration example.

## Runtime Formatting

Catalog modules generated by the Palamedes plugins are compiled during the
build. They export one message map: constant translations remain strings, while
dynamic translations are renderer-independent functions. Core, React, and
Solid execute those functions directly without browser ICU parsing or AST
interpretation. Plural/select branches are allocated once when the module
loads, not once per render.

The package root and `@palamedes/core/compiled` export the same parser-free
runtime; `compiled` remains as a compatible alias. Generated catalog modules,
transformed `Trans` components, and compiled MDX import their matching
`compiled` entrypoints automatically.

Both public entrypoints accept only branded `CompiledCatalogMessages` at
runtime. `CatalogMessages` remains a type for build-time string data; compile
those catalogs before application execution. Generated catalogs are executable
modules rather than JSON data: JSON serialization intentionally omits their
function entries. ICU parsing belongs to authoring, validation, and compilation
tooling, not to the application runtime.

Palamedes supports the common ICU argument types that product UIs usually need
inside translated sentences. Author them in macro messages:

```ts
import { t } from "@palamedes/core/macro";

export function paymentSummary(amount: number, when: Date) {
  return t(
    {
      message:
        "Paid {amount, number, ::currency/EUR} on {when, date, medium} at {when, time, short}",
    },
    { amount, when },
  );
}
```

`i18n._()` takes a compiled message ID, not an ICU string. Supported styles:

- `{value, number}` plus `percent`, `integer`, and `::currency/ISO_CODE`
- `{value, date, short|medium|long|full}`
- `{value, time, short|medium|long|full}`

Currency formatting must use the `::currency/ISO_CODE` skeleton form; bare
`currency/ISO_CODE` is outside the supported runtime subset.

Catalog artifact compilation reports unsupported formatter kinds such as `list`,
`duration`, `ago`, and `name` as errors because the runtime does not render
those kinds. Unsupported styles on `number`, `date`, and `time` are errors as
well; the compiler never falls back to default `Intl` formatting for an
unsupported authored style.

### Quoting And Literal Text

Authored text is literal text. `<Trans>` children, MDX text, and template
literals in `t`, in descriptors, and in choice branches need no ICU escaping:
the macros and the extractor quote apostrophes, braces, and tag-like text on
the way into the catalog. `` t`Ada's file` `` stays `Ada's file`, and `` t`Type {name} here` ``
is stored as `Type '{name}' here` and renders `Type {name} here`. Brace groups
separated only by apostrophes share one quote, with the apostrophe escaped as
`''` inside it: `` t`Type {a}'{b}` `` is stored as `Type '{a}''{b}'` and renders
`Type {a}'{b}`. Only `${…}` interpolations and JSX expressions become
placeholders.

Two surfaces take raw ICU instead, where placeholders and ICU quoting are
written by hand and nothing is auto-escaped: a descriptor with a
string-literal `message` — `t({ message: "Hello {name}" }, { name })` — and the
JSX `message` attribute (`<Trans message="Hello {name}" />`). Choice branch
string literals such as `plural(count, { other: "# items" })` sit in between:
apostrophes and tag-like text are literal, while braces and `#` stay ICU
syntax so a branch can hold a nested choice.

For example, `` t`Use <name>` `` and JSX text `Use &lt;name&gt;` both produce
`Use '<name>'` in the catalog. Write the quoted form directly in raw ICU and
translations. Unquoted tags such as `<0>text</0>` still refer to rich components.
A comparison such as `a < b` needs no quoting.

When upgrading from the previous apostrophe rules, review existing raw ICU
messages and translations with an apostrophe immediately before `<`. Use
`''` for a literal apostrophe attached to real markup, as in
`Joneses''<0> file</0>`. Re-extract affected messages and rebuild transformed
modules and catalog artifacts together so they use the same lookup IDs.

ICU quoting and plural offsets are resolved during compilation. Use authored
macros, then run extraction and the normal framework build. Compiled renderers
execute literal and branch instructions without constructing parsed-node trees.

<!-- ferramenta-family:start -->

**palamedes** is part of the [Ferramenta](https://ferramenta.dev) family — A family of Rust tools.

Siblings: [ferroni](https://sebastian-software.github.io/ferroni/) — Oniguruma-compatible regex engine · [ferriki](https://github.com/sebastian-software/ferriki) — Shiki-compatible syntax highlighting · [ferromark](https://sebastian-software.github.io/ferromark/) — Markdown to HTML with a secure default and every GFM extension included. · [ferrolex](https://github.com/sebastian-software/ferrolex) — Spell checking for text and code · [ferrocat](https://ferrocat.dev) — Translation catalog engine · [ferrovia](https://github.com/sebastian-software/ferrovia) — SVGO-compatible SVG optimizer · [ferralk](https://github.com/sebastian-software/ferralk) — Glob matching and parallel filesystem walking · [ferrugo](https://github.com/sebastian-software/ferrugo) — PDF previews for untrusted files.
<!-- ferramenta-family:end -->

## License

[![Sebastian Software](https://brand.sebastian-software.com/sebastian-software/logo-software.svg)](https://oss.sebastian-software.com/)

MIT OR Apache-2.0 © 2026 Sebastian Software
