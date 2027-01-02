# Changelog

<!--
  Everything in this first section is hand-maintained; release-please owns every
  version section below it and never rewrites this one. That is why it must not
  be labeled "Unreleased": the label never expires on its own, so it kept
  telling upgraders that shipped behavior changes were still pending.
  When a note here is no longer worth carrying, delete it.
-->

## Palamedes 2.0

Palamedes 2.0 is a major release. The [v2 release notes](./docs/release-notes-v2.md)
explain what changed, and the [v2 migration guide](./docs/migration-v2.md) is the
complete list of breaking changes and replacements for upgrading from 1.x. The
2.0.0 version section below lists the individual commits.

## Historical Behavior Notes (1.x, superseded by 2.0)

Changes across the 1.x line that need more context than a release entry gives.
All of them shipped in 1.x; the version sections below record the release each
one landed in. Palamedes 2.0 supersedes several of them: it removes
`keepSourceFallbacks`, `stripMessageField`, the runtime `Plural`/`Select`/
`SelectOrdinal` components, the `messageSplitting` opt-in, and lazy parsing of
string catalogs, and it requires `solid-js@^2.0.0-rc.16`. Read them as 1.x
history and use the migration guide for 2.0 behavior.

### Compatibility Notes

- `@palamedes/solid` now targets Solid 2 (`2.0.0-rc.3` or newer) and no longer
  supports Solid 1. The Solid examples use Solid 2 Start Mode directly through
  `@solidjs/vite-plugin`; the retired predecessor integration and its example
  names have been removed.
- First-party host adapters preserve inline source-message fallbacks in macro
  and MDX output by default in both development and production. Set
  `keepSourceFallbacks: false` for compact, hash-only output when bundle size or
  embedding authored source text is a concern. The low-level transform retains
  its stripped default (`keepSourceFallbacks: false`);
  `stripMessageField` remains as a deprecated inverse compatibility option.
  Production host adapters also remove translator comments and context metadata
  from generated runtime descriptors; development keeps them for diagnostics.
- `createI18n()` now starts with `DEFAULT_LOCALE` (`"en"`), so `onMissing` can
  report default-locale misses before the first `load()` or `activate()` call.
- Custom `I18nInstance` implementations must expose an initialized
  `locale: string`; implementations that omitted the property or declared it as
  optional need to update.
- Plural and selectordinal arguments now require a present, numeric value
  (numeric strings still work). A missing or non-finite value throws instead of
  silently coercing to `0` and matching `=0`/`zero` branches; inside
  `_()`/`getMessage()` the error is reported through `onError` and rendering
  falls back to the source message.
- Host-carrying URLs from `canonicalUrl()` and `suggest()` are now
  protocol-relative (`//host/path`) instead of hardcoding `http://`. Set the
  new `protocol` option in `defineLocaleControls` for absolute URLs.
- The runtime `Plural`/`Select`/`SelectOrdinal` components in
  `@palamedes/react` and `@palamedes/solid` now resolve through the active
  i18n instance (catalog entries keyed by the synthesized source pattern are
  honored), normalize `_N` exact-match props to ICU `=N` like the macro
  transform, and reject invalid option props or option text with unbalanced
  braces instead of silently misrendering.
- React and Solid use the new executable-message hook when available and retain
  the previous node-rendering path for older or custom `PalamedesI18n`
  implementations that do not expose it.
- `<Trans>` variable values that are `Date` instances now render as
  deterministic ISO strings (matching `i18n._`), fixing SSR hydration
  mismatches across time zones.
- `pmds report` now counts PO entries flagged `fuzzy` as untranslated and
  reports them in a separate `fuzzy` column, matching gettext conventions.
  Completeness percentages can drop accordingly.
- Palamedes data configs now reject camelCase spellings of known keys
  (`sourceLocale`, `pseudoLocale`, `fallbackLocales`, `sourceReferenceRoot`)
  with a kebab-case hint instead of silently ignoring them, and
  fallback-locale entries must reference configured locales. The native CLI
  reports `palamedes.config.ts`/`.js` files with a specific error instead of
  a generic not-found.
- `Accept-Language` entries with `q=0` are treated as "not acceptable" per
  RFC 9110 and no longer participate in locale negotiation.
- The Vite and Next `.po` loaders report catalog diagnostics through the
  bundler's warning channel (`this.warn` / `emitWarning`) instead of
  `console.warn`.
- The per-package `CHANGELOG.md` files (stale since the 0.6.x per-package
  release era) now point at this root changelog.
- `@palamedes/next-plugin` now declares `next ^16` as its peer range. The
  previously declared `^13 || ^14 || ^15` never worked with the emitted
  top-level `turbopack.rules`/`outputFileTracingRoot` config; on those
  versions the Turbopack transform silently never ran.
- The Next plugin's `include`/`exclude` options now also apply under
  Turbopack (translated into the rule condition), user-supplied
  `turbopack.rules` for the same glob are appended to instead of overwritten,
  and the macro content pre-filter is derived from the canonical macro
  package list (it previously missed `@palamedes/solid/macro`).

### Performance Improvements

- Next.js Client Components can now opt into automatic graph-split PO loading
  with `messageSplitting: true`. Turbopack and webpack load only the active
  document locale's compiled fragments for the evaluated client module graph,
  including fragments discovered by later client navigation, without an
  application-owned catalog boundary or RSC serialization of executable
  messages.
- Next.js Server Functions now compile per-source message fragments and follow
  the server ESM graph through locale-specific lazy imports. Action requests
  load only the active locale's fragments for evaluated action modules and
  transitive helpers instead of copying the complete locale catalog.
- React and Solid now share one internal message renderer between their root
  and `compiled` entrypoints. This removes parallel runtime implementations
  while preserving the parser-free production boundary; lazy raw patterns use
  a parse-only Core capability instead of re-entering catalog lookup.
- Generated catalogs, transformed `Trans` components, and compiled MDX now use
  parser-free `compiled` package entrypoints. The real Vite MDX production
  proof drops from 214.65 kB to 209.25 kB raw JavaScript and from 68.28 kB to
  66.67 kB gzip; `pnpm benchmark:runtime-browser` guards the boundary. Package
  roots retain lazy parsing for hand-written ICU string catalogs.
- Generated PO and FCL catalog modules now emit one map of constant strings and
  executable message functions. Valid dynamic messages bypass browser ICU
  parsing and AST interpretation; manual and invalid string catalogs retain the
  bounded lazy parser and existing fallback behavior. Native and TypeScript
  entry points share one Ferrocat-backed code generator.

## [2.9.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.8.0...palamedes-v2.9.0) (2027-01-02)


### Features

* **site:** keep the thread to three places on the home page ([#1651](https://github.com/sebastian-software/palamedes/issues/1651)) ([7b50e09](https://github.com/sebastian-software/palamedes/commit/7b50e09f56641ec532caff9e5e48dd8cb67a3933))
* **site:** run the thread along the first four stops again ([#1654](https://github.com/sebastian-software/palamedes/issues/1654)) ([a6b594b](https://github.com/sebastian-software/palamedes/commit/a6b594b182f226f72ad958debcc1d00af7f0ac01))
* **site:** run the thread through the whole page on wide screens ([#1656](https://github.com/sebastian-software/palamedes/issues/1656)) ([f342ad4](https://github.com/sebastian-software/palamedes/commit/f342ad4a8e73a8ca578f6fb7fcec35b66e91a181))


### Bug Fixes

* **site:** quiet the sign-up field in the footer ([#1655](https://github.com/sebastian-software/palamedes/issues/1655)) ([c8a5ef8](https://github.com/sebastian-software/palamedes/commit/c8a5ef8ab6e3cf15e939023cd7924069ced54396))
* **site:** restore the space above the closing button ([#1653](https://github.com/sebastian-software/palamedes/issues/1653)) ([9673d1e](https://github.com/sebastian-software/palamedes/commit/9673d1e046f7aa0bcb90d7ed5ee92afd224d3b09))

## [2.8.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.7.0...palamedes-v2.8.0) (2027-01-01)


### Features

* add opt-in route segment extraction, slug audit guardrails, and route manifest compiler ([#1632](https://github.com/sebastian-software/palamedes/issues/1632)) ([49e9a2a](https://github.com/sebastian-software/palamedes/commit/49e9a2a93c45298e16485bbe33c7f4155ed565dd))
* **core:** add opt-in @palamedes/core/routes subpath and locale pathnames ([#1631](https://github.com/sebastian-software/palamedes/issues/1631)) ([b6e178f](https://github.com/sebastian-software/palamedes/commit/b6e178fe10bb8bd53b4e25085dc5e85ea2256d39))
* **site:** show verified monthly CLI observations on /proof when available ([#1634](https://github.com/sebastian-software/palamedes/issues/1634)) ([af7b179](https://github.com/sebastian-software/palamedes/commit/af7b179ddf5483245b708c3151f2e2810770e0d0))
* **vite-plugin:** add lazy palamedes:routes virtual module, MDX slug forwarding, and docs ([#1636](https://github.com/sebastian-software/palamedes/issues/1636)) ([da6a98a](https://github.com/sebastian-software/palamedes/commit/da6a98ae98a1ffad535c9ce18fe8a6597071ca61))


### Bug Fixes

* **core:** keep the locale and parameter values in localized route rewrites ([#1649](https://github.com/sebastian-software/palamedes/issues/1649)) ([2c391c4](https://github.com/sebastian-software/palamedes/commit/2c391c41d80a8af82513573f25a1969f1f16404a))
* **release:** upload CLI release assets to draft release before publishing ([#1637](https://github.com/sebastian-software/palamedes/issues/1637)) ([ea14b8c](https://github.com/sebastian-software/palamedes/commit/ea14b8c30b7b19e61815d6ce89576fa8a74b2f70))
* **site:** dissolve the page above the floating header ([#1638](https://github.com/sebastian-software/palamedes/issues/1638)) ([963eb32](https://github.com/sebastian-software/palamedes/commit/963eb32cdbec2467149aff5d19fe91d3680ea431))
* **site:** dock the header at the top edge on iOS ([#1650](https://github.com/sebastian-software/palamedes/issues/1650)) ([52e27c8](https://github.com/sebastian-software/palamedes/commit/52e27c8d0f5e621ef717d631e4410756d45c22a9))
* **site:** fill the strip behind the clock on iOS ([#1639](https://github.com/sebastian-software/palamedes/issues/1639)) ([31f44fc](https://github.com/sebastian-software/palamedes/commit/31f44fc7312fb908bd6ce9e62189f21574ed5149))


### Performance Improvements

* **core,vite-plugin:** stop re-parsing language headers and inline CSS on every request ([#1642](https://github.com/sebastian-software/palamedes/issues/1642)) ([7d03ccc](https://github.com/sebastian-software/palamedes/commit/7d03cccb78ba5f51d16aa51aa85cf088cfa49c9d))
* **core:** format plurals 4x and numbers 2x faster ([#1640](https://github.com/sebastian-software/palamedes/issues/1640)) ([8324f9f](https://github.com/sebastian-software/palamedes/commit/8324f9f08be8d155aa8f7082e882766348e60335))
* **core:** load compiled catalogs a fifth faster with static keys ([#1643](https://github.com/sebastian-software/palamedes/issues/1643)) ([52471ef](https://github.com/sebastian-software/palamedes/commit/52471ef46fbb1161157e39e5062b4e34b562125b))
* **i18n:** render Rust plurals 4x and look up texts 3x faster ([#1644](https://github.com/sebastian-software/palamedes/issues/1644)) ([644f02a](https://github.com/sebastian-software/palamedes/commit/644f02a8717bba59e1792eb60b529472cb6aacdc))
* **react:** cut Trans server HTML by a third and hydrate fewer nodes ([#1641](https://github.com/sebastian-software/palamedes/issues/1641)) ([edc4b36](https://github.com/sebastian-software/palamedes/commit/edc4b361e11219845156a50e20646140c8d50761))
* **solid,remix:** cut Solid server HTML by a third and halve text nodes ([#1645](https://github.com/sebastian-software/palamedes/issues/1645)) ([b5173da](https://github.com/sebastian-software/palamedes/commit/b5173dafd87cdbe7c8c8bf6bbe8a790fc1504ead))

## [2.7.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.6.0...palamedes-v2.7.0) (2026-12-29)


### Features

* **cli:** support FHS locale lookup and publish standalone CLI release archives ([#1620](https://github.com/sebastian-software/palamedes/issues/1620)) ([d340531](https://github.com/sebastian-software/palamedes/commit/d340531a8726d0d6a024ac656968814a5fca86af))
* **config:** allow per-catalog source-locale overrides ([#1630](https://github.com/sebastian-software/palamedes/issues/1630)) ([39ecfdf](https://github.com/sebastian-software/palamedes/commit/39ecfdf082e0183dcfd1a1ba6c2c7a5903002af1))


### Bug Fixes

* **ci:** restore Next.js canary compatibility and bound audit issue bodies ([#1621](https://github.com/sebastian-software/palamedes/issues/1621)) ([3031f40](https://github.com/sebastian-software/palamedes/commit/3031f40b3b42a0f60a87ad13013ee8f6fb8398c5))
* **deps:** resolve high and critical npm audit findings ([#1628](https://github.com/sebastian-software/palamedes/issues/1628)) ([3b255b4](https://github.com/sebastian-software/palamedes/commit/3b255b46777b477d97760f6775a2fac6a39ff2ac))
* **waku,vite-plugin:** gate Waku dev virtual entry and avoid late optimizeDeps reloads ([#1629](https://github.com/sebastian-software/palamedes/issues/1629)) ([bc1803b](https://github.com/sebastian-software/palamedes/commit/bc1803be596550da96d9db14d7162acf3f199476))

## [2.6.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.5.0...palamedes-v2.6.0) (2026-12-16)


### Features

* **site:** bring back the recut launch film, played from the opening photograph ([#1610](https://github.com/sebastian-software/palamedes/issues/1610)) ([5783d78](https://github.com/sebastian-software/palamedes/commit/5783d780ccffc27490cf235ac7997916aef10c9b))
* **site:** float the header and keep the yarn on the home page ([#1614](https://github.com/sebastian-software/palamedes/issues/1614)) ([dcf73ce](https://github.com/sebastian-software/palamedes/commit/dcf73cea548e78e44f8a38f854176cac4750e2ff))
* **site:** give the pages room below the header and one left edge ([#1615](https://github.com/sebastian-software/palamedes/issues/1615)) ([976de8f](https://github.com/sebastian-software/palamedes/commit/976de8fad9d317dadc33c6a80c02279d6f9cd87c))
* **site:** rebuild the comparison pages as two yarns weighed ([#1608](https://github.com/sebastian-software/palamedes/issues/1608)) ([ad5c193](https://github.com/sebastian-software/palamedes/commit/ad5c193e976ac281046dfc64f4b8f3e99ef3489c))
* **site:** rebuild the framework pages on the thread of their framework ([#1607](https://github.com/sebastian-software/palamedes/issues/1607)) ([3185158](https://github.com/sebastian-software/palamedes/commit/3185158c829c8f65f13d016184e474161be25d4e))
* **site:** rebuild the top-level pages on the home page's chapters ([#1612](https://github.com/sebastian-software/palamedes/issues/1612)) ([1e8564a](https://github.com/sebastian-software/palamedes/commit/1e8564a8d9b0fffb9af2c1aafe0b5811bd31b530))

## [2.5.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.4.0...palamedes-v2.5.0) (2026-12-15)


### Features

* **benchmarks:** measure on a GitHub-hosted runner and keep one current report ([#1593](https://github.com/sebastian-software/palamedes/issues/1593)) ([ee8dc14](https://github.com/sebastian-software/palamedes/commit/ee8dc148b1c61540c98fcfefd7546fdcae503dfb))
* ship installable packages for Vue, Svelte, Nuxt, and SvelteKit ([#1590](https://github.com/sebastian-software/palamedes/issues/1590)) ([b06d33e](https://github.com/sebastian-software/palamedes/commit/b06d33e17689d572dad72bb253f4cc48904b714c))
* **site:** put every page in the Kerameikos family frame ([#1595](https://github.com/sebastian-software/palamedes/issues/1595)) ([d6e61bc](https://github.com/sebastian-software/palamedes/commit/d6e61bcf29ad53ba33c284082eccaa4cb23b6320))
* **site:** quote rounded factor ranges instead of one run's factor ([#1594](https://github.com/sebastian-software/palamedes/issues/1594)) ([4921bc7](https://github.com/sebastian-software/palamedes/commit/4921bc730b19bec75132c3393abc30654e621180))
* **site:** rebuild the home page as the storyline ([#1596](https://github.com/sebastian-software/palamedes/issues/1596)) ([67cc487](https://github.com/sebastian-software/palamedes/commit/67cc487d0c05b89075f89624da6a8af6d89ebf1a))


### Bug Fixes

* **cli:** update app-tracking to 0.12.1 to isolate git origin env ([#1606](https://github.com/sebastian-software/palamedes/issues/1606)) ([344b6c8](https://github.com/sebastian-software/palamedes/commit/344b6c8676401916da46962a755c98c5b4260ff2))
* **deps:** raise the SvelteKit and Nuxt peer floors past known advisories ([#1601](https://github.com/sebastian-software/palamedes/issues/1601)) ([f52823f](https://github.com/sebastian-software/palamedes/commit/f52823f637cb6ba40f240f918c18cb570c362f37)), closes [#1578](https://github.com/sebastian-software/palamedes/issues/1578)
* **deps:** replace yanked serde 1.0.229 with 1.0.230 ([#1589](https://github.com/sebastian-software/palamedes/issues/1589)) ([4d70894](https://github.com/sebastian-software/palamedes/commit/4d708949bda7c363f3292f1e339bed6f6ae47471))
* **next:** recognize inlined Turbopack route runtimes ([#1575](https://github.com/sebastian-software/palamedes/issues/1575)) ([83cf690](https://github.com/sebastian-software/palamedes/commit/83cf6903a619feabc359ab03667128e671ff3aef))
* **next:** recognize Next 16.6 shared runtime bundles and hoisted fragments ([#1603](https://github.com/sebastian-software/palamedes/issues/1603)) ([dfd70fb](https://github.com/sebastian-software/palamedes/commit/dfd70fb16ea889c0a1e38c37ccdba9a7f3f3e571)), closes [#1586](https://github.com/sebastian-software/palamedes/issues/1586)
* **react-router:** require React Router 8.5.1 or newer ([#1602](https://github.com/sebastian-software/palamedes/issues/1602)) ([b1a1c0d](https://github.com/sebastian-software/palamedes/commit/b1a1c0db6c82b37014c76a8106fcd3e389d97c8e)), closes [#1578](https://github.com/sebastian-software/palamedes/issues/1578)
* **site:** restore the SvelteKit page headline the route check pins ([#1597](https://github.com/sebastian-software/palamedes/issues/1597)) ([285a265](https://github.com/sebastian-software/palamedes/commit/285a265565aa68a98d811de0a76ca6e763a9f800))


### Performance Improvements

* **cli:** adopt app-tracking 0.12.0 split queue, cached project hashes, and shared invocation policy ([#1598](https://github.com/sebastian-software/palamedes/issues/1598)) ([7b2baa7](https://github.com/sebastian-software/palamedes/commit/7b2baa7f2a646f01c8b4341710f456d468cf5d57))

## [2.4.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.3.0...palamedes-v2.4.0) (2026-12-08)


### Features

* **cli:** count repository-device pairs in update checks ([#1582](https://github.com/sebastian-software/palamedes/issues/1582)) ([dd50b9f](https://github.com/sebastian-software/palamedes/commit/dd50b9f4559d726c32ba36caa34122e0ecec286f))

## [2.3.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.2.0...palamedes-v2.3.0) (2026-12-08)


### Features

* add translation tools and React catalog HMR ([795ce6c](https://github.com/sebastian-software/palamedes/commit/795ce6c60b0a96db90293b769eb4653ced618228))
* **cli:** check for updates in CI and offer optional usage reporting ([#1581](https://github.com/sebastian-software/palamedes/issues/1581)) ([83dd638](https://github.com/sebastian-software/palamedes/commit/83dd638f6e07122f6d629a2fc3ccb186812628cd))
* **core:** adopt Ferrocat 4 and quote literal tags ([#1576](https://github.com/sebastian-software/palamedes/issues/1576)) ([706c403](https://github.com/sebastian-software/palamedes/commit/706c403c5ba1f6c37b2eb8c99038f34610bea69a))
* **next-plugin:** add experimental per-locale client chunk permutations ([e722926](https://github.com/sebastian-software/palamedes/commit/e722926ca13dc73e930fd2a3810f2aeff59a643d))
* **site:** highlight PO catalogs on the homepage ([#1574](https://github.com/sebastian-software/palamedes/issues/1574)) ([b51a1cc](https://github.com/sebastian-software/palamedes/commit/b51a1ccf49b4c98877f5cda50c6f2e99d607649f))
* **vite:** bootstrap post-prerender static catalogs ([0450ed7](https://github.com/sebastian-software/palamedes/commit/0450ed7b73909dd09eb5d68a4727888c00a408fc))
* **vite:** support static catalog bootstrap and Solid HMR ([050d486](https://github.com/sebastian-software/palamedes/commit/050d4865c381ea8839cb71cf0f026592fa2a08c3))
* **vite:** update tracked Solid translations in place ([25781d8](https://github.com/sebastian-software/palamedes/commit/25781d847cfa73cf67a7687a487ff7ad896ae5e1))


### Bug Fixes

* **benchmarks:** make catalog measurements independent of checkout path ([af76497](https://github.com/sebastian-software/palamedes/commit/af76497c484ca464c0fad4289aba37490118ee3f))
* **benchmarks:** make catalog measurements independent of checkout path ([07caa96](https://github.com/sebastian-software/palamedes/commit/07caa9673de97dc547dc75b2cfa47d69768a1e7a))
* **cli:** catch changes during watch startup ([#1530](https://github.com/sebastian-software/palamedes/issues/1530)) ([87da046](https://github.com/sebastian-software/palamedes/commit/87da046d5c29d67575fb42c07e77abec693e4f95))
* **cli:** prevent path traversal in plugin resolution, locales, and catalog paths ([#1555](https://github.com/sebastian-software/palamedes/issues/1555)) ([b0bc209](https://github.com/sebastian-software/palamedes/commit/b0bc2092b4d1ef6100ff05be21dd2574862b2491))
* **cli:** protect catalog input during conversion ([#1529](https://github.com/sebastian-software/palamedes/issues/1529)) ([afcc0c3](https://github.com/sebastian-software/palamedes/commit/afcc0c3424aac14a0ccf309f354e155dce0d74c5))
* **cli:** report missing merge-driver config ([2e491d4](https://github.com/sebastian-software/palamedes/commit/2e491d45e71401ea2f8bb5b89639b9f3416cf4e6))
* **core,cli:** add recursion depth guards, fallible MDX diagnostics, atomic writes, and plugin shutdown ([#1569](https://github.com/sebastian-software/palamedes/issues/1569)) ([de851be](https://github.com/sebastian-software/palamedes/commit/de851bee9dbd1981d5c80333d38121a443e2207d))
* **core:** eliminate panics in Vue scanner, plural parser, and nested macros ([#1541](https://github.com/sebastian-software/palamedes/issues/1541)) ([#1561](https://github.com/sebastian-software/palamedes/issues/1561)) ([5c9dc08](https://github.com/sebastian-software/palamedes/commit/5c9dc080765924a5b46d47a77d8e54c2118dd8ae))
* **core:** harden locale host, redirect, Accept-Language, and cookie handling ([#1558](https://github.com/sebastian-software/palamedes/issues/1558)) ([c923eec](https://github.com/sebastian-software/palamedes/commit/c923eecacc435fc962b9a62eb0d4d672214bcbad))
* **core:** validate and escape Rust codegen inputs ([#1539](https://github.com/sebastian-software/palamedes/issues/1539)) ([#1559](https://github.com/sebastian-software/palamedes/issues/1559)) ([5b1858a](https://github.com/sebastian-software/palamedes/commit/5b1858aae10779fe321f196980fd3bc67efe3278))
* **deps:** patch vulnerable runtime dependencies ([#1532](https://github.com/sebastian-software/palamedes/issues/1532)) ([a42c714](https://github.com/sebastian-software/palamedes/commit/a42c714091d0dadad64119d4cb4384c8ee2e8af5))
* **deps:** secure benchmark dependency graphs ([#1534](https://github.com/sebastian-software/palamedes/issues/1534)) ([72304a4](https://github.com/sebastian-software/palamedes/commit/72304a46a01a49e9318b2efe1f9d1d41449f5e25))
* harden catalog builds and release isolation ([#1580](https://github.com/sebastian-software/palamedes/issues/1580)) ([a5e9b31](https://github.com/sebastian-software/palamedes/commit/a5e9b31ac7fdb1ba2fe06cfcd6151df67f6beb02))
* **integrations:** fix uncaught crashes, poisoned promises, and prototype lookups ([#1542](https://github.com/sebastian-software/palamedes/issues/1542)) ([#1565](https://github.com/sebastian-software/palamedes/issues/1565)) ([27c2060](https://github.com/sebastian-software/palamedes/commit/27c2060e124269c037aa03d18a9b4be9fa0a5c31))
* **integrations:** harden client bootstrap against script breakout, DOM clobbering, and header spoofing ([#1556](https://github.com/sebastian-software/palamedes/issues/1556)) ([1555c64](https://github.com/sebastian-software/palamedes/commit/1555c647210ee8c7242be41bc3f9a28621748643))
* **integrations:** harden HTML stream transforms and Remix SSR catalog/Trans state ([#1570](https://github.com/sebastian-software/palamedes/issues/1570)) ([c694a41](https://github.com/sebastian-software/palamedes/commit/c694a417acd4b769db634cb4d12e7e05e754eb4a))
* **next-plugin:** inspect evaluated catalog manifest paths ([#1531](https://github.com/sebastian-software/palamedes/issues/1531)) ([2c6294c](https://github.com/sebastian-software/palamedes/commit/2c6294c4a97874b5cc80bfab9dc0056eada8b5df))
* **test:** drain browser artifact receipts before navigation ([8b689e7](https://github.com/sebastian-software/palamedes/commit/8b689e76a51af2e28c9fba2115a07e983006595e))
* **vite:** make catalog HMR fixtures portable ([99fe458](https://github.com/sebastian-software/palamedes/commit/99fe458b5464be896c8165e82232cce6ff57e26c))
* **vite:** reject deferred classic startup scripts ([ea5c1e6](https://github.com/sebastian-software/palamedes/commit/ea5c1e66c86993b5c875e7fcd7695d38cfda4510))


### Performance Improvements

* **ci:** reuse musl addon compilation between runs ([#1498](https://github.com/sebastian-software/palamedes/issues/1498)) ([5257aa4](https://github.com/sebastian-software/palamedes/commit/5257aa4b69b49bc7e4af3e90d4f19228ebdcdd8b))
* **core-node,next-plugin:** avoid double deep-cloning and per-module config SHA-256 hashing ([#1545](https://github.com/sebastian-software/palamedes/issues/1545)) ([#1563](https://github.com/sebastian-software/palamedes/issues/1563)) ([eb4b630](https://github.com/sebastian-software/palamedes/commit/eb4b6303ae106e9138fdb7d7525bf648dfd5a32f))
* **core,cli:** optimize transform source maps, SFC/Vue parsing, warm lint cache, watch mode, and CLI passes ([#1572](https://github.com/sebastian-software/palamedes/issues/1572)) ([d625ccb](https://github.com/sebastian-software/palamedes/commit/d625ccb8f5c698fd0a2c3ba5b104c126c37b06c0))
* **core,integrations:** optimize Intl formatter hot paths, async Remix HTTP compilation, and Next.js permutation emitters ([#1573](https://github.com/sebastian-software/palamedes/issues/1573)) ([3273718](https://github.com/sebastian-software/palamedes/commit/32737188ebc4420a6a0c9cfa175faf6a69ce6ef2))
* **core:** optimize catalog compilation cache and PO catalog updates ([#1544](https://github.com/sebastian-software/palamedes/issues/1544)) ([#1566](https://github.com/sebastian-software/palamedes/issues/1566)) ([ab7e223](https://github.com/sebastian-software/palamedes/commit/ab7e223fd4c24ac16a266520fa0c6d6441a86623))
* **vite-plugin:** cache SSR import-map bindings and batch catalog compilations ([#1568](https://github.com/sebastian-software/palamedes/issues/1568)) ([90fba19](https://github.com/sebastian-software/palamedes/commit/90fba196a074dc144b1b0de42ed268f45a61d17d))

## [2.2.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.1.1...palamedes-v2.2.0) (2026-11-10)


### Features

* **next-plugin:** deliver production client catalogs outside the bundler graph (experimental) ([fa5c2c6](https://github.com/sebastian-software/palamedes/commit/fa5c2c6bce8a70254f9531a794d3fc243d492032))


### Bug Fixes

* **deps:** align native Ferramenta dependencies ([#1510](https://github.com/sebastian-software/palamedes/issues/1510)) ([a1a1819](https://github.com/sebastian-software/palamedes/commit/a1a1819805f6821f1b9897e5c6d3c39bcfb2fe8e))
* **next-plugin:** ignore obsolete cached catalog selections ([#1499](https://github.com/sebastian-software/palamedes/issues/1499)) ([7e8f6df](https://github.com/sebastian-software/palamedes/commit/7e8f6df277a400ea8e44f9dddc5489f6f993b0cb))

## [2.1.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.1.0...palamedes-v2.1.1) (2026-11-05)


### Bug Fixes

* **release:** include license texts in npm packages ([e7642bd](https://github.com/sebastian-software/palamedes/commit/e7642bdf44fad9dce8023c8e1a8447a410c4bcbb))

## [2.1.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v2.0.0...palamedes-v2.1.0) (2026-11-04)


### Features

* **core:** add standalone number and date formatting ([#1486](https://github.com/sebastian-software/palamedes/issues/1486)) ([93060e0](https://github.com/sebastian-software/palamedes/commit/93060e02b509119e9c2c73dd1320ebc18badaad5))
* **site:** restore editorial styling with Ardo 6.3.0 ([6a31a00](https://github.com/sebastian-software/palamedes/commit/6a31a00bc9da105df251756fa66b5c9bd7244715))
* **vite-plugin:** share one message asset per output chunk ([56092a4](https://github.com/sebastian-software/palamedes/commit/56092a4c1e55a79989873973c5c29f2736ced966)), closes [#1483](https://github.com/sebastian-software/palamedes/issues/1483)


### Bug Fixes

* **deps:** adopt app-tracking 0.7.1 ([bb28c93](https://github.com/sebastian-software/palamedes/commit/bb28c9349c287a359c64d4f50569ff60d8fd08dd))
* **site:** preserve muted footer text contrast ([b6f36e6](https://github.com/sebastian-software/palamedes/commit/b6f36e6bda0bf5e3c5dd6d41322dd91da4f352ce))

## [2.0.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.25.1...palamedes-v2.0.0) (2026-10-29)


### ⚠ BREAKING CHANGES

* require Node.js 24.3 for v2 ([#1466](https://github.com/sebastian-software/palamedes/issues/1466))
* import createCompiledMessageRuntime and ExecutableMessageRenderer from @palamedes/core/internal; applications render rich text through the framework Trans macro instead.
* the five functions and two types are no longer exported from @palamedes/runtime. Applications do not call them; custom integrations import them from the Internal @palamedes/runtime/internal subpath, which is not covered by SemVer.
* @palamedes/react-router-rsc is not released for v2. Move to React Router Framework Mode, or to Next.js or Waku for React Server Components.
* unify projectRoot, configPath and include/exclude across adapters ([#1412](https://github.com/sebastian-software/palamedes/issues/1412))
* **rust:** palamedes-build functions return palamedes_build::Error instead of Box<dyn Error>. Matches on palamedes_i18n::Error need a wildcard arm. Hidden items are no longer covered by SemVer.
* tighten runtime instance type, require Trans id, internalize renderer interface ([#1414](https://github.com/sebastian-software/palamedes/issues/1414))
* failOnCompileError, messageSplitting, experimentalGraphSplitting, the Next cwd option and keepSourceFallbacks now throw. Rename keepSourceFallbacks to includeSourceMetadata and mdx.keep-source-fallbacks to mdx.include-source-metadata.
* `@palamedes/vite-plugin/server` (`createViteServerI18n`, `ViteServerI18nOptions`) and `@palamedes/vite-plugin/react-router` (`createReactRouterCatalogDelivery` and its `ReactRouter*` types) are removed. Use `createBundledServerI18n` from `@palamedes/runtime/server/bundled` and `createViteCatalogDelivery` from `@palamedes/vite-plugin/delivery`.
* @palamedes/eslint-plugin is no longer shipped. Use pmds lint and migrate host rule settings and suppression directives to native config.
* **cli:** source patterns use the Ferralk dialect, and building from source requires Rust 1.96.
* **mdx:** use the v2 source range contract
* **v2:** complete transparent catalog delivery and migration proofs ([#1226](https://github.com/sebastian-software/palamedes/issues/1226))
* **v2:** unify public compiled-only runtimes ([#1223](https://github.com/sebastian-software/palamedes/issues/1223))
* **compiler:** reject invalid and unsupported ICU during compilation ([#1220](https://github.com/sebastian-software/palamedes/issues/1220))

### Features

* **benchmarks:** add Blacksmith runs and homepage platform comparison ([#1334](https://github.com/sebastian-software/palamedes/issues/1334)) ([88bd86d](https://github.com/sebastian-software/palamedes/commit/88bd86d3229778969dd70d21ff84c1911c6b15b1))
* **benchmarks:** compare framework extraction and catalog updates ([6c60fb7](https://github.com/sebastian-software/palamedes/commit/6c60fb7abaf9f093db8a80a3db284f2c9f7ced7b))
* **benchmarks:** publish verified Linux and macOS measurements ([#1336](https://github.com/sebastian-software/palamedes/issues/1336)) ([6b64339](https://github.com/sebastian-software/palamedes/commit/6b64339a7afe92db2a57b13d4773dfcbf624c777))
* **cli:** adopt Ferralk 1.1 source discovery ([aad6965](https://github.com/sebastian-software/palamedes/commit/aad69656e1a9d82285727527caaeb43c17710b99))
* **cli:** embed English, German, and Spanish presentation ([3df8d24](https://github.com/sebastian-software/palamedes/commit/3df8d24d9a0011a4beb5b737c93c34f92a5b9510))
* **cli:** integrate opt-in app-tracking for v2 ([23c440f](https://github.com/sebastian-software/palamedes/commit/23c440fd369ce1828ffc7df0cac154831121e7a8))
* **cli:** support French alongside all demo languages ([b3629c4](https://github.com/sebastian-software/palamedes/commit/b3629c41eaed9eabb1aabc94a9829a78847dab7c))
* **compiler:** reject invalid and unsupported ICU during compilation ([#1220](https://github.com/sebastian-software/palamedes/issues/1220)) ([5e712f3](https://github.com/sebastian-software/palamedes/commit/5e712f3762dbff7897a4156a2a1415f66e2af5b2))
* **core-node:** inspect native machine translation integrity ([#1344](https://github.com/sebastian-software/palamedes/issues/1344)) ([fa6397e](https://github.com/sebastian-software/palamedes/commit/fa6397e1e0470cd3ea4f1fe03b0646caa0df1915))
* **core:** add explicit language domains and SEO links ([#1388](https://github.com/sebastian-software/palamedes/issues/1388)) ([a8e893d](https://github.com/sebastian-software/palamedes/commit/a8e893df87a04765d2fef526c4de06ae369c0f12))
* **core:** add headless locale handoff helpers ([e0c8dc4](https://github.com/sebastian-software/palamedes/commit/e0c8dc4255e29d12937600b37df17cf8ef3973c3))
* **core:** add opt-in target text review checks ([d99d186](https://github.com/sebastian-software/palamedes/commit/d99d186f6d47daf30d0c384befc88e3fc3a37a73))
* **core:** add opt-in target text review checks ([6df47be](https://github.com/sebastian-software/palamedes/commit/6df47be98a505442d55a5e5027c9bdeb0775346b))
* **demos:** add four locale strategies for component frameworks ([a47efd3](https://github.com/sebastian-software/palamedes/commit/a47efd3d416755f98de7ce8474a1b30efa23d459))
* **examples:** align Remix booking demos and add French locales ([58bf3f5](https://github.com/sebastian-software/palamedes/commit/58bf3f58303d3af37114e1471e47c2203020bc0a))
* **examples:** build a localized Node backend with the Vite plugin ([a9cb754](https://github.com/sebastian-software/palamedes/commit/a9cb7541c9ab476823e8c7869ca93dd112455d8d))
* **examples:** complete French in focused fixtures ([3f3ed45](https://github.com/sebastian-software/palamedes/commit/3f3ed4585cfe9d033174224ac2dab1b385ea1ba0))
* **examples:** complete stable Remix 3 browser parity ([b67065f](https://github.com/sebastian-software/palamedes/commit/b67065f0f999f3e0d491d36098bf0f43d23da0af))
* **examples:** prepare the shared Bunny demo rollout ([171aa0b](https://github.com/sebastian-software/palamedes/commit/171aa0b5ab005602e14a56cb80fed9dca2b4312d))
* **mdx:** adopt Ferromark 3.6 metadata and diagnostics ([bafb201](https://github.com/sebastian-software/palamedes/commit/bafb201678d1c8c62f75ad4fd63a7b4597a37214))
* **mdx:** migrate native adapter to Ferromark 3 ([8cfd4ba](https://github.com/sebastian-software/palamedes/commit/8cfd4baa348cdd5b635d920942bc399d0f838bda))
* **next:** own compiled catalog delivery and host failure recovery ([#1225](https://github.com/sebastian-software/palamedes/issues/1225)) ([50b4908](https://github.com/sebastian-software/palamedes/commit/50b49083623feb60ad06f0653f318ece6466a239))
* **node:** run JavaScript macros at runtime without a bundler ([ea710d3](https://github.com/sebastian-software/palamedes/commit/ea710d3b60e2a074ec3832cef1ec000c446b640a)), closes [#1270](https://github.com/sebastian-software/palamedes/issues/1270)
* **nuxt:** add a four-language Node SSR proof ([#1321](https://github.com/sebastian-software/palamedes/issues/1321)) ([4a86c43](https://github.com/sebastian-software/palamedes/commit/4a86c436d6890145d9edd86efe2ed7ed8b0c7cef))
* **react-router:** add the Framework Mode adapter ([#1419](https://github.com/sebastian-software/palamedes/issues/1419)) ([7168be7](https://github.com/sebastian-software/palamedes/commit/7168be73bd1f79ff8a3b3a1231ce6da5c2125278))
* **remix:** own compiled catalog delivery and shared server loading ([#1228](https://github.com/sebastian-software/palamedes/issues/1228)) ([6123230](https://github.com/sebastian-software/palamedes/commit/6123230da57ed095be5ac0e49775c56a936c4576))
* **remix:** support stable Remix 3 ([#1264](https://github.com/sebastian-software/palamedes/issues/1264)) ([8f5563b](https://github.com/sebastian-software/palamedes/commit/8f5563b461e56c6260733cb96fca9432100c903e))
* replace lint adapter with targeted native checks ([60a7362](https://github.com/sebastian-software/palamedes/commit/60a73624940afd6d033d98b05fd3852c5226ca0c))
* require Node.js 24.3 for v2 ([#1466](https://github.com/sebastian-software/palamedes/issues/1466)) ([4f0064f](https://github.com/sebastian-software/palamedes/commit/4f0064f2d7599f13250fc0e5af192e0499e253af))
* **runtime:** expose bundled server i18n from @palamedes/runtime/server/bundled ([a7669ca](https://github.com/sebastian-software/palamedes/commit/a7669cacc651dfb199bb5213dc5884c495bb64ab)), closes [#1270](https://github.com/sebastian-software/palamedes/issues/1270)
* **runtime:** one Node i18n module for bundled and unbundled backends ([d18202d](https://github.com/sebastian-software/palamedes/commit/d18202d70e041c478bf9d3c917dde9b28361f3e5)), closes [#1270](https://github.com/sebastian-software/palamedes/issues/1270)
* **runtime:** share immutable server catalogs across requests ([#1224](https://github.com/sebastian-software/palamedes/issues/1224)) ([9965763](https://github.com/sebastian-software/palamedes/commit/9965763e010ac150c2b8289d18e875db11b551e5))
* **rust:** load external catalogs in native applications and CLI ([1d5df06](https://github.com/sebastian-software/palamedes/commit/1d5df06665575184ce54c0ac66a25a2579366f82))
* **rust:** prepare verified SDK distribution and Cargo release lane ([#1346](https://github.com/sebastian-software/palamedes/issues/1346)) ([8497885](https://github.com/sebastian-software/palamedes/commit/8497885319855bef287fc5f1dcc7df9c7e77759c))
* **rust:** support CLDR cardinal and ordinal plurals ([895f6d7](https://github.com/sebastian-software/palamedes/commit/895f6d7059799936d7c8501f2fe01139b5d69a9a))
* send CLI telemetry outside the command process ([1fafcc5](https://github.com/sebastian-software/palamedes/commit/1fafcc5c4bfb866856938b064d867bb2334b48a4))
* **site:** add a live message splitting demo ([68f82bf](https://github.com/sebastian-software/palamedes/commit/68f82bf3d876f793f73a3c59440d7b26bee52b0a))
* **site:** add framework benchmark tables and chart views ([#1333](https://github.com/sebastian-software/palamedes/issues/1333)) ([322f3d0](https://github.com/sebastian-software/palamedes/commit/322f3d068eb7ff06ca51af8bcce66ec40ea9c545))
* **site:** add Rybbit pageview, interaction, and video analytics ([5147644](https://github.com/sebastian-software/palamedes/commit/514764417fbe55bfa1b317be473e6872a2ba8391))
* **site:** add Turbopack, wrap build tools, and pace the race ([a4d5a0c](https://github.com/sebastian-software/palamedes/commit/a4d5a0c4cfb8aaeb74d01e93b20d145164762e09))
* **site:** embed the Palamedes 2.0 launch film ([ad315a8](https://github.com/sebastian-software/palamedes/commit/ad315a81e05cc627d35d79ea090c595f6561dfc0))
* **site:** follow the 2:40 cut of the homepage film ([2886e18](https://github.com/sebastian-software/palamedes/commit/2886e18ecd6f67333c8be1275bbbfdb89bd277e8))
* **site:** group the homepage integrations and race like-for-like tools ([f181f07](https://github.com/sebastian-software/palamedes/commit/f181f0716762109d8c9942a685989f6e592e875c))
* **site:** label SSR and client-rendered framework demos ([#1328](https://github.com/sebastian-software/palamedes/issues/1328)) ([7164dc8](https://github.com/sebastian-software/palamedes/commit/7164dc88399ea3e32bd9be4124ac569c03240c86))
* **site:** link all 41 framework demos with official logos ([365fbac](https://github.com/sebastian-software/palamedes/commit/365fbac0e83835a4a27644903a40475617c3275f))
* **site:** link the two-minute film from the homepage hero ([7846af4](https://github.com/sebastian-software/palamedes/commit/7846af44370fde4e1a4ca895b7299c1d298687b2))
* **site:** make the homepage tour easier to follow ([#1258](https://github.com/sebastian-software/palamedes/issues/1258)) ([5d956a4](https://github.com/sebastian-software/palamedes/commit/5d956a42923bbef1a3408875069fd63b01b4adc1))
* **site:** play the homepage film from Bunny Stream ([4a0abb0](https://github.com/sebastian-software/palamedes/commit/4a0abb0ab31d3ca2d4eca04a15ca03ef086c7339)), closes [#1276](https://github.com/sebastian-software/palamedes/issues/1276)
* **site:** play the v7 product film on the homepage ([bb2de39](https://github.com/sebastian-software/palamedes/commit/bb2de390a40b430e042f0d7d6dee532e26a7d7ec))
* **site:** rebuild the homepage as a guided tour ([#1257](https://github.com/sebastian-software/palamedes/issues/1257)) ([9ad42a6](https://github.com/sebastian-software/palamedes/commit/9ad42a6ca7ed2b648b895b9b243bbc011a0e79c9))
* **site:** show measured tool versions in benchmarks ([d34c49d](https://github.com/sebastian-software/palamedes/commit/d34c49dc6af8b80f966c86297e18eec1a5d935b7))
* **site:** show seven integration groups on the homepage ([#1354](https://github.com/sebastian-software/palamedes/issues/1354)) ([89a6a5f](https://github.com/sebastian-software/palamedes/commit/89a6a5f308f40826863978c6353bddd3e9d1b988))
* **site:** show the film in the homepage hero ([5815361](https://github.com/sebastian-software/palamedes/commit/58153616de68bf1c921484aff42ca69b2ee3775c)), closes [#1276](https://github.com/sebastian-software/palamedes/issues/1276)
* **skills:** add Palamedes setup and Lingui migration workflows ([9e66b93](https://github.com/sebastian-software/palamedes/commit/9e66b93e52ac3e0925666568607f1f81de96e9a0))
* **svelte:** add native component macros and Vite proof ([#1322](https://github.com/sebastian-software/palamedes/issues/1322)) ([00112af](https://github.com/sebastian-software/palamedes/commit/00112afd1ba7f17cc3f8b8b1d25f10c8120fdb42))
* **sveltekit:** add a Node SSR proof ([#1323](https://github.com/sebastian-software/palamedes/issues/1323)) ([01142fb](https://github.com/sebastian-software/palamedes/commit/01142fb4069606d2d701442435433ac5ac33bb74))
* **tanstack:** add Solid host candidate and expose upstream blocker ([84c40cc](https://github.com/sebastian-software/palamedes/commit/84c40ccfae4d3de0e52eb71428a48b5faedc414f))
* **v2:** complete transparent catalog delivery and migration proofs ([#1226](https://github.com/sebastian-software/palamedes/issues/1226)) ([50354a5](https://github.com/sebastian-software/palamedes/commit/50354a598a45d6fe1caafd618b14f9d59bbc7cca))
* **v2:** unify public compiled-only runtimes ([#1223](https://github.com/sebastian-software/palamedes/issues/1223)) ([c0b5e1d](https://github.com/sebastian-software/palamedes/commit/c0b5e1d52a4562f56cfaec6d7dfb95f7c554f841))
* **video:** add a Bunny Stream publish script ([982148a](https://github.com/sebastian-software/palamedes/commit/982148a1160994aaf3cce226bf6ed75f3ef72800))
* **video:** add the 70 s launch film as a flight through one space ([c37cbb7](https://github.com/sebastian-software/palamedes/commit/c37cbb740acded146c7dad19c510d5493158be6b))
* **video:** add the current product film source ([#1259](https://github.com/sebastian-software/palamedes/issues/1259)) ([3953a2e](https://github.com/sebastian-software/palamedes/commit/3953a2e9118d6b17518323c0257adee090a31eca))
* **video:** build the integrations story and the problem tension ([d4f3a90](https://github.com/sebastian-software/palamedes/commit/d4f3a908440d8f2d4db828962aca0a64dad9527c))
* **video:** cut v7 product film for Palamedes 2.0 ([fd754fe](https://github.com/sebastian-software/palamedes/commit/fd754fed428aec7be1f53b9f66764ae7d4b99780))
* **video:** polish v7 scenes from the first full review ([404568f](https://github.com/sebastian-software/palamedes/commit/404568f31b8fd5da754b8644bb9092b495ffaa62))
* **video:** write WebVTT captions for the launch film ([e59b750](https://github.com/sebastian-software/palamedes/commit/e59b7503ffb0d9883caf4e0ac53e11994dd49825))
* **vite-plugin:** build Node backends with tsdown ([67357fb](https://github.com/sebastian-software/palamedes/commit/67357fb52fe41a5c75c14286cbd3fd60e071237c)), closes [#1270](https://github.com/sebastian-software/palamedes/issues/1270)
* **vue:** support SFC macros and the shared booking demo ([#1319](https://github.com/sebastian-software/palamedes/issues/1319)) ([2fda5b4](https://github.com/sebastian-software/palamedes/commit/2fda5b485183b94fac5c84bc9610e62407696272))


### Bug Fixes

* **bench:** keep the runtime report hash stable across version bumps ([#1431](https://github.com/sebastian-software/palamedes/issues/1431)) ([c34ec4e](https://github.com/sebastian-software/palamedes/commit/c34ec4ef649a52f2c8fd791bfe9a0fe2ed3ff043)), closes [#1423](https://github.com/sebastian-software/palamedes/issues/1423)
* **ci:** measure the shipped CLI size ([313b923](https://github.com/sebastian-software/palamedes/commit/313b923aca1b7c1ac61c9718c6c592aab4c9bb36))
* **ci:** provide catalogs to the isolated update-check proof ([1dae312](https://github.com/sebastian-software/palamedes/commit/1dae312690931ac4a4f979fc0e6022c764fb50af))
* **ci:** use existing Bunny organization secret ([3d99eee](https://github.com/sebastian-software/palamedes/commit/3d99eeec96ac9fc8afd4da7ee460fb58b5a78e69))
* **ci:** use root policy defaults in fuzz audit ([3dbb870](https://github.com/sebastian-software/palamedes/commit/3dbb87024d3f464c99da3e42072a073a1f6ad929))
* **cli:** keep subcommand help from panicking ([#1389](https://github.com/sebastian-software/palamedes/issues/1389)) ([d739b3a](https://github.com/sebastian-software/palamedes/commit/d739b3a6b985e1b608ad040ddaa580ad4645881f))
* **cli:** name source message and catalog in compile diagnostics ([#1392](https://github.com/sebastian-software/palamedes/issues/1392)) ([e9ef41f](https://github.com/sebastian-software/palamedes/commit/e9ef41f3ef3f425ab6f6cdf7059d1e494beb9a99))
* **cli:** persist invocation lifecycle before command execution ([3660794](https://github.com/sebastian-software/palamedes/commit/36607942f8c738c4d00f713f2f24632a77804c75))
* **cli:** version every --json document and keep rust-target failures structured ([#1447](https://github.com/sebastian-software/palamedes/issues/1447)) ([b1af315](https://github.com/sebastian-software/palamedes/commit/b1af315f9b82c9f742351b941944e12e4dc87a04)), closes [#1387](https://github.com/sebastian-software/palamedes/issues/1387)
* **config:** share invalidation helpers and precise diagnostics ([#1218](https://github.com/sebastian-software/palamedes/issues/1218)) ([f414e28](https://github.com/sebastian-software/palamedes/commit/f414e2816216f10194bd35ec82b037947799e5c3))
* **core-node:** coordinate selected compilation across formats ([#1219](https://github.com/sebastian-software/palamedes/issues/1219)) ([086eb2a](https://github.com/sebastian-software/palamedes/commit/086eb2ab0aad9ac5dba448a92e17f6b4ca0a0900))
* **core:** align translation patches with catalog audit ([e6d1ad5](https://github.com/sebastian-software/palamedes/commit/e6d1ad56f18e0de9e54a891074bb6ec674f164ae))
* **core:** align translation patches with catalog audit ([22ebff9](https://github.com/sebastian-software/palamedes/commit/22ebff9c8035aaa5147936ad0a4a8066c133d3c1))
* **core:** canonicalize excluded language aliases ([060cd45](https://github.com/sebastian-software/palamedes/commit/060cd45b6c17e31d326971b4b4c2d98863529914))
* **core:** escape literal braces in lowered messages ([#1403](https://github.com/sebastian-software/palamedes/issues/1403)) ([1c41f89](https://github.com/sebastian-software/palamedes/commit/1c41f897c297d81e6986eb34f25133d5990ac8cb))
* **core:** keep apostrophes between literal braces in one quote, plus descriptor and CLI compile gaps ([#1434](https://github.com/sebastian-software/palamedes/issues/1434)) ([784a005](https://github.com/sebastian-software/palamedes/commit/784a0055557f50485ecac6169d58e799b43f7f41))
* **core:** keep browser preference independent of locale choices ([99cb527](https://github.com/sebastian-software/palamedes/commit/99cb527b16e7874735512fe96926cbe89d4d5ca7))
* **core:** match canonical script and region locale preferences ([fc6e3bd](https://github.com/sebastian-software/palamedes/commit/fc6e3bd6c2553c38b5fd0d3eff465c0bc9af8716))
* **core:** match canonical script and region locale preferences ([d14fc26](https://github.com/sebastian-software/palamedes/commit/d14fc2646d204ca696cd5208665042832bef65bf))
* **core:** preserve values for repeated macro expressions ([#1462](https://github.com/sebastian-software/palamedes/issues/1462)) ([103653a](https://github.com/sebastian-software/palamedes/commit/103653a4b75422445cc812e72022ce5f5925139f))
* **core:** reject non-literal choice branch values ([#1395](https://github.com/sebastian-software/palamedes/issues/1395)) ([7fbcae9](https://github.com/sebastian-software/palamedes/commit/7fbcae9dc8ccf5b075f742e32f10ebb83cfb217b)), closes [#1372](https://github.com/sebastian-software/palamedes/issues/1372)
* **core:** reject unsupported macro shapes with located diagnostics ([#1449](https://github.com/sebastian-software/palamedes/issues/1449)) ([b4f903a](https://github.com/sebastian-software/palamedes/commit/b4f903ae987ca130ca65aafa22a35ed79eb9667b)), closes [#1387](https://github.com/sebastian-software/palamedes/issues/1387)
* **core:** treat fuzzy entries as missing in JS catalog compile ([#1394](https://github.com/sebastian-software/palamedes/issues/1394)) ([2b8cf2f](https://github.com/sebastian-software/palamedes/commit/2b8cf2fd123151074b73e60e5f98ce4f3874943e))
* **demos:** batch DNS propagation before enabling TLS ([4d4cf8b](https://github.com/sebastian-software/palamedes/commit/4d4cf8b8d2a769bed00da788477a6f8b8bcbbe4e))
* **deps:** resolve current workspace audit findings ([91cd521](https://github.com/sebastian-software/palamedes/commit/91cd521ab15b78bc004c8e3c3037a70b14281288))
* **deps:** resolve current workspace audit findings ([9e405d8](https://github.com/sebastian-software/palamedes/commit/9e405d80e1a1ba3d40aa1a2fd7b6f805fb9e9b93))
* **examples:** accept route redirects during container startup ([edb8d66](https://github.com/sebastian-software/palamedes/commit/edb8d666cf686b299fa25ca193e6c02340895132))
* **examples:** allow exact React Router HTTPS action origins ([4a10bf8](https://github.com/sebastian-software/palamedes/commit/4a10bf8c5f7b3593f64f69ed56438517754a00ea))
* **examples:** allow French TanStack development hosts ([14b14d1](https://github.com/sebastian-software/palamedes/commit/14b14d1c2edf87572978642b3f1a1277517e72e8))
* **examples:** allow the public Vite demo hostname ([88ed2e7](https://github.com/sebastian-software/palamedes/commit/88ed2e739de37ef6da1514467d3b319da46e8534))
* **examples:** avoid redundant locale cookie writes ([24b086d](https://github.com/sebastian-software/palamedes/commit/24b086d33fd0b05e89e0dc5252981672f14a94bc))
* **examples:** declare the 404 status of the React Router missing-page smoke checks ([#1439](https://github.com/sebastian-software/palamedes/issues/1439)) ([d9a4731](https://github.com/sebastian-software/palamedes/commit/d9a4731f4144e2c708ee455e1b3d80ab50d610b1))
* **examples:** preserve Bunny image identity and replay HTTPS requests ([34ba967](https://github.com/sebastian-software/palamedes/commit/34ba967713acee9afb29491777bb7931b3e5e324))
* **examples:** preserve HTTPS on route entry redirects ([820f5c8](https://github.com/sebastian-software/palamedes/commit/820f5c85d4581c691c2d4129398282e8513e9001))
* **examples:** share event time zone across server and browser ([4d89dd3](https://github.com/sebastian-software/palamedes/commit/4d89dd39b27fedb6688e73b3b9b66d2768b5d1bc))
* **examples:** use system fonts without loading swaps ([265203c](https://github.com/sebastian-software/palamedes/commit/265203c9502aa8ee8f5001dcecf7b5fb619d6271))
* finish v2 authoring, API documentation, and benchmark follow-ups ([#1464](https://github.com/sebastian-software/palamedes/issues/1464)) ([6cfe122](https://github.com/sebastian-software/palamedes/commit/6cfe122d884f2dd8d91869eba92659c73c2d816d))
* **lint:** reuse Windows cache paths and refresh benchmark evidence ([b6e9afd](https://github.com/sebastian-software/palamedes/commit/b6e9afde04e38a9f05c6b001fe8c4c5e81b2c0ba))
* **mdx:** adopt the published Ferromark 3.7.0 parser fix ([#1417](https://github.com/sebastian-software/palamedes/issues/1417)) ([3f5ce42](https://github.com/sebastian-software/palamedes/commit/3f5ce42efe476e031eea588d2564706257a966c7))
* **mdx:** preserve whitespace, link labels, and empty table cells ([99bfa8b](https://github.com/sebastian-software/palamedes/commit/99bfa8b11aafee82946f1aff6d82634c1a8e1a95))
* **next:** apply RegExp include/exclude only in the Turbopack loader ([#1432](https://github.com/sebastian-software/palamedes/issues/1432)) ([26a2244](https://github.com/sebastian-software/palamedes/commit/26a2244dfbbce6c152c3120779882ad29e098fe2)), closes [#1426](https://github.com/sebastian-software/palamedes/issues/1426)
* **next:** avoid redundant locale cookie writes in the example ([1530950](https://github.com/sebastian-software/palamedes/commit/1530950355fe4c10f83f97dbdae6f3aeecd8c5ec))
* **next:** avoid repeating full catalogs for selected fragments ([#1248](https://github.com/sebastian-software/palamedes/issues/1248)) ([2709185](https://github.com/sebastian-software/palamedes/commit/2709185fe7007bc2fbf4ecbb499346585ecd6bb3))
* normalize README package paths across platforms ([df27276](https://github.com/sebastian-software/palamedes/commit/df27276dd90d7debae98e4022188c1ade0cfb392))
* patch dependency audit findings ([#1247](https://github.com/sebastian-software/palamedes/issues/1247)) ([034c7b4](https://github.com/sebastian-software/palamedes/commit/034c7b4f5ab74eddd17acbaf5fc18f509b5f1458))
* **react-router:** own the document locale, decide delivery at build time, harden error documents ([#1433](https://github.com/sebastian-software/palamedes/issues/1433)) ([14165aa](https://github.com/sebastian-software/palamedes/commit/14165aa2b2a5b78477928c4012f6ba8b13ebdcca))
* refresh homepage benchmark evidence for Palamedes 2.0 ([#1473](https://github.com/sebastian-software/palamedes/issues/1473)) ([a1e1ca3](https://github.com/sebastian-software/palamedes/commit/a1e1ca3693a5f656e73577bc36c7c615d29244a1))
* refresh stale 2.0 strings and pin Internal-subpath siblings exactly ([#1468](https://github.com/sebastian-software/palamedes/issues/1468)) ([03a9062](https://github.com/sebastian-software/palamedes/commit/03a9062238b854153b0a9eeef534eda630ebc79c))
* **release:** accept npm 12 pack JSON output ([#1463](https://github.com/sebastian-software/palamedes/issues/1463)) ([f8887c6](https://github.com/sebastian-software/palamedes/commit/f8887c61316cb18e3b286164b448512171d2bcbd))
* **release:** clarify partial publication recovery ([#1461](https://github.com/sebastian-software/palamedes/issues/1461)) ([ff6c64c](https://github.com/sebastian-software/palamedes/commit/ff6c64c90b15ab4b24adf2022c8d7089d73dc012))
* **release:** close the second-audit release-lane gaps ([#1435](https://github.com/sebastian-software/palamedes/issues/1435)) ([5c92581](https://github.com/sebastian-software/palamedes/commit/5c925819e4020efda82c3cf3542aee0e9c7f80e6))
* **release:** distinguish package names from publishing grants ([045e154](https://github.com/sebastian-software/palamedes/commit/045e15490bc6dad7d745e27725336ae84dfbed4c))
* **remix:** resolve catalog modules through the import map, not page links ([#1467](https://github.com/sebastian-software/palamedes/issues/1467)) ([bd90500](https://github.com/sebastian-software/palamedes/commit/bd90500b1f96585f112cc02601e3360cc78dca6d))
* **remix:** serve catalog fragments on cold workers ([#1465](https://github.com/sebastian-software/palamedes/issues/1465)) ([6bd7c46](https://github.com/sebastian-software/palamedes/commit/6bd7c46c5581debfa5017485f9937553814e3fcb))
* **remix:** serve client bootstraps across cold workers ([#1460](https://github.com/sebastian-software/palamedes/issues/1460)) ([510493d](https://github.com/sebastian-software/palamedes/commit/510493d5d97c45532c4ca07da4c0c30ad0d325ac))
* runtime unknown-locale retention and Svelte markup macros ([#1407](https://github.com/sebastian-software/palamedes/issues/1407)) ([210dd80](https://github.com/sebastian-software/palamedes/commit/210dd80b5d5f2aadae3606c290ca7743425e0744))
* **runtime,adapters:** warn on bootstrap drift and duplicate message IDs ([#1451](https://github.com/sebastian-software/palamedes/issues/1451)) ([cf53a9c](https://github.com/sebastian-software/palamedes/commit/cf53a9cd89698cb71c5c1db0f09e19a07b53857e)), closes [#1387](https://github.com/sebastian-software/palamedes/issues/1387)
* **runtime:** reject a second runtime macro registration ([b1b1b0f](https://github.com/sebastian-software/palamedes/commit/b1b1b0f1fc6014c1a5ed360738d4c1ed62d299d8))
* **rust:** enforce numeric plurals and polish CLI diagnostics ([9cfd7d4](https://github.com/sebastian-software/palamedes/commit/9cfd7d445b7d33803fe8073f513783aadbc92b7e))
* **rust:** keep catalog temporary file setup portable ([802c1c0](https://github.com/sebastian-software/palamedes/commit/802c1c0850d640b323f818a13aae9c79da420cd9))
* **rust:** support reliable catalog builds and independent updates ([029785b](https://github.com/sebastian-software/palamedes/commit/029785b807337f0daeabd2b7f1e5100fde930d34))
* **site:** align framework logo spacing and add Turbopack ([#1331](https://github.com/sebastian-software/palamedes/issues/1331)) ([0a92935](https://github.com/sebastian-software/palamedes/commit/0a92935e5e26f437137f8767d1805596f18fdd24))
* **site:** clarify rendering and verified app integrations ([#1318](https://github.com/sebastian-software/palamedes/issues/1318)) ([9dcabf8](https://github.com/sebastian-software/palamedes/commit/9dcabf811921c23e95997d1e30669b63d89852fd))
* **site:** compare benchmark tools on one platform at a time ([8a542fb](https://github.com/sebastian-software/palamedes/commit/8a542fb82f4fe628498b52b4a384be15ebfd951f))
* **site:** count pathname visits with the installed Rybbit SDK ([3160391](https://github.com/sebastian-software/palamedes/commit/31603916c86c47c5ecda4d9b44a8395fa40a4c85))
* **site:** count the React Router guide in the docs outline check ([#1408](https://github.com/sebastian-software/palamedes/issues/1408)) ([b7174b3](https://github.com/sebastian-software/palamedes/commit/b7174b327bb6ae0d17cc9be84944398383d28788))
* **site:** derive the outline expectation and stabilize the cold-cache docs check ([#1420](https://github.com/sebastian-software/palamedes/issues/1420)) ([dd4d370](https://github.com/sebastian-software/palamedes/commit/dd4d3700bc4ba3952f2421d5a3b7472283a78b72))
* **site:** invoke the local CLI in quickstarts ([#1458](https://github.com/sebastian-software/palamedes/issues/1458)) ([9726bd0](https://github.com/sebastian-software/palamedes/commit/9726bd00c44b948f592631a071958020c89da696))
* **site:** keep film analytics on the inline hero player ([c998f2f](https://github.com/sebastian-software/palamedes/commit/c998f2f6832c1254f6acc98fb43b5f2d42798fdc))
* **site:** launch fixes for 2.0 ([#1470](https://github.com/sebastian-software/palamedes/issues/1470)) ([5fbad1f](https://github.com/sebastian-software/palamedes/commit/5fbad1f8132e8374ef537b78852301a25f5f5edd))
* **site:** prepare benchmark imports before tests ([bc8fbeb](https://github.com/sebastian-software/palamedes/commit/bc8fbebe1965a05af62cb3200cd5a4856b784044))
* **site:** resize an already loaded fragment demo ([1573a9e](https://github.com/sebastian-software/palamedes/commit/1573a9e6516c7d9639a96a8c76bc7885aea50ebe))
* **site:** simplify framework names and balance logo sizes ([#1329](https://github.com/sebastian-software/palamedes/issues/1329)) ([426dcd8](https://github.com/sebastian-software/palamedes/commit/426dcd861c1e3770e7f1de97d6a1c43aebbd682a))
* **site:** unify framework icons and visible names ([#1330](https://github.com/sebastian-software/palamedes/issues/1330)) ([1d86391](https://github.com/sebastian-software/palamedes/commit/1d8639172bc538817bc4b924a9ebbc1064221967))
* **site:** use Remix branding and guard live demo links ([aa28793](https://github.com/sebastian-software/palamedes/commit/aa287939f31d610978c062ad40cf5007bd15ac5b))
* **site:** use the launch film in the existing Bunny player ([79c6071](https://github.com/sebastian-software/palamedes/commit/79c607123e390852830c80fe4671d5decbd725f7))
* **tanstack:** reuse one server i18n scope per middleware ([#1390](https://github.com/sebastian-software/palamedes/issues/1390)) ([84fb3c9](https://github.com/sebastian-software/palamedes/commit/84fb3c903f2b20edb47f85a9f2aad025be5da86e)), closes [#1376](https://github.com/sebastian-software/palamedes/issues/1376)
* **tanstack:** verify React Start stable baseline ([#1265](https://github.com/sebastian-software/palamedes/issues/1265)) ([d66c5c9](https://github.com/sebastian-software/palamedes/commit/d66c5c93e599ca806fa2c1f4de02c3136146ddba))
* **tanstack:** verify representative v2 integrations ([f55a9d9](https://github.com/sebastian-software/palamedes/commit/f55a9d9b61c559bb7ad8ee826ebc2e87bba68cc7))
* **vite-plugin:** emit the split manifest when an app has no messages yet ([#1443](https://github.com/sebastian-software/palamedes/issues/1443)) ([f058749](https://github.com/sebastian-software/palamedes/commit/f058749c69ed8c543aab390e15d887dd04240134)), closes [#1442](https://github.com/sebastian-software/palamedes/issues/1442)
* **vite:** keep [@palamedes](https://github.com/palamedes) packages bundled in every server environment ([#1396](https://github.com/sebastian-software/palamedes/issues/1396)) ([f85d1cd](https://github.com/sebastian-software/palamedes/commit/f85d1cd26651b308c66e015394ae21613c730ae5)), closes [#1377](https://github.com/sebastian-software/palamedes/issues/1377)
* **vite:** make catalog delivery safe for installed applications ([#1370](https://github.com/sebastian-software/palamedes/issues/1370)) ([b2ca545](https://github.com/sebastian-software/palamedes/commit/b2ca545577fcd9ea864f0b090ec0877e7376c3e3))
* **vite:** refresh locale fragments when a module's messages change ([#1399](https://github.com/sebastian-software/palamedes/issues/1399)) ([c5013a6](https://github.com/sebastian-software/palamedes/commit/c5013a696adb057d6704e432674c5ae2cf9ab566)), closes [#1378](https://github.com/sebastian-software/palamedes/issues/1378)
* **waku,solid:** decide catalog delivery mode at build time ([#1450](https://github.com/sebastian-software/palamedes/issues/1450)) ([c86d7d8](https://github.com/sebastian-software/palamedes/commit/c86d7d8aad49d99d68eb84761067e76fa43603a5)), closes [#1438](https://github.com/sebastian-software/palamedes/issues/1438)
* **waku:** verify RC3 and clarify Preview support ([#1267](https://github.com/sebastian-software/palamedes/issues/1267)) ([9d8fe02](https://github.com/sebastian-software/palamedes/commit/9d8fe027b4a2c7998e6fcc013ddc27ad4cf511fa))


### Performance Improvements

* **vite-plugin:** filter macro-free modules before JS hooks ([#1245](https://github.com/sebastian-software/palamedes/issues/1245)) ([aab24ea](https://github.com/sebastian-software/palamedes/commit/aab24ea2954985f280d7438708a5efde4ded8ccc))


### Miscellaneous Chores

* discontinue react-router-rsc and align adapter tiers and peers ([#1415](https://github.com/sebastian-software/palamedes/issues/1415)) ([869b92b](https://github.com/sebastian-software/palamedes/commit/869b92b07165c9b7ee88d9ffffcd4051c4a3c17d))


### Code Refactoring

* last API cleanups before the 2.0 freeze (Remix legacy shapes, adapter option alignment) ([#1437](https://github.com/sebastian-software/palamedes/issues/1437)) ([04b11e3](https://github.com/sebastian-software/palamedes/commit/04b11e3fae8cdea0f38a11fe827aaa57343a4ead))
* **mdx:** use the v2 source range contract ([10db77f](https://github.com/sebastian-software/palamedes/commit/10db77fb1e2c602de37d5738846221f52f4879a5))
* move generated-code and renderer internals to /internal subpaths ([#1418](https://github.com/sebastian-software/palamedes/issues/1418)) ([a6f1e40](https://github.com/sebastian-software/palamedes/commit/a6f1e401deb25bd255e1f64fe28ce7d635fc6abc))
* reject removed v1 options and rename keepSourceFallbacks ([#1405](https://github.com/sebastian-software/palamedes/issues/1405)) ([dda679e](https://github.com/sebastian-software/palamedes/commit/dda679ede128e325d525369500b9b6a266994a82))
* remove duplicate Vite subpaths and the Remix v1 bootstrap ([#1404](https://github.com/sebastian-software/palamedes/issues/1404)) ([6d7ed93](https://github.com/sebastian-software/palamedes/commit/6d7ed93dffc8003e90ed97f9a48b752b6fba49bd))
* **rust:** narrow the published SDK surface ([#1413](https://github.com/sebastian-software/palamedes/issues/1413)) ([dfc809b](https://github.com/sebastian-software/palamedes/commit/dfc809b505da716ca2e0f03fe213873508e277cb))
* tighten runtime instance type, require Trans id, internalize renderer interface ([#1414](https://github.com/sebastian-software/palamedes/issues/1414)) ([4fabbb7](https://github.com/sebastian-software/palamedes/commit/4fabbb756a45b651bd16f90c823bf45bbc788983))
* unify projectRoot, configPath and include/exclude across adapters ([#1412](https://github.com/sebastian-software/palamedes/issues/1412)) ([e03b8d9](https://github.com/sebastian-software/palamedes/commit/e03b8d9a0cf4e202123c839066a3a4b0a36805cf))

## [1.25.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.25.0...palamedes-v1.25.1) (2026-09-11)

Not published. These changes ship with 2.0.0.


### Performance Improvements

* **core:** cache formatters by locale across mixed formats ([2ef188b](https://github.com/sebastian-software/palamedes/commit/2ef188b0dbd91434d61e4355fb01560e4d917cc6))
* **core:** streamline runtime and Intl formatter lookups ([198aff8](https://github.com/sebastian-software/palamedes/commit/198aff8b41010b56c6f8ccf99c96d5cac37a59a1))
* **core:** streamline runtime lookups and cache formatters by locale ([3e0583d](https://github.com/sebastian-software/palamedes/commit/3e0583dce7d75befd62bca2f5f04b48b95a6afff))
* **renderers:** reduce join allocations and release React render state ([c77c95d](https://github.com/sebastian-software/palamedes/commit/c77c95dd37f0d20c44a94d3656d35ab7a66ddf58))
* **renderers:** reduce join allocations and release React render state ([10f5043](https://github.com/sebastian-software/palamedes/commit/10f50433e82bc310b091ef1f263fa7d87bca5228))

## [1.25.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.24.0...palamedes-v1.25.0) (2026-09-09)


### Features

* **cli:** guard extraction against empty source matches ([aee8769](https://github.com/sebastian-software/palamedes/commit/aee876988ff412ed02014c0717602bd9d02c57ae))


### Bug Fixes

* **cli:** bound captured native output draining ([5bb9a58](https://github.com/sebastian-software/palamedes/commit/5bb9a5893869fd049459a4493d2adedff4bf80dd))
* **cli:** make update cache locking ABA-safe ([0aea83a](https://github.com/sebastian-software/palamedes/commit/0aea83a8e7d4fa49af0f263e19fb26013926652c))
* **cli:** preserve backslashes in discovery roots ([010f06b](https://github.com/sebastian-software/palamedes/commit/010f06b5e3b949cd719af2ee2d0fac8285bc54e2))
* **cli:** self-heal future update timestamps ([bac4e99](https://github.com/sebastian-software/palamedes/commit/bac4e99ee1fea3d46bf7d8570d7ad85efea73dc0))
* **core-node:** canonicalize catalog mutation locks ([535f86b](https://github.com/sebastian-software/palamedes/commit/535f86bb57962b83d5022845344d6cee42a7508a))
* **core-node:** integrate caller-specific compilation failures ([#1180](https://github.com/sebastian-software/palamedes/issues/1180)) ([cb5e621](https://github.com/sebastian-software/palamedes/commit/cb5e621110bf564864e8f23eacc1786013dfb37b))
* **core-node:** integrate canonical mutation locks ([#1182](https://github.com/sebastian-software/palamedes/issues/1182)) ([7a3019e](https://github.com/sebastian-software/palamedes/commit/7a3019e1b83276ec1ca16b05ca9dfd2ef4806aee))
* **core-node:** isolate coordinated task failures ([d21f4b0](https://github.com/sebastian-software/palamedes/commit/d21f4b086c6ba320bc9cc7179a9d60a239c288d1))
* **deps:** clear remaining audit findings ([19897f7](https://github.com/sebastian-software/palamedes/commit/19897f7d90e865ddfab529887d8ddb8421dcc0de))
* **deps:** pin patched toml parser ([5bd5fc7](https://github.com/sebastian-software/palamedes/commit/5bd5fc72ed1b5b6ba7cd1df58f5133b59abf9c38))
* integrate reviewed catalog and framework corrections ([e40f81f](https://github.com/sebastian-software/palamedes/commit/e40f81f21a38ceb2b3895fa6258c25af8dd3eacd))
* integrate reviewed dependency, CLI and adapter fixes ([afc8dfd](https://github.com/sebastian-software/palamedes/commit/afc8dfd3e726701f35f9447127c1cadc6de60149))
* integrate reviewed extraction and plugin cache guards ([a0dbb6e](https://github.com/sebastian-software/palamedes/commit/a0dbb6e135580d529d2910231ef56e0ec98dd4db))
* integrate runtime hardening and contract guidance ([291230e](https://github.com/sebastian-software/palamedes/commit/291230eae27b3dd7af9336c0d37464d6eed87b13))
* **release:** recover registry verification alerts ([#1179](https://github.com/sebastian-software/palamedes/issues/1179)) ([b6c45b0](https://github.com/sebastian-software/palamedes/commit/b6c45b0d424eca9743b27336a907c8283463258c))
* **remix:** compose node loader source maps ([1a1905f](https://github.com/sebastian-software/palamedes/commit/1a1905f3fed19b6ce0d4f09a1328f0d8091ca9c0))
* **remix:** guard client bootstrap and correct asset export ([635a04f](https://github.com/sebastian-software/palamedes/commit/635a04f12bb772c9acbd6a1c814420b6ca5167f3))
* **remix:** integrate browser bootstrap corrections ([#1183](https://github.com/sebastian-software/palamedes/issues/1183)) ([e5fc207](https://github.com/sebastian-software/palamedes/commit/e5fc2076cc92c3f456583ba7cccd07a14b8cdc59))
* **runtime:** classify Cloudflare Workers as server ([a741cb4](https://github.com/sebastian-software/palamedes/commit/a741cb4f50efa85a9417d80068c429c5a8ed5b64))
* **solid:** keep choice props reactive ([8224611](https://github.com/sebastian-software/palamedes/commit/8224611942d3f9188538b94a18e8a45069f4c584))
* **vite-plugin:** integrate legacy SSR graph splitting guard ([#1181](https://github.com/sebastian-software/palamedes/issues/1181)) ([6ac1fb2](https://github.com/sebastian-software/palamedes/commit/6ac1fb26b7aee7089b3e332890dd347ed95749ce))
* **vite-plugin:** recognize SSR entry builds ([374e70c](https://github.com/sebastian-software/palamedes/commit/374e70c265f53f073dee78db347be799792483bd))
* **vite-plugin:** respect legacy SSR builds during graph splitting ([c3a31c9](https://github.com/sebastian-software/palamedes/commit/c3a31c97d65abe527349909c8fe61799fad4eb47))


### Performance Improvements

* **cli:** avoid rehashing unchanged plugin binaries ([c6e14a8](https://github.com/sebastian-software/palamedes/commit/c6e14a86cbc6858f97dd629baca60f0a5f346711))
* **core:** reduce compiled catalog storage and constant lookup overhead ([#1167](https://github.com/sebastian-software/palamedes/issues/1167)) ([96df2d3](https://github.com/sebastian-software/palamedes/commit/96df2d36f998967c028811a0cb45c5f6beb17751))
* **remix:** reuse inline component runtimes ([54dca4b](https://github.com/sebastian-software/palamedes/commit/54dca4b528983ed9b179be34d119750f5c6c53e7))

## [1.24.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.23.0...palamedes-v1.24.0) (2026-09-08)


### Features

* enable update checks in native release builds ([011cebe](https://github.com/sebastian-software/palamedes/commit/011cebeb0be56661591b5bbb8b0227726592c986))
* **site:** add the Ferramenta family switcher and footer family line ([#1168](https://github.com/sebastian-software/palamedes/issues/1168)) ([71296ce](https://github.com/sebastian-software/palamedes/commit/71296ce065990b96bc971c7c6324f5acf72786c4))


### Bug Fixes

* **core-node:** preserve AbortSignal identity ([#1117](https://github.com/sebastian-software/palamedes/issues/1117)) ([dab06f8](https://github.com/sebastian-software/palamedes/commit/dab06f81bb1d092e5f53ddd6119e5ccea56d1b09))
* **release:** tolerate npm post-publish propagation lag ([#1116](https://github.com/sebastian-software/palamedes/issues/1116)) ([6b00bff](https://github.com/sebastian-software/palamedes/commit/6b00bff408581acfd66802cb2d9ebad29c6d167c))

## [1.23.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.6...palamedes-v1.23.0) (2026-09-02)


### Features

* **core-node:** support abortable async tasks ([#1101](https://github.com/sebastian-software/palamedes/issues/1101)) ([4dc1d68](https://github.com/sebastian-software/palamedes/commit/4dc1d685c3f0c8f914eab41c296967596543ec9d))


### Bug Fixes

* **cli:** align update endpoint with production host ([#1110](https://github.com/sebastian-software/palamedes/issues/1110)) ([e1b8b35](https://github.com/sebastian-software/palamedes/commit/e1b8b35bf57ead60e5a52e6cee9294fff4c2ddf7))
* **cli:** drain captured native output ([#1090](https://github.com/sebastian-software/palamedes/issues/1090)) ([b0f5bc0](https://github.com/sebastian-software/palamedes/commit/b0f5bc00751a1c90f102aff21181db9c35ee3623))
* **cli:** fingerprint plugin binaries ([#1086](https://github.com/sebastian-software/palamedes/issues/1086)) ([c499bf9](https://github.com/sebastian-software/palamedes/commit/c499bf9beb4fd42daab1c70d007b9eb2e5c21e8e))
* **cli:** refresh cached plugin manifests ([#1091](https://github.com/sebastian-software/palamedes/issues/1091)) ([8473a5f](https://github.com/sebastian-software/palamedes/commit/8473a5fa4f26f01bf62730a7ebcd519bd2730447))
* **cli:** report manifest cache write failures ([#1092](https://github.com/sebastian-software/palamedes/issues/1092)) ([6eb5ba0](https://github.com/sebastian-software/palamedes/commit/6eb5ba069767bad0d65a6561e06f44883f6a0351))
* **config:** accept MDX fallback aliases ([#1075](https://github.com/sebastian-software/palamedes/issues/1075)) ([08936f8](https://github.com/sebastian-software/palamedes/commit/08936f8f7e69b3477f2946551677ae38b47c53b8))
* **config:** reject unknown nested keys ([#1077](https://github.com/sebastian-software/palamedes/issues/1077)) ([9f75d90](https://github.com/sebastian-software/palamedes/commit/9f75d90e9ebb1d0cea2d6f01e2039a3f3f62ce92))
* **core-node:** dedupe cold selected builds ([#1082](https://github.com/sebastian-software/palamedes/issues/1082)) ([a5ef0bf](https://github.com/sebastian-software/palamedes/commit/a5ef0bf48cb56c4efda5ed0e1eb22d0bc7778553))
* **core-node:** enforce prepared argument ownership ([#1094](https://github.com/sebastian-software/palamedes/issues/1094)) ([f561029](https://github.com/sebastian-software/palamedes/commit/f56102913f89b1ece470f36a4edbb3f456e8c5e9))
* **core-node:** serialize catalog mutations ([#1081](https://github.com/sebastian-software/palamedes/issues/1081)) ([726c539](https://github.com/sebastian-software/palamedes/commit/726c53968e99fbb24002da9f7c11eb15e408dd25))
* **core:** align duplicate PO indexes ([#1093](https://github.com/sebastian-software/palamedes/issues/1093)) ([80e6612](https://github.com/sebastian-software/palamedes/commit/80e661242213370351826bc84e710cf0e749e976))
* **core:** canonicalize storage extensions ([#1089](https://github.com/sebastian-software/palamedes/issues/1089)) ([5ce3638](https://github.com/sebastian-software/palamedes/commit/5ce36389c73bd32f08b4bd1e05195c35217a77e2))
* **core:** deprecate legacy parse source error ([#1099](https://github.com/sebastian-software/palamedes/issues/1099)) ([4c1a7fd](https://github.com/sebastian-software/palamedes/commit/4c1a7fd05d913f83fee3ea9cf955aca2db6f248d))
* **core:** escape JavaScript line separators ([#1088](https://github.com/sebastian-software/palamedes/issues/1088)) ([2c468ff](https://github.com/sebastian-software/palamedes/commit/2c468ff934d46900af2307b48f97545712a5d029))
* **core:** preserve date-only civil values ([#1079](https://github.com/sebastian-software/palamedes/issues/1079)) ([57b0b7f](https://github.com/sebastian-software/palamedes/commit/57b0b7fd3dd5ee3ce17a28d0e11c3a502fd3f363))
* **core:** validate locale controls config ([#1083](https://github.com/sebastian-software/palamedes/issues/1083)) ([5f2d52a](https://github.com/sebastian-software/palamedes/commit/5f2d52aeada5d073634ac00a2a8b9aa0e4f4c4d4))
* **integrations:** track config dependencies ([#1085](https://github.com/sebastian-software/palamedes/issues/1085)) ([19e093d](https://github.com/sebastian-software/palamedes/commit/19e093d267ff2eb65b1f1831dd30f47a99fbdf4c))
* **macros:** align authored prop types ([#1080](https://github.com/sebastian-software/palamedes/issues/1080)) ([b6e8ed6](https://github.com/sebastian-software/palamedes/commit/b6e8ed6434e8bc24c097112256383a3cefaeb70d))
* **next-plugin:** harden CLI project root detection ([#1096](https://github.com/sebastian-software/palamedes/issues/1096)) ([050d92f](https://github.com/sebastian-software/palamedes/commit/050d92f7e2c1a6c8ee3f31cd744c6cfcaeb741cc))
* **packaging:** tolerate peer publish cycles ([#1104](https://github.com/sebastian-software/palamedes/issues/1104)) ([2981d51](https://github.com/sebastian-software/palamedes/commit/2981d51be9511e9232eb2bcf1b9fcb5c85d7016f))
* **react:** align client environment detection ([#1095](https://github.com/sebastian-software/palamedes/issues/1095)) ([6c6abce](https://github.com/sebastian-software/palamedes/commit/6c6abcef73782fc8f0d2a59be5309c0e7a179056))
* **remix:** preserve response metadata ([#1084](https://github.com/sebastian-software/palamedes/issues/1084)) ([8758b84](https://github.com/sebastian-software/palamedes/commit/8758b84fa210a2efbfd64d5785ee5d82191e7650))
* **site:** classify skipped view transitions ([#1112](https://github.com/sebastian-software/palamedes/issues/1112)) ([9d7f853](https://github.com/sebastian-software/palamedes/commit/9d7f853a22187d857f67198674f8b1f74d4a7c5a))
* **site:** keep live smoke checks copy-agnostic ([#1111](https://github.com/sebastian-software/palamedes/issues/1111)) ([ccbff3f](https://github.com/sebastian-software/palamedes/commit/ccbff3fc7081b5f3a535e633ce713185cf339af5))
* **transform:** include TypeScript module extensions ([#1108](https://github.com/sebastian-software/palamedes/issues/1108)) ([a6a69f6](https://github.com/sebastian-software/palamedes/commit/a6a69f6635aff5a6a3e308e272cf39271ce65431))
* **vite-plugin:** contextualize async sidecar errors ([#1109](https://github.com/sebastian-software/palamedes/issues/1109)) ([1b92cfc](https://github.com/sebastian-software/palamedes/commit/1b92cfcf6ceb0d4f26a141a171ab3269c7fedbf0))


### Performance Improvements

* **core-node:** skip redundant bulk request validation ([#1102](https://github.com/sebastian-software/palamedes/issues/1102)) ([1a8c93c](https://github.com/sebastian-software/palamedes/commit/1a8c93c268fe1dc712d71df8c607421789c29ff2))
* **core:** avoid cloning FCL identities ([#1098](https://github.com/sebastian-software/palamedes/issues/1098)) ([82fdcb3](https://github.com/sebastian-software/palamedes/commit/82fdcb30113589c3091b2a2b71aed501b276dff0))
* **core:** bound MDX source map anchor storage ([#1097](https://github.com/sebastian-software/palamedes/issues/1097)) ([6ef08a7](https://github.com/sebastian-software/palamedes/commit/6ef08a73636cafe956f940335eba62a08e1bd165))
* **react:** reuse runtimes for inline components ([#1103](https://github.com/sebastian-software/palamedes/issues/1103)) ([b7b9c49](https://github.com/sebastian-software/palamedes/commit/b7b9c49f8708d63084b00beb2f20050682e1ede7))

## [1.22.6](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.5...palamedes-v1.22.6) (2026-09-01)


### Bug Fixes

* **vite:** detect rolldown MDX support ([#1072](https://github.com/sebastian-software/palamedes/issues/1072)) ([506d2f0](https://github.com/sebastian-software/palamedes/commit/506d2f0ff60e2b63b6f5fbc1ee6c9da9085cdc55))

## [1.22.5](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.4...palamedes-v1.22.5) (2026-09-01)


### Bug Fixes

* **vite:** reject relative import-map bases ([#1070](https://github.com/sebastian-software/palamedes/issues/1070)) ([58e3097](https://github.com/sebastian-software/palamedes/commit/58e3097f917151e61b97828c209959eaeb19a3b8))

## [1.22.4](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.3...palamedes-v1.22.4) (2026-09-01)


### Bug Fixes

* **vite:** skip split assets in server environments ([#1068](https://github.com/sebastian-software/palamedes/issues/1068)) ([9631894](https://github.com/sebastian-software/palamedes/commit/963189457443733e81c17e70242ed5ad73177fe9))

## [1.22.3](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.2...palamedes-v1.22.3) (2026-09-01)


### Bug Fixes

* **packaging:** validate runtime export formats ([#1066](https://github.com/sebastian-software/palamedes/issues/1066)) ([67a6bb6](https://github.com/sebastian-software/palamedes/commit/67a6bb62063720160969e63d9bd6be9b3a454e79))

## [1.22.2](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.1...palamedes-v1.22.2) (2026-09-01)


### Bug Fixes

* **cli:** preserve graceful Windows interrupts ([#1063](https://github.com/sebastian-software/palamedes/issues/1063)) ([f39706a](https://github.com/sebastian-software/palamedes/commit/f39706a5337da708d140bb8042bc5eee891ee689))

## [1.22.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.22.0...palamedes-v1.22.1) (2026-09-01)


### Bug Fixes

* **remix:** preserve authored diagnostics and invalidation ([#1060](https://github.com/sebastian-software/palamedes/issues/1060)) ([e9d4c60](https://github.com/sebastian-software/palamedes/commit/e9d4c60056cff0199d3f9efad1ceaebee30f6b41))

## [1.22.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.21.0...palamedes-v1.22.0) (2026-09-01)


### Features

* **remix:** bootstrap client catalogs from documents ([68100e8](https://github.com/sebastian-software/palamedes/commit/68100e8d7321ff05c320178158e4b70b6c285ab9))

## [1.21.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.20.0...palamedes-v1.21.0) (2026-09-01)


### Features

* **remix:** add compiled rich message runtime ([a55792c](https://github.com/sebastian-software/palamedes/commit/a55792c7711916e9c33bcd3a4e04666e1298a61b))


### Bug Fixes

* **cli:** retry transient busy plugin spawns ([4e8a8e1](https://github.com/sebastian-software/palamedes/commit/4e8a8e19b41831f1c800587d68a48052a291b4f5))

## [1.20.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.19.0...palamedes-v1.20.0) (2026-09-01)


### Features

* **remix:** transform browser assets ([#1051](https://github.com/sebastian-software/palamedes/issues/1051)) ([d28eb4a](https://github.com/sebastian-software/palamedes/commit/d28eb4a0177bfb0c62d6038eb2935dd80b7b3d04))

## [1.19.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.18.1...palamedes-v1.19.0) (2026-09-01)


### Features

* **site:** show build metadata in footer ([#1041](https://github.com/sebastian-software/palamedes/issues/1041)) ([c213614](https://github.com/sebastian-software/palamedes/commit/c21361419040ef47d0f619b894a282861a93be8f))


### Bug Fixes

* **cli:** bound binary plugin protocol resources ([#1049](https://github.com/sebastian-software/palamedes/issues/1049)) ([fc83ccc](https://github.com/sebastian-software/palamedes/commit/fc83ccce552b1b16d1e41e3eb2743fe75dbf54e2))
* **cli:** canonicalize watch mode paths ([#1050](https://github.com/sebastian-software/palamedes/issues/1050)) ([fbb768e](https://github.com/sebastian-software/palamedes/commit/fbb768e3a3e3cd5c4d65f4adad5d30188b7233ca))
* **config:** align metadata validation across loaders ([#1048](https://github.com/sebastian-software/palamedes/issues/1048)) ([72d429c](https://github.com/sebastian-software/palamedes/commit/72d429c1e8abd3e1fb9c787c28aaf3110894c829))

## [1.18.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.18.0...palamedes-v1.18.1) (2026-08-28)


### Bug Fixes

* keep frameworks live smoke content-agnostic ([#1045](https://github.com/sebastian-software/palamedes/issues/1045)) ([d757934](https://github.com/sebastian-software/palamedes/commit/d757934803e2745c218e098c2b7489a0a180c73d))
* reflect live example hosts and unblock site deploys ([#1043](https://github.com/sebastian-software/palamedes/issues/1043)) ([00a47c0](https://github.com/sebastian-software/palamedes/commit/00a47c00f375127d88c81b1160f807c46809051b))
* register Effective Flow setup as ADR-028 ([#1042](https://github.com/sebastian-software/palamedes/issues/1042)) ([b947906](https://github.com/sebastian-software/palamedes/commit/b9479063f10e96a836d71aaf2535ffa70b733b7c))
* **runtime:** preserve edge worker server scopes ([#1038](https://github.com/sebastian-software/palamedes/issues/1038)) ([e9f0951](https://github.com/sebastian-software/palamedes/commit/e9f0951ea5a128b307bb87cb94fd9a302a77b43e))

## [1.18.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.17.3...palamedes-v1.18.0) (2026-08-27)


### Features

* **cli:** prepare privacy-bounded update checks ([#973](https://github.com/sebastian-software/palamedes/issues/973)) ([01107a4](https://github.com/sebastian-software/palamedes/commit/01107a4cdedef7136bf630fce925afa4047fcbd4))
* **node:** add async catalog APIs ([#950](https://github.com/sebastian-software/palamedes/issues/950)) ([3341495](https://github.com/sebastian-software/palamedes/commit/3341495c35f6111ad6ec7e72086616947563b25e))
* **packaging:** add Intel macOS and Windows ARM targets ([#948](https://github.com/sebastian-software/palamedes/issues/948)) ([06a7544](https://github.com/sebastian-software/palamedes/commit/06a754434c1351559d1515e06b97502ef6842be6))
* **site:** clarify navigation decision paths ([#951](https://github.com/sebastian-software/palamedes/issues/951)) ([d34dba3](https://github.com/sebastian-software/palamedes/commit/d34dba31c1d55ff12a2ebe6d26fae7bdfb7db2ed))
* **site:** expose TLD rollout links ([#1037](https://github.com/sebastian-software/palamedes/issues/1037)) ([a34cf3e](https://github.com/sebastian-software/palamedes/commit/a34cf3e3f0d0f8535e6ac6f49c1a4fec302eb4ac))
* **site:** finish proof artifact contract ([#954](https://github.com/sebastian-software/palamedes/issues/954)) ([988efbb](https://github.com/sebastian-software/palamedes/commit/988efbb2b2a837ab48ec1abe39ec5eed1b4edbf5))
* **site:** organize generated documentation navigation ([#953](https://github.com/sebastian-software/palamedes/issues/953)) ([66771b5](https://github.com/sebastian-software/palamedes/commit/66771b573a690af19684fbef3e89ccb47b3d2e04))
* **site:** strengthen comparison decisions ([#952](https://github.com/sebastian-software/palamedes/issues/952)) ([6074116](https://github.com/sebastian-software/palamedes/commit/60741166ee9805d6fc8ed25c3c7936b031d43710))
* **solid:** migrate integration and examples to Solid 2 ([#1024](https://github.com/sebastian-software/palamedes/issues/1024)) ([919b0d7](https://github.com/sebastian-software/palamedes/commit/919b0d7e80931e0c629d2fd4cb5b7c81a04d6c00))
* update deps ([32a3e2a](https://github.com/sebastian-software/palamedes/commit/32a3e2a2aede0bbd760a007742e168142e45dc95))


### Bug Fixes

* **adapters:** retain production source fallbacks ([#938](https://github.com/sebastian-software/palamedes/issues/938)) ([a95d7f9](https://github.com/sebastian-software/palamedes/commit/a95d7f9ed7aed851e4bac1338dd3483b16c9a93c))
* **cli:** align source discovery and watch matching ([#1033](https://github.com/sebastian-software/palamedes/issues/1033)) ([4c44ad6](https://github.com/sebastian-software/palamedes/commit/4c44ad6b294245dab1cf5634ff8619b109d2305e))
* **cli:** distinguish audit and report policy exits ([#941](https://github.com/sebastian-software/palamedes/issues/941)) ([cc2a26d](https://github.com/sebastian-software/palamedes/commit/cc2a26d58c9bf019a42e11f8e2fb3d9ec680f2b9))
* **cli:** fail reserved placeholder bins ([#942](https://github.com/sebastian-software/palamedes/issues/942)) ([1ac25ae](https://github.com/sebastian-software/palamedes/commit/1ac25ae2dc5ece3744e42859d68c18eaeb54db18))
* **cli:** forward SIGHUP to native process groups ([#940](https://github.com/sebastian-software/palamedes/issues/940)) ([79fbf15](https://github.com/sebastian-software/palamedes/commit/79fbf15bd26252baf6c8f82f3882508a6be43399))
* **cli:** keep watch alive without cwd ([#956](https://github.com/sebastian-software/palamedes/issues/956)) ([17c9cc0](https://github.com/sebastian-software/palamedes/commit/17c9cc0080e731cf22e785b8e16e330ae1e4e51d))
* **cli:** reject mismatched native package versions ([#936](https://github.com/sebastian-software/palamedes/issues/936)) ([38f71ef](https://github.com/sebastian-software/palamedes/commit/38f71efd11e362c9313fdab9cacfbe0c6b4959bf))
* **cli:** report extraction cache write failures ([#962](https://github.com/sebastian-software/palamedes/issues/962)) ([344f592](https://github.com/sebastian-software/palamedes/commit/344f5928f554ff39be1fa28735f738d46861f8b0))
* **config:** reject unknown configuration keys ([#930](https://github.com/sebastian-software/palamedes/issues/930)) ([e99416a](https://github.com/sebastian-software/palamedes/commit/e99416ac7742632faae833a6370c42b7b4d8d0ff))
* **core:** avoid eager transform source locations ([#944](https://github.com/sebastian-software/palamedes/issues/944)) ([711e840](https://github.com/sebastian-software/palamedes/commit/711e8400e6f02a6c38f19e7e3f33cff419b81ddc))
* **core:** escape carriage returns in generated strings ([#935](https://github.com/sebastian-software/palamedes/issues/935)) ([6e24042](https://github.com/sebastian-software/palamedes/commit/6e240427a42f7ade69d4611d9f5a34f513f99e7b))
* **core:** locate parser diagnostics ([#926](https://github.com/sebastian-software/palamedes/issues/926)) ([6c3f55e](https://github.com/sebastian-software/palamedes/commit/6c3f55eb63fd4b39bad59828ebcd33bab97e1f6a))
* **core:** preserve dotted catalog paths ([#959](https://github.com/sebastian-software/palamedes/issues/959)) ([6fd0ae8](https://github.com/sebastian-software/palamedes/commit/6fd0ae88b5e97dcb1040e973a259de8dd14836f6))
* **examples:** render Waku document locale on server ([#1025](https://github.com/sebastian-software/palamedes/issues/1025)) ([e159226](https://github.com/sebastian-software/palamedes/commit/e159226bf238ccd45471697899a2af9dc0f02888))
* **macros:** publish typed authoring signatures ([#933](https://github.com/sebastian-software/palamedes/issues/933)) ([9210df8](https://github.com/sebastian-software/palamedes/commit/9210df8f5a563aa980b63d8a1eb0b4bb81499ae3))
* **next-plugin:** resolve Palamedes from the Next project root ([#931](https://github.com/sebastian-software/palamedes/issues/931)) ([c6e439a](https://github.com/sebastian-software/palamedes/commit/c6e439a4ff1f2a7382f6519f13025cce6470dc92))
* **packaging:** route CJS consumers to .d.cts declarations ([#927](https://github.com/sebastian-software/palamedes/issues/927)) ([4be245d](https://github.com/sebastian-software/palamedes/commit/4be245d5d7151702ca46fca6dff95df4fa9a084c))
* **plugins:** align bundler transform filters ([#961](https://github.com/sebastian-software/palamedes/issues/961)) ([b1a1bd6](https://github.com/sebastian-software/palamedes/commit/b1a1bd63c8bd9f9c0df7990510bda89469b73158))
* **react-router-rsc:** allow supported peer patches ([#923](https://github.com/sebastian-software/palamedes/issues/923)) ([9335e86](https://github.com/sebastian-software/palamedes/commit/9335e86294352903c5d0bd1887cf126aa2326a96))
* **react:** render compat ICU fallbacks with compiled runtime ([#924](https://github.com/sebastian-software/palamedes/issues/924)) ([a52f325](https://github.com/sebastian-software/palamedes/commit/a52f325864922203eb6e9b2a9052b13204fed145))
* **release:** publish JavaScript packages in dependency order ([#925](https://github.com/sebastian-software/palamedes/issues/925)) ([80da682](https://github.com/sebastian-software/palamedes/commit/80da682a053f01f4e748bf0d47772f36e8dc337a))
* **remix:** invalidate config cache ([#960](https://github.com/sebastian-software/palamedes/issues/960)) ([2299c97](https://github.com/sebastian-software/palamedes/commit/2299c97fa3aced82a386f98a31a7bd4b3a21839c))
* **runtime:** recognize browser workers ([#957](https://github.com/sebastian-software/palamedes/issues/957)) ([00e28f4](https://github.com/sebastian-software/palamedes/commit/00e28f4a0458cf51dbc2390856628dc267f10c2c))
* **runtime:** support deterministic ICU time zones ([#937](https://github.com/sebastian-software/palamedes/issues/937)) ([e9caac1](https://github.com/sebastian-software/palamedes/commit/e9caac13e1b4ae718b7fa318689de1979e4372b8))
* **site:** restructure the guided quickstart ([#949](https://github.com/sebastian-software/palamedes/issues/949)) ([84f664c](https://github.com/sebastian-software/palamedes/commit/84f664ce9ec5e7a879c4bef41b7afc52d8ce53cf))
* **solid:** render fallbacks and reactive props ([#1034](https://github.com/sebastian-software/palamedes/issues/1034)) ([f3aff25](https://github.com/sebastian-software/palamedes/commit/f3aff25603faf9516510a176c343f0b3fa9e5fcb))
* **vite-plugin:** gate React MDX on Vite 8 ([#939](https://github.com/sebastian-software/palamedes/issues/939)) ([79f3ac2](https://github.com/sebastian-software/palamedes/commit/79f3ac227d11c4a7a3fc6224c590d010c7c50a56))
* **vite-plugin:** invalidate graph config ([#955](https://github.com/sebastian-software/palamedes/issues/955)) ([5b2e362](https://github.com/sebastian-software/palamedes/commit/5b2e36238073f72141da03fe9d9fd1d0f9cd72e1))
* **vite-plugin:** stabilize graph sidecar keys ([#932](https://github.com/sebastian-software/palamedes/issues/932)) ([14e3ac5](https://github.com/sebastian-software/palamedes/commit/14e3ac5ed6d020c4ea88c20e3985b50b9e9eb1f9))
* **vite-plugin:** use resolved base for import maps ([#929](https://github.com/sebastian-software/palamedes/issues/929)) ([a234e27](https://github.com/sebastian-software/palamedes/commit/a234e27a084b74eb525361d76f680382f593546d))
* **waku:** decouple request fallback errors ([#958](https://github.com/sebastian-software/palamedes/issues/958)) ([c2149db](https://github.com/sebastian-software/palamedes/commit/c2149db2c5abbab258b6e88c2c3a068af014c85d))


### Performance Improvements

* **cli:** cache binary plugin manifests ([#965](https://github.com/sebastian-software/palamedes/issues/965)) ([c2d6261](https://github.com/sebastian-software/palamedes/commit/c2d626106a891fb3d145c2cc64c876dea20f2186))
* **cli:** discover sources with ferralk ([#878](https://github.com/sebastian-software/palamedes/issues/878)) ([e3eb76f](https://github.com/sebastian-software/palamedes/commit/e3eb76f8903df72587b79794a0a741967f320476))
* **core-node:** avoid duplicate bulk argument copies ([#964](https://github.com/sebastian-software/palamedes/issues/964)) ([1254152](https://github.com/sebastian-software/palamedes/commit/12541522332056868bf2393fff1b40bfa6333eb0))
* **core:** cache marker-free extraction results ([#963](https://github.com/sebastian-software/palamedes/issues/963)) ([dfb4427](https://github.com/sebastian-software/palamedes/commit/dfb4427cfc5db4b330b422d1c0749d8035d7d39e))
* **core:** index translation candidate PO items ([#947](https://github.com/sebastian-software/palamedes/issues/947)) ([698f5d1](https://github.com/sebastian-software/palamedes/commit/698f5d11d1bfcdae187779a261314c26afcc93d3))
* **eslint-plugin:** batch diagnostic offset conversion ([#967](https://github.com/sebastian-software/palamedes/issues/967)) ([ab697c6](https://github.com/sebastian-software/palamedes/commit/ab697c69184f17890f73e2f8aaace874db8d2ce1))
* **mdx:** linearize source map position tracking ([#946](https://github.com/sebastian-software/palamedes/issues/946)) ([0f11da0](https://github.com/sebastian-software/palamedes/commit/0f11da0ebe15eb962e0b34d153718b5b2c4564db))
* **react:** reuse message runtimes ([#966](https://github.com/sebastian-software/palamedes/issues/966)) ([10c9cc1](https://github.com/sebastian-software/palamedes/commit/10c9cc14ebf2173bd2e46570705c10ec5e32560b))

## [1.17.3](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.17.2...palamedes-v1.17.3) (2026-08-12)


### Bug Fixes

* pin the two guard wirings and correct the docs residuals ([#836](https://github.com/sebastian-software/palamedes/issues/836)) ([10b75ba](https://github.com/sebastian-software/palamedes/commit/10b75ba3ec48fa0a0dd42a99d1d9feff17d7a7a3))

## [1.17.2](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.17.1...palamedes-v1.17.2) (2026-08-11)


### Bug Fixes

* **ci:** restore example coverage ([#826](https://github.com/sebastian-software/palamedes/issues/826)) ([2e00d98](https://github.com/sebastian-software/palamedes/commit/2e00d9877a7ba6c7151c8fbdb8e9d3f9d0a56868))
* finish core and example residuals ([#830](https://github.com/sebastian-software/palamedes/issues/830)) ([f88dd03](https://github.com/sebastian-software/palamedes/commit/f88dd0349f8bea541d7f037bf207c5a371d81c4f))

## [1.17.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.17.0...palamedes-v1.17.1) (2026-08-11)


### Bug Fixes

* **config:** declare picomatch matcher API ([3cc9b53](https://github.com/sebastian-software/palamedes/commit/3cc9b536d897ecf75c8780e084c7e6854d1e52d5))
* **examples:** align remix locale strategies ([#811](https://github.com/sebastian-software/palamedes/issues/811)) ([df684d4](https://github.com/sebastian-software/palamedes/commit/df684d4c44fcd3d2993a592de8f1a4cb154e273c))
* **extract:** unique Trans JSX placeholders ([#776](https://github.com/sebastian-software/palamedes/issues/776)) ([46e0c55](https://github.com/sebastian-software/palamedes/commit/46e0c55a291d6660f05d86c28829f7e42f6e839f))
* **release:** guard native publish artifacts ([#773](https://github.com/sebastian-software/palamedes/issues/773)) ([d2b02c4](https://github.com/sebastian-software/palamedes/commit/d2b02c4f95c54fc195a907ea39441caa32968017))
* **scripts:** resolve shared workspace paths ([44bbb8e](https://github.com/sebastian-software/palamedes/commit/44bbb8ec115b7d96b2bae978f312bd686283498c))
* **scripts:** select screenshot examples for capture ([cec2677](https://github.com/sebastian-software/palamedes/commit/cec2677d6184fba5fe6ff1186d915de7f4c4005b))
* **scripts:** select screenshot examples for capture ([782d98b](https://github.com/sebastian-software/palamedes/commit/782d98b5e925895c9cbb03022b580c768c866032))

## [1.17.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.16.1...palamedes-v1.17.0) (2026-08-11)


### Features

* **packaging:** publish linux-arm64-musl native packages ([#727](https://github.com/sebastian-software/palamedes/issues/727)) ([988475a](https://github.com/sebastian-software/palamedes/commit/988475a928592320837db916b39531177ee1ef8b))


### Bug Fixes

* **ci:** stop partial releases and make the audit alerts reachable ([#718](https://github.com/sebastian-software/palamedes/issues/718)) ([259f026](https://github.com/sebastian-software/palamedes/commit/259f026daaa4e3036f36a73486adad2226806734))
* **cli:** merge with a JS/TS config, guard FCL in watch, and fix command errors ([#722](https://github.com/sebastian-software/palamedes/issues/722)) ([ebb6986](https://github.com/sebastian-software/palamedes/commit/ebb6986aca5c9f355b61ace797f7ef5a43218e66)), closes [#696](https://github.com/sebastian-software/palamedes/issues/696) [#697](https://github.com/sebastian-software/palamedes/issues/697) [#698](https://github.com/sebastian-software/palamedes/issues/698) [#699](https://github.com/sebastian-software/palamedes/issues/699) [#700](https://github.com/sebastian-software/palamedes/issues/700)
* close four verification and documentation gaps from the audit ([#725](https://github.com/sebastian-software/palamedes/issues/725)) ([fba8372](https://github.com/sebastian-software/palamedes/commit/fba837215eb0ee500e9217401856456b6dd9f6d5))
* **core-node:** keep confidence stable and severity typed across the boundary ([#721](https://github.com/sebastian-software/palamedes/issues/721)) ([ca9a599](https://github.com/sebastian-software/palamedes/commit/ca9a599c75118c29faee4f0899b6e1cc5ea3edf9))
* **core:** four audit findings in macro resolution, catalog updates, and translation patches ([#726](https://github.com/sebastian-software/palamedes/issues/726)) ([d2b5979](https://github.com/sebastian-software/palamedes/commit/d2b5979127af37ff7dfb9ba1686cc742b0287ab2))
* **examples:** close the client/server locale gaps in the example matrix ([#723](https://github.com/sebastian-software/palamedes/issues/723)) ([0f22753](https://github.com/sebastian-software/palamedes/commit/0f227536dd50b36508635ff4a3bebd6de3a577cb))
* five audit findings in the graph-splitting and runtime registration surface ([#720](https://github.com/sebastian-software/palamedes/issues/720)) ([9ec126c](https://github.com/sebastian-software/palamedes/commit/9ec126cc2e7481a3327e5ec994bd6cece1d8f107))
* **site:** stop tracking the generated route registry ([#728](https://github.com/sebastian-software/palamedes/issues/728)) ([9afa998](https://github.com/sebastian-software/palamedes/commit/9afa998d9c955655df3f57bcfa3320ff98d409a8))

## [1.16.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.16.0...palamedes-v1.16.1) (2026-08-10)


### Bug Fixes

* add coverage and harden lint and release builds ([#679](https://github.com/sebastian-software/palamedes/issues/679)) ([72b1a49](https://github.com/sebastian-software/palamedes/commit/72b1a49b9d9f122a2c3d2dfd0e8f22003d02361d))

## [1.16.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.15.0...palamedes-v1.16.0) (2026-08-10)


### Features

* **remix:** cover locale-scoped UI frames ([fdb1b4d](https://github.com/sebastian-software/palamedes/commit/fdb1b4ddd3e530eab2ab95d55cd096667f4c0439))


### Bug Fixes

* **cli:** synchronize lint suppression scanner ([de7f626](https://github.com/sebastian-software/palamedes/commit/de7f626ddd23036fe5ed844ee862e6b17a59e62d))
* **cli:** synchronize lint suppression scanner ([39a9647](https://github.com/sebastian-software/palamedes/commit/39a964705d07be5c509662e9a3bfc118e72f1793))
* **core-node:** prepare test support addon before tests ([ee43ed4](https://github.com/sebastian-software/palamedes/commit/ee43ed44b56d0119b5d0c824063b199cdd330267))
* **core-node:** preserve prototype getter snapshots ([11c92b7](https://github.com/sebastian-software/palamedes/commit/11c92b7e5a5bc030ff72bd6ac805cecee4118b6e))
* **core-node:** restore class-instance snapshot semantics and reject Maps ([6b14fec](https://github.com/sebastian-software/palamedes/commit/6b14fec9795ea6c3640d51161649a26c36e3c44f)), closes [#663](https://github.com/sebastian-software/palamedes/issues/663) [#664](https://github.com/sebastian-software/palamedes/issues/664)
* **core:** limit target candidates to addressed locales ([949be14](https://github.com/sebastian-software/palamedes/commit/949be1425a32787bf070da5043964fb2dfb41cfc))
* **core:** scope explicit target candidates to addressed locales ([f569041](https://github.com/sebastian-software/palamedes/commit/f5690414b1a987bc042372b101c49996ec4aed15))
* **core:** validate singular translation ICU ([632f9c1](https://github.com/sebastian-software/palamedes/commit/632f9c1b89ab070fe99fa53a34c8974ffbbaca8f))
* **examples:** keep the react-router-rsc root layout client-safe ([7102e6a](https://github.com/sebastian-software/palamedes/commit/7102e6a123a0995f5780bc056a3ce8b110bdc5f7))
* **examples:** serve the negotiated locale as react-router-rsc document lang ([c6ccd14](https://github.com/sebastian-software/palamedes/commit/c6ccd14492a3dcfd7eeabbc712c8621acf4a381e)), closes [#665](https://github.com/sebastian-software/palamedes/issues/665)
* **examples:** synchronize Waku document locale ([db3ca74](https://github.com/sebastian-software/palamedes/commit/db3ca74c1ddeb37b014444ee4d1d2e9f2484336b))
* **next:** degrade invalid catalog fragments ([6c51e36](https://github.com/sebastian-software/palamedes/commit/6c51e369b389cc6aa0633c2d25c61ebd95c3a8dc))
* **next:** harden split catalog caches ([4b9d5c9](https://github.com/sebastian-software/palamedes/commit/4b9d5c9e8e82dccf47edc163790e0264453acf12))
* **next:** register catalog fragments in loader-group order while degrading ([8738fcb](https://github.com/sebastian-software/palamedes/commit/8738fcb2d83568d4fd3d44898912dca4a5d9a92f)), closes [#671](https://github.com/sebastian-software/palamedes/issues/671)
* **next:** reuse installed client locale ([6520c08](https://github.com/sebastian-software/palamedes/commit/6520c08b444911dc6aab14f38c4f43db69f33153))
* **react-router-rsc:** ship ESM-only package ([33a759b](https://github.com/sebastian-software/palamedes/commit/33a759bdcc3321d51629c252664da17520df8544))
* resolve the 2026-08-09 audit findings ([1a74390](https://github.com/sebastian-software/palamedes/commit/1a74390a0a61bc5cf8bf5943e63085aadc021dcd))
* **tanstack:** brand resolver failures ([069d9ab](https://github.com/sebastian-software/palamedes/commit/069d9abac00bd4c9654eb764db77d9c10b1c1860))
* **transform:** instrument server action const aliases ([0dc6f63](https://github.com/sebastian-software/palamedes/commit/0dc6f63fdaf9596d97178e53d7bb1a9d3e496f97))
* **waku:** resolve packed runtime locally ([1c8e4b9](https://github.com/sebastian-software/palamedes/commit/1c8e4b9e6363808b3e74f478f489723e41dbf9d4))
* **waku:** resolve packed runtime locally ([f9c20bc](https://github.com/sebastian-software/palamedes/commit/f9c20bca995e7a14bfb5ca5e898737d2f7019f92))

## [1.15.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.14.0...palamedes-v1.15.0) (2026-08-08)


### Features

* add React Router RSC i18n scope ([#565](https://github.com/sebastian-software/palamedes/issues/565)) ([a81f347](https://github.com/sebastian-software/palamedes/commit/a81f3479f9fc8d146416798b92d674291ca3baf5))
* add TanStack Start server i18n middleware ([50fd349](https://github.com/sebastian-software/palamedes/commit/50fd34901d0fdf76ab1ba97bb331de4a8842f386))
* **waku:** add request-scoped server action i18n ([75bdd69](https://github.com/sebastian-software/palamedes/commit/75bdd694cef8477cf662476cb4e23767269bc81c))


### Bug Fixes

* **ci:** align example verification proof and scheduling ([2f367b6](https://github.com/sebastian-software/palamedes/commit/2f367b65f81e05ff7b7169071a72719680ecb696))
* **ci:** distinguish example proof coverage ([7f32ec7](https://github.com/sebastian-software/palamedes/commit/7f32ec7369f38262b7f3485a74f8a62b98f52ef4))
* **ci:** harden matrix and container contracts ([a9a96d3](https://github.com/sebastian-software/palamedes/commit/a9a96d309cd54e4899ca8293de42286f693574ab))
* **ci:** simplify catalog cache test hook ([977ff9b](https://github.com/sebastian-software/palamedes/commit/977ff9b8a8a5c314e4cee498c78ae15566ae80e8))
* **cli+core:** align audit verdict and locales ([841c5cb](https://github.com/sebastian-software/palamedes/commit/841c5cbb03be597c346eed8811323bb435df08dd))
* **cli:** complete lint suppression scanner ([f55ebfa](https://github.com/sebastian-software/palamedes/commit/f55ebfa6fce45d5944bd0472ff5e6661802da7e8))
* **cli:** handle Windows tar entry endings ([c2d40cc](https://github.com/sebastian-software/palamedes/commit/c2d40ccf66ef8c5705493f42a6f96ae5e39a077d))
* **cli:** harden lint analysis ([35428f5](https://github.com/sebastian-software/palamedes/commit/35428f5c3471017e2a9421e4a6af2bbc6f7c9515))
* **cli:** reserve all clap plugin namespaces ([6db57e0](https://github.com/sebastian-software/palamedes/commit/6db57e0cd0ae28c9d30bad963a1c8556b4d3d4ac))
* **cli:** reserve lint plugin namespace ([d330c3a](https://github.com/sebastian-software/palamedes/commit/d330c3a6ce934a3b7355252aca6d10180d8d1c91))
* **cli:** resolve catalog merge driver paths ([4a35a5f](https://github.com/sebastian-software/palamedes/commit/4a35a5f48e740fde5774fef5483e72971397a07c))
* **cli:** restrict npm tarball runtime files ([b410e3b](https://github.com/sebastian-software/palamedes/commit/b410e3bb2bd55eb679c61077dc4e7a6e9f315e4d))
* **cli:** scan nested lint suppression comments ([16c96fe](https://github.com/sebastian-software/palamedes/commit/16c96fe58dd2e46ebbb349188849402a8edc865b))
* **core-node:** catch panics at N-API boundary ([46628c0](https://github.com/sebastian-software/palamedes/commit/46628c08960beb4f31e22cb6e3f14387e748fc59))
* **core-node:** harden native boundary contracts ([fb8f418](https://github.com/sebastian-software/palamedes/commit/fb8f4189b73e12a6e02ad47407ecadd4aba64c55))
* **core-node:** preserve snapshot input semantics ([6e859a4](https://github.com/sebastian-software/palamedes/commit/6e859a4eb59af771abc918ae9b8d156d01c4bac7))
* **core-node:** snapshot native boundary inputs ([1ec9632](https://github.com/sebastian-software/palamedes/commit/1ec9632dc4bcd2c5ce4fac2abca3fcc1cdda318b))
* **core:** canonicalize translation candidate origins ([57cad3a](https://github.com/sebastian-software/palamedes/commit/57cad3aea8be2cdfc34de424e9345976485fbc31))
* **core:** fingerprint complete translation origins ([cfca9d8](https://github.com/sebastian-software/palamedes/commit/cfca9d8fd65b901138e099e1576433b8a4a2ff01))
* **core:** harden macro import cleanup ([b2bec80](https://github.com/sebastian-software/palamedes/commit/b2bec80ab50b12f24415f240820f46efee06e122))
* **core:** keep translation workflows target-only ([c2661da](https://github.com/sebastian-software/palamedes/commit/c2661da372fc81b9cca185b92bd4116cf9a4b35b))
* **core:** preserve explicit translation failures ([d798095](https://github.com/sebastian-software/palamedes/commit/d798095d07a747b8b10d5892a291622cb44ed752))
* **core:** preserve live macro imports ([a616ec4](https://github.com/sebastian-software/palamedes/commit/a616ec434f63da6fde7acae978ec95dbe6d44cd4))
* **core:** reject invalid plural ICU patches ([37d6762](https://github.com/sebastian-software/palamedes/commit/37d6762e0331bc85e854659f978d44cd59629310))
* **core:** scope Trans import reuse ([e154da2](https://github.com/sebastian-software/palamedes/commit/e154da2e4b50b079bd157461c079f85eb7956eb9))
* **eslint-plugin:** report native failures once ([19f3c14](https://github.com/sebastian-software/palamedes/commit/19f3c14202bcdc0979c714e0448f2ed8414a706f))
* **eslint-plugin:** track native failure claims with WeakMap ([ba5ff66](https://github.com/sebastian-software/palamedes/commit/ba5ff660ff115bfe0e943f53c1d95e403e42eac4))
* **examples:** preserve server locale during hydration ([125ee22](https://github.com/sebastian-software/palamedes/commit/125ee2210b57fbe1dfe0dd4e282a4b8940902c90))
* **examples:** scope server i18n per request ([03e1121](https://github.com/sebastian-software/palamedes/commit/03e1121a5128667fe2e071703883b29c7e3afe54))
* **examples:** strengthen cookie hydration regression ([256f936](https://github.com/sebastian-software/palamedes/commit/256f936efa4ea69f2b6086b134880bf005fd3df3))
* harden React Router RSC request proof ([bea1e70](https://github.com/sebastian-software/palamedes/commit/bea1e70bc0b10874287ed81b0ad95cd6888d0abe))
* keep published type fixtures separate ([cd2ffec](https://github.com/sebastian-software/palamedes/commit/cd2ffecde2b87ddda214f554b4e0b1558d962132))
* make TanStack middleware ESM-only ([7fb7391](https://github.com/sebastian-software/palamedes/commit/7fb7391b243f9b8c52eaeff9582e01ff86e3b0b6))
* **next-example:** allow localhost dev origin for catalog test ([6e86e9d](https://github.com/sebastian-software/palamedes/commit/6e86e9d404ad7a54ed156e535b14e5e535daeda8))
* **next-example:** reload after cookie locale switch ([0ecf6ed](https://github.com/sebastian-software/palamedes/commit/0ecf6ed43fde4102d305f397c00137c78e2e0d3b))
* **next:** avoid empty split cleanup warnings ([aa22831](https://github.com/sebastian-software/palamedes/commit/aa228312b24c5e4486437716082e5e2290b66556))
* **next:** degrade failed client catalog fragments ([0cb9215](https://github.com/sebastian-software/palamedes/commit/0cb9215a9b3a0658dddd285f4a90525c72846718))
* **next:** harden catalog cache lifecycle ([d71ac89](https://github.com/sebastian-software/palamedes/commit/d71ac89bccc5dc90c04f771fd66974def884265d))
* **next:** harden fragment failure diagnostics ([83b719e](https://github.com/sebastian-software/palamedes/commit/83b719eb910030ec53a2c160c32c308ca3311710))
* **next:** harden split-catalog dev invalidation ([e5c383e](https://github.com/sebastian-software/palamedes/commit/e5c383e80519c804e86b8201290831f6a6fc19d8))
* **next:** initialize client fragments before module body ([fec7a3b](https://github.com/sebastian-software/palamedes/commit/fec7a3bc8ad38bcda10a6d6ab34714ded4dda017))
* **next:** rebase indexed client source maps ([fa1d565](https://github.com/sebastian-software/palamedes/commit/fa1d56596263e14cde61ab645d536cf1b1cb291a))
* **node:** retain partial patch reports on write failures ([5e65dfa](https://github.com/sebastian-software/palamedes/commit/5e65dfa05c178bca434b2b8584fe4f0bfe511719))
* **react:** evict catalog after boundary errors ([4b938d6](https://github.com/sebastian-software/palamedes/commit/4b938d6bcfa0954a7be43d6e57ea291c0e8c99ae))
* **react:** evict rejected catalog resources ([d8a3326](https://github.com/sebastian-software/palamedes/commit/d8a332626292a1d3df1beba178f599c8182b574c))
* **react:** surface rejected catalog loads ([7a2ac6a](https://github.com/sebastian-software/palamedes/commit/7a2ac6ac6913edb4da037ac8f7854f00384f0153))
* run TanStack package tests on Windows ([f464066](https://github.com/sebastian-software/palamedes/commit/f464066d9dec879aeeb1201222b25e5d1f2de117))
* satisfy llms guard lint ([2f3a44c](https://github.com/sebastian-software/palamedes/commit/2f3a44c98af5b1085895a43ca9f780da52307c95))
* **transform:** instrument local server action handlers ([704f490](https://github.com/sebastian-software/palamedes/commit/704f4902d2506529530c1b0aff44f4d35656ca8b))
* **transform:** resolve local handlers by binding ([7d33098](https://github.com/sebastian-software/palamedes/commit/7d330984897d5ac8b94fd2275b6c53ae005fcc07))
* **waku:** ship an ESM-only adapter ([5565820](https://github.com/sebastian-software/palamedes/commit/55658209ad8c1404dfa374f46a3dac72929add54))


### Performance Improvements

* **next:** cache selected catalog snapshots ([a763478](https://github.com/sebastian-software/palamedes/commit/a763478ad0da21ac57f2b179eddbaf1948f81bac))

## [1.14.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.13.0...palamedes-v1.14.0) (2026-08-06)


### Features

* **cli:** add non-mutating extraction checks ([dfd8c0c](https://github.com/sebastian-software/palamedes/commit/dfd8c0c78a4eca4eb2d37ac26e8130d3a27d22eb))


### Bug Fixes

* **deps:** update rust crate signal-hook to 0.4.0 ([2a3b32a](https://github.com/sebastian-software/palamedes/commit/2a3b32ac7088c4a8fd37db17b49fc5d2ab500340))
* format minimum release age exclusions ([fb510a3](https://github.com/sebastian-software/palamedes/commit/fb510a3f6d80a867e72b46df2802845d95c6fc25))
* **site:** build TypeDoc packages before conversion ([1bf4708](https://github.com/sebastian-software/palamedes/commit/1bf47085e5b2c0c6d686d7a28fb3615e0b38257e))

## [1.13.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.12.0...palamedes-v1.13.0) (2026-08-06)


### Features

* **benchmark:** add a General Translation lane to the e2e workflow benchmark ([11f2861](https://github.com/sebastian-software/palamedes/commit/11f28614d7116cbd523a4a29cf37a680d683fb61))
* **cli:** allow audit info threshold ([c85e7a2](https://github.com/sebastian-software/palamedes/commit/c85e7a299ca9560b54780318cbbb0e75eb41e485))
* **core-node:** expose translation patch workflow ([f006684](https://github.com/sebastian-software/palamedes/commit/f00668465af2fddb8d56b9a1e02d5a6bd9a80962))
* **core:** add translation candidate patch APIs ([c425124](https://github.com/sebastian-software/palamedes/commit/c425124545403b2b867bd9fad5a4a9799b3545dc))
* **next:** initialize i18n in server functions ([#543](https://github.com/sebastian-software/palamedes/issues/543)) ([6e21b1f](https://github.com/sebastian-software/palamedes/commit/6e21b1f9fc511fe57a5e6d9691736b96b3190193))
* **next:** split client messages by module graph ([3d6476a](https://github.com/sebastian-software/palamedes/commit/3d6476abbb036f8c5c73fb6e8a9abf0562fddfe0))
* **next:** split client messages by module graph ([796d022](https://github.com/sebastian-software/palamedes/commit/796d022a1cc578512e28cd1dd0bd363760a009b8))
* **next:** split Server Function catalogs by module ([#545](https://github.com/sebastian-software/palamedes/issues/545)) ([56ca14d](https://github.com/sebastian-software/palamedes/commit/56ca14d2410b99c65fd33a03956871cebe974ba0))


### Bug Fixes

* **audit:** detect repeated argument loss ([c400cd4](https://github.com/sebastian-software/palamedes/commit/c400cd410b1b9597e25935440849d8609ca9932b))
* **cli:** add deletion-aware three-way catalog merge ([e51b0c5](https://github.com/sebastian-software/palamedes/commit/e51b0c5c59edff01a0318e514cea26a48dedca20))
* **next:** preserve i18n scope across RSC suspension ([#539](https://github.com/sebastian-software/palamedes/issues/539)) ([1f6b749](https://github.com/sebastian-software/palamedes/commit/1f6b74931b3f19eaf1ca6e8555d146b3bc62df5d))
* **site:** resolve compiled core entry in TypeDoc ([#536](https://github.com/sebastian-software/palamedes/issues/536)) ([92a651f](https://github.com/sebastian-software/palamedes/commit/92a651f0ab9c1ee451e0e2f86dff9f16bcdd713e))

## [1.12.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.11.0...palamedes-v1.12.0) (2026-08-04)


### Features

* **cli:** add native source lint command ([b1fa7f5](https://github.com/sebastian-software/palamedes/commit/b1fa7f5ddbb834c381eee01ffbf9ca85c35ac8d5))
* **core:** add shared source analysis ([d497b38](https://github.com/sebastian-software/palamedes/commit/d497b388fcad6c7a52baf518b2237c90fcbff157))
* **core:** diagnose messages without translatable content ([02e1155](https://github.com/sebastian-software/palamedes/commit/02e1155bf8fb643b239934b97c848bd4a2bce7f6))
* **core:** share source analysis cache ([b5c1d64](https://github.com/sebastian-software/palamedes/commit/b5c1d64eb3a07fb73c57167f9524c7eae7af4ee1))
* **core:** suggest Trans in JSX render positions ([a795c57](https://github.com/sebastian-software/palamedes/commit/a795c575f683b86aaccb1efbb5f3b6ed61244875))
* **lint:** add ESLint and Oxlint adapter ([229db2d](https://github.com/sebastian-software/palamedes/commit/229db2d9f332df8d48eb87d973d5faddf430664f))


### Bug Fixes

* **deps:** patch shared tooling vulnerabilities ([#529](https://github.com/sebastian-software/palamedes/issues/529)) ([18134c5](https://github.com/sebastian-software/palamedes/commit/18134c5cd9f929cb65c63498aebf9e12faa4ebf9))
* **deps:** patch Solid transitive vulnerabilities ([#528](https://github.com/sebastian-software/palamedes/issues/528)) ([41a72dc](https://github.com/sebastian-software/palamedes/commit/41a72dc6a8745a589155f7da12fb1743fe8d03ce))
* **lint:** address source analysis review feedback ([ece85e2](https://github.com/sebastian-software/palamedes/commit/ece85e2fb253e63842cf012eb89fc868517f923f))
* **lint:** refresh adapter lockfile resolution ([3d56d74](https://github.com/sebastian-software/palamedes/commit/3d56d7491e46499f8ad66da14ee9eb16ad1936df))
* **runtime:** restore hook-free locale access ([2866b7d](https://github.com/sebastian-software/palamedes/commit/2866b7ddfc9ad02206ae9f4aa297e82c878a34a6))
* **solid:** type compiled runtime renderer ([#522](https://github.com/sebastian-software/palamedes/issues/522)) ([9b4d47a](https://github.com/sebastian-software/palamedes/commit/9b4d47a8ea05066b33038c7a193a63440181bb8e))

## [1.11.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.10.0...palamedes-v1.11.0) (2026-08-03)


### Features

* **cli:** host binary plugins in Rust ([#512](https://github.com/sebastian-software/palamedes/issues/512)) ([138ff22](https://github.com/sebastian-software/palamedes/commit/138ff22001f795a92cb0ca3cfb1c7182e99b5552))
* **examples:** bind react-router-cookie locales through import maps ([c297b6d](https://github.com/sebastian-software/palamedes/commit/c297b6d47c0f4ccdcb9786f3bdfd65af3526aeeb))
* **examples:** preload mapped message assets from the stream injector ([58077e1](https://github.com/sebastian-software/palamedes/commit/58077e15ce2842bc4c36abc63bb46e61e3991d71))
* **examples:** run the MDX example on graph splitting ([1162a4f](https://github.com/sebastian-software/palamedes/commit/1162a4f773aa61838a9a6cacae83a2d7c1bccf81))
* **examples:** split react-router-cookie messages along the route graph ([34eea1a](https://github.com/sebastian-software/palamedes/commit/34eea1a83ca13b2ef49c6105a8316e1dceb756dd))
* **next:** add render-safe client catalog bootstrap ([#509](https://github.com/sebastian-software/palamedes/issues/509)) ([e6904f1](https://github.com/sebastian-software/palamedes/commit/e6904f16907cbf9cc77bdf240774ca9407233390))
* **runtime:** buffer generated message registrations ([ce858d6](https://github.com/sebastian-software/palamedes/commit/ce858d6b33edbc6d930f45b14cd3fe023f48a640))
* **vite-plugin:** experimental graph splitting for messages ([c886e55](https://github.com/sebastian-software/palamedes/commit/c886e55c2d9579bb77f8f030c425578305c977b2))
* **vite-plugin:** import-map locale binding for graph splitting ([8d06fc5](https://github.com/sebastian-software/palamedes/commit/8d06fc59284bb39758c9129348bb87c866f8e06e))
* **vite-plugin:** record chunk message imports in the split manifest ([26d60d3](https://github.com/sebastian-software/palamedes/commit/26d60d3bc2b003d34f835b4bad4fb612db037a4f))
* **vite-plugin:** split MDX messages and stop skipping the pseudo locale ([23be99e](https://github.com/sebastian-software/palamedes/commit/23be99ebf408da35760f4cfad5a76142966b384b))


### Bug Fixes

* **runtime:** resolve server-side getI18n without a React hook ([89b4263](https://github.com/sebastian-software/palamedes/commit/89b4263ee7143080f9c4c08da458d19b105ff0fa))
* **transform:** avoid runtime import collisions ([#498](https://github.com/sebastian-software/palamedes/issues/498)) ([9192916](https://github.com/sebastian-software/palamedes/commit/9192916c529e87eb1fc6a98cf9a9213e4a3ac5db))


### Performance Improvements

* **runtime:** keep generated browser bundles parser-free ([84c2fa3](https://github.com/sebastian-software/palamedes/commit/84c2fa3d002e39e7c4159486090846f52ed18700))
* **runtime:** precompile generated catalog messages ([6f5c55f](https://github.com/sebastian-software/palamedes/commit/6f5c55f6ec86337fec3115269dbe1d91d2ec679b))

## [1.10.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.9.0...palamedes-v1.10.0) (2026-07-31)


### Features

* **catalog:** adopt Ferrocat 3.2.2 ([04625e5](https://github.com/sebastian-software/palamedes/commit/04625e5d696692a10d9adf004697d335132f3ffe))
* **catalog:** adopt Ferrocat 3.3.0 and skip write barriers for catalogs ([6bd81d0](https://github.com/sebastian-software/palamedes/commit/6bd81d030f74544df14531dff10929ffb0fb151c))


### Bug Fixes

* **benchmark:** bound corpus write concurrency to avoid EMFILE ([6a8a0c4](https://github.com/sebastian-software/palamedes/commit/6a8a0c41a5c286c216e4775d661c1aef8a1cd9ce))
* **extract:** preserve apostrophe translations ([6bcedb2](https://github.com/sebastian-software/palamedes/commit/6bcedb238ddd84027d3f163c1c2a3e8e1d3f2d51))


### Performance Improvements

* **cli:** parallelize catalog writes and cut file-set ordering cost ([7b0f4be](https://github.com/sebastian-software/palamedes/commit/7b0f4beb34f3edb57207b72bd42f02d47775056d))
* **extract:** skip parsing files without i18n markers in batch extraction ([6b2579c](https://github.com/sebastian-software/palamedes/commit/6b2579cd018c68c6812e2d5fa06897daf12c6be1))
* **extract:** skip redundant AST walks for files without i18n markers ([e3d6573](https://github.com/sebastian-software/palamedes/commit/e3d65736d0115502b495fecaca77b2c667e71ad5))

## [1.9.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.8.0...palamedes-v1.9.0) (2026-07-30)


### Features

* add first-class MDX support ([c6b976e](https://github.com/sebastian-software/palamedes/commit/c6b976e30fa7e4679bb69eecaa76fc677eff214a))
* **catalog:** add configurable PO output options ([9ffec16](https://github.com/sebastian-software/palamedes/commit/9ffec1672891e3e17f7c535eef2f821a2c084813))
* **plugin:** add palamedes-plugin Rust SDK crate ([22c34a6](https://github.com/sebastian-software/palamedes/commit/22c34a671b91e5a6adab93cfb040176a671b50f8))
* **plugins:** select the framework once instead of naming runtime modules ([4e0396c](https://github.com/sebastian-software/palamedes/commit/4e0396c129037f16af6a6aa6cce17acbd3e124a6))


### Bug Fixes

* **catalog:** write merged PO catalogs the way an extraction writes them ([ecfc42f](https://github.com/sebastian-software/palamedes/commit/ecfc42f660064adb6cbe3a60e54e954043fa1e55))
* **ci:** refresh site smoke assertions ([54f4ba6](https://github.com/sebastian-software/palamedes/commit/54f4ba63bc0130dc074cab4a3bab1b7aff7beda3))
* **ci:** stabilize site deployment ([b7beac3](https://github.com/sebastian-software/palamedes/commit/b7beac37a763fa6a2d8f7bf0778c8a38ed28cb7c))
* cleanup ([5d7b5c7](https://github.com/sebastian-software/palamedes/commit/5d7b5c7ffe8c1a836197b9494fddf614628f526c))
* **cli:** resolve the working directory lazily and fallibly ([538cf3f](https://github.com/sebastian-software/palamedes/commit/538cf3f9021730db5db64bedaca5ab0564dd9cef))
* complete MDX integration follow-ups ([1cdf1f7](https://github.com/sebastian-software/palamedes/commit/1cdf1f7b58281ff0bc34829f6b60c72f8c5cf5d2))
* **core-node:** normalize generated native types ([d4985e4](https://github.com/sebastian-software/palamedes/commit/d4985e4c07d82e0af7488e85a87fa73f252afb7f))
* **core,cli:** restore ICU apostrophe parity and harden extraction caching ([1fa8f5b](https://github.com/sebastian-software/palamedes/commit/1fa8f5b76a42ac61167348625fc2214b6a3cc5c0))
* **core,react,solid:** degrade adapter render failures instead of crashing ([466db7a](https://github.com/sebastian-software/palamedes/commit/466db7a5a23a3ef06ba55a6b64978e3a959a5e9e))
* format OSS research dossiers ([15bce24](https://github.com/sebastian-software/palamedes/commit/15bce24c0eb407bd64dce40a45a39c56f6260973))
* harden MDX Vite integration ([b4dcc40](https://github.com/sebastian-software/palamedes/commit/b4dcc4012e0eec231e8c41e24aaf4053d0adca77))
* **next-plugin:** exclude node_modules from the webpack po rule and merge turbopack loader shorthands ([7034bb9](https://github.com/sebastian-software/palamedes/commit/7034bb9b1213fba779e20de126e10ba31d0879b6))
* **plugin:** reject duplicate commands and foreign protocol versions ([afd0ec5](https://github.com/sebastian-software/palamedes/commit/afd0ec5d03ab72bca1567064d7287638b6d29620))
* **transform:** derive lookup keys from canonicalized message text ([f6f5ce1](https://github.com/sebastian-software/palamedes/commit/f6f5ce14807859da9446019a193700356afa9859))
* **vite:** allow configless startup ([34dca70](https://github.com/sebastian-software/palamedes/commit/34dca70a814b474d91792bf163c8b400557be45c))
* **vite:** keep the macro runtime module out of MDX options ([56e2d55](https://github.com/sebastian-software/palamedes/commit/56e2d5537463e0e533fee57c5e88845d1a7e6b00))


### Performance Improvements

* **catalog:** replace ICU collator with a generated root-order table ([8b18c92](https://github.com/sebastian-software/palamedes/commit/8b18c920edcd8ff1a9cbe0c89d093ca94ad9f273))
* **collation:** build sort keys in one pass with an ASCII fast path ([041dcfc](https://github.com/sebastian-software/palamedes/commit/041dcfc06d659c7e93bec6472f14510dc50c7aa0))
* **collation:** decide the catalog order by a packed prefix first ([4cee1c5](https://github.com/sebastian-software/palamedes/commit/4cee1c5dcaf8911c9570e0d722f4168eaa2ac9a7))
* **collation:** index the collation table directly instead of searching it ([9889ed3](https://github.com/sebastian-software/palamedes/commit/9889ed32d8d4f2aff01a90c57360f7e600c6ac19))

## [1.8.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.7.0...palamedes-v1.8.0) (2026-07-27)


### Features

* **cli:** add configurable reference scopes ([a6f6519](https://github.com/sebastian-software/palamedes/commit/a6f65192cbde4226789908d794b4366fff779522))
* **cli:** add configurable reference scopes ([45f7522](https://github.com/sebastian-software/palamedes/commit/45f75220cfdf05b87508c52f3bab6b11a9ca3479))


### Bug Fixes

* **benchmarks:** author the lingui-v6 Palamedes lane with the post-1.5.0 macro surface ([079351c](https://github.com/sebastian-software/palamedes/commit/079351c1b2a20e208b610a4f6973827ba8443635))
* **benchmarks:** author the Palamedes lane with the post-1.5.0 macro surface ([3aa1331](https://github.com/sebastian-software/palamedes/commit/3aa1331e129dc94b75b2f91f46bbe3168ee5d819))
* **core:** close two cache correctness gaps found in review ([d646e63](https://github.com/sebastian-software/palamedes/commit/d646e63b192fd41296a11ce85d6579a963f8b249))
* resolve vite plugin declarations ([545094a](https://github.com/sebastian-software/palamedes/commit/545094a77beacc8db639334243c90a102363b8ac))
* resolve vite plugin declarations for TypeScript 6/7 ([c17b131](https://github.com/sebastian-software/palamedes/commit/c17b131bc850f14693987bbd51826995baa6b643))


### Performance Improvements

* **core:** cache extraction results per source file ([7147c30](https://github.com/sebastian-software/palamedes/commit/7147c300b0fbf8eaa49817a34947c8a6fdcf126d))
* **core:** extract source files across a bounded worker pool ([2065bca](https://github.com/sebastian-software/palamedes/commit/2065bca6aecb3059275e93dc5ce41e0faaa422f2))
* **core:** skip the PO metadata round trip when there is nothing to preserve ([00c1b11](https://github.com/sebastian-software/palamedes/commit/00c1b11110550b3a87f9a77b91c8588cbbd8c392))

## [1.7.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.6.0...palamedes-v1.7.0) (2026-07-27)


### Features

* **site:** add a landing page per major competing i18n library ([28b3098](https://github.com/sebastian-software/palamedes/commit/28b3098b98e81da16e412b52dec500a6d81c7f6d))
* **site:** add four topic landing pages with structured data ([b89ee08](https://github.com/sebastian-software/palamedes/commit/b89ee085dd391b7948249ab25b976f5143bd12ab))
* **site:** add the /guides hub and per-topic Open Graph cards ([b664dfd](https://github.com/sebastian-software/palamedes/commit/b664dfdb0fcb4c34e3f74266be6dcd6bfdca894b))
* **site:** add the Intlayer comparison, plus Lingo.dev and Fluent sections ([542f536](https://github.com/sebastian-software/palamedes/commit/542f536c5e859ea76514829e8eb77d25f251fa18))
* **site:** argue the comparison pages with conviction ([c0ea33d](https://github.com/sebastian-software/palamedes/commit/c0ea33d5d3ebdd0aee6a7f2478de6957b39ed713))
* **site:** compare General Translation and Tolgee, and map the platforms ([27994d4](https://github.com/sebastian-software/palamedes/commit/27994d4cf0b0e1c4c135a573f0cb3a15e0a5d1a2))
* **site:** explain who funds the i18n libraries, and disclose our own position ([aa26239](https://github.com/sebastian-software/palamedes/commit/aa26239e47bafe4edff24b774f74463898062733))


### Bug Fixes

* **cli:** harden watch mode and polish the command surface ([818643e](https://github.com/sebastian-software/palamedes/commit/818643e2d690eddea09c98f688b8733c5a06bc4a)), closes [#422](https://github.com/sebastian-software/palamedes/issues/422) [#425](https://github.com/sebastian-software/palamedes/issues/425)
* **cli:** report new-root watch failures and unwatch removed roots on reload ([4153d47](https://github.com/sebastian-software/palamedes/commit/4153d47c233a168d2c23e911f67d97a204397c2e))
* **config:** align CLI and JS loaders and validate locale references ([077ab19](https://github.com/sebastian-software/palamedes/commit/077ab1934225b151425ec5488a61f90899196cd1)), closes [#421](https://github.com/sebastian-software/palamedes/issues/421)
* **core-node:** resolve catalog module locale from the path pattern, not the caller ([ae158d6](https://github.com/sebastian-software/palamedes/commit/ae158d6d9fe6dc015ffbcf402338b08ad736c40f)), closes [#409](https://github.com/sebastian-software/palamedes/issues/409)
* **core,plugins:** formatter caching, parser diagnostics, and warning channels ([a2d07bc](https://github.com/sebastian-software/palamedes/commit/a2d07bc2295963a26a80e48ffdfc6c70ff586351)), closes [#426](https://github.com/sebastian-software/palamedes/issues/426)
* **core:** degrade invalid Date values instead of throwing in stringifyValue ([29549b3](https://github.com/sebastian-software/palamedes/commit/29549b3cf6926e8982e7db482158a8ca5a5abc7f))
* **core:** emit protocol-relative canonical URLs instead of hardcoding http ([b94a23a](https://github.com/sebastian-software/palamedes/commit/b94a23a71b2d4f526e7ef35a8b32f9ee4dad9edc)), closes [#418](https://github.com/sebastian-software/palamedes/issues/418)
* **core:** fall through to accept-language on invalid locale cookie ([c73c7e5](https://github.com/sebastian-software/palamedes/commit/c73c7e536246c6f3c7eaede568e52796aba11181)), closes [#413](https://github.com/sebastian-software/palamedes/issues/413)
* **core:** reject absent or non-numeric plural values instead of coercing to 0 ([172059b](https://github.com/sebastian-software/palamedes/commit/172059b260af3b39073c1e0f490a8259c5ba79af)), closes [#414](https://github.com/sebastian-software/palamedes/issues/414)
* **examples:** route 404s, html lang, honest captions, changelog pointers ([eadef57](https://github.com/sebastian-software/palamedes/commit/eadef5744b0dc4addf28416625e423cdb54d4d3b)), closes [#427](https://github.com/sebastian-software/palamedes/issues/427)
* **next-plugin:** apply include/exclude under Turbopack and merge user rules ([5d46aef](https://github.com/sebastian-software/palamedes/commit/5d46aef8810af0a28fa81e6277bbbe0f04ef813d)), closes [#411](https://github.com/sebastian-software/palamedes/issues/411)
* **next-plugin:** declare next ^16 as the supported peer range ([746eec6](https://github.com/sebastian-software/palamedes/commit/746eec602eaab3cd059cd8c7fcf8913851799a46)), closes [#412](https://github.com/sebastian-software/palamedes/issues/412)
* **plugins:** register the Palamedes config as a watch and cache dependency ([696d8aa](https://github.com/sebastian-software/palamedes/commit/696d8aa769507fbc817fb634c8ac0589b42100ec)), closes [#410](https://github.com/sebastian-software/palamedes/issues/410)
* **react,solid:** resolve runtime choice components through the i18n instance ([72ab2a0](https://github.com/sebastian-software/palamedes/commit/72ab2a0a34e950e62789493fcfe81326d6a8780d)), closes [#416](https://github.com/sebastian-software/palamedes/issues/416) [#417](https://github.com/sebastian-software/palamedes/issues/417)
* **scripts:** cover the comparison routes and stop the ratio drifting ([50a4ea3](https://github.com/sebastian-software/palamedes/commit/50a4ea3a969e848fdda46ade293d3f88f73b550d))
* **site:** derive ADR and example counts from the generated stats ([7833294](https://github.com/sebastian-software/palamedes/commit/78332948583b7031709e1a1e09b03edb33c9a366))
* **site:** stop the frame from sizing to content on narrow viewports ([0ba4a69](https://github.com/sebastian-software/palamedes/commit/0ba4a69eef21abc96db92de47bffe17b050650ba))

## [1.6.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.5.1...palamedes-v1.6.0) (2026-07-25)

### Features

- **cli:** add binary plugin protocol host support ([fe519b9](https://github.com/sebastian-software/palamedes/commit/fe519b9c641da1c5989d1af0f225ebda99fe41fd))
- **cli:** binary plugin protocol host support (ADR 002) ([c4aeb3b](https://github.com/sebastian-software/palamedes/commit/c4aeb3ba5b4b0475368ee83e905856400ff039d5))
- **core:** initialize every i18n locale ([#432](https://github.com/sebastian-software/palamedes/issues/432)) ([57b6ecd](https://github.com/sebastian-software/palamedes/commit/57b6ecd2eb347d49d1c27b52b757c1da17ad910f))

### Bug Fixes

- add reactive React runtime bridge ([5770cda](https://github.com/sebastian-software/palamedes/commit/5770cda2a66a3b14fbd2e643e6e53a1ee9a2450e))
- clear shared runtime listeners on reset ([8c72577](https://github.com/sebastian-software/palamedes/commit/8c725777be95c300a077c692461ba935cfa4afa7))
- **cli:** fail safely on extraction errors ([3f58b2f](https://github.com/sebastian-software/palamedes/commit/3f58b2fe24b7b6b176a7578c8e7c2faf904d66b4))
- **cli:** fail safely on extraction errors ([3b4557e](https://github.com/sebastian-software/palamedes/commit/3b4557ea8445a8f8490e033a60b826768166ec95))
- **cli:** keep watch mode alive after parse errors ([44829e4](https://github.com/sebastian-software/palamedes/commit/44829e437f76a8a863a294af2130f7e29a73ea2b))
- **core:** export message text nodes ([39398f9](https://github.com/sebastian-software/palamedes/commit/39398f93a48e7b5437436ce75d03841ecb1bb65e))
- **core:** preserve PO translator metadata ([37294b0](https://github.com/sebastian-software/palamedes/commit/37294b01748082c4f22ee99de0336138b458d112))
- **core:** preserve PO translator metadata ([5b69165](https://github.com/sebastian-software/palamedes/commit/5b69165f1f74b11e26b82f5dd429591e12b3b2c9))
- **core:** support ICU apostrophe quoting ([30a3e98](https://github.com/sebastian-software/palamedes/commit/30a3e983a61decb79f3a991224c691e3567e2ea0))
- **core:** support ICU apostrophe quoting ([42d64a8](https://github.com/sebastian-software/palamedes/commit/42d64a81c29f084138f1abc212501ecb794ffce2))
- **deps:** replace dependency @base-ui-components/react with @base-ui/react 1.0.0 ([#397](https://github.com/sebastian-software/palamedes/issues/397)) ([6e7970b](https://github.com/sebastian-software/palamedes/commit/6e7970b527a544dfbdae030e49972de80b21a620))
- **deps:** update lucide monorepo to v1 ([ab70673](https://github.com/sebastian-software/palamedes/commit/ab70673b373834a838cf9922ea20abf4be2a1a59))
- **deps:** update testing-library monorepo to v7 ([6f31062](https://github.com/sebastian-software/palamedes/commit/6f31062dcbe35778529b2eb961dc6212b8b8e27a))
- **extract:** align accessor placeholder names ([91a49e4](https://github.com/sebastian-software/palamedes/commit/91a49e462bcc4a9b6504fa0a306971faa3638576))
- **extract:** align accessor placeholder names ([a3c7692](https://github.com/sebastian-software/palamedes/commit/a3c76922ba54eef7796d4722e0ebcfdae2486681))
- **i18n:** support plural offsets end to end ([7898d2a](https://github.com/sebastian-software/palamedes/commit/7898d2a139f8edcb6aa00c94df4a0feadbbe1f85))
- **i18n:** support plural offsets end to end ([f2dcf9d](https://github.com/sebastian-software/palamedes/commit/f2dcf9d036ea8bb352f004b99933fcecb7c9b0ef))
- **i18n:** validate direct plural offsets ([02ceb31](https://github.com/sebastian-software/palamedes/commit/02ceb31dec06ece1f4e45f00596eb075a5c91f77))
- ignore JSX comments inside Trans ([860ea94](https://github.com/sebastian-software/palamedes/commit/860ea943fd8a74fa096938c9797e6020113f6664))
- ignore JSX comments inside Trans ([c9e1bf3](https://github.com/sebastian-software/palamedes/commit/c9e1bf33c63800733b78a33204f2cd75d382d6ad))
- **react:** add reactive runtime bridge ([#440](https://github.com/sebastian-software/palamedes/issues/440)) ([92a1c45](https://github.com/sebastian-software/palamedes/commit/92a1c451ca6e8d66084af41ecc0e63a492cc28dd)), closes [#415](https://github.com/sebastian-software/palamedes/issues/415)
- **react:** expose server-specific types ([0a95160](https://github.com/sebastian-software/palamedes/commit/0a95160c4d7bbc745a18b3213c25cda3710375b0))
- reconnect Solid runtime after reset ([31fba43](https://github.com/sebastian-software/palamedes/commit/31fba43ea04666d62511e14d7ab87c160f25cfda))
- **runtime:** address SSR review feedback ([c32c45c](https://github.com/sebastian-software/palamedes/commit/c32c45c4544f81f24b22a73e3fdb599ec8b41de6))
- **runtime:** isolate SSR client locale activation ([587fa45](https://github.com/sebastian-software/palamedes/commit/587fa454b8f176346d6fcd6fd10455eb627931f5))
- **runtime:** isolate SSR client locale activation ([82e4cdc](https://github.com/sebastian-software/palamedes/commit/82e4cdcf3d82d9ce8aec882369ab62b2b05fb61e))
- share runtime state across module graphs ([a085f34](https://github.com/sebastian-software/palamedes/commit/a085f34bc9d7cf9884618cb5adfcd301f4666dce))
- share runtime state across module graphs ([52a7e46](https://github.com/sebastian-software/palamedes/commit/52a7e465b0ef1386d2ed6f160b6c65e3b3227374))
- **site:** derive quoted numbers from repo data and repair page metadata ([0cb1eaa](https://github.com/sebastian-software/palamedes/commit/0cb1eaa83932e392c339629bb8026cdee5ee5eda))
- **site:** keep tld matrix cells in provisioning and derive frameworks-page counts ([9405053](https://github.com/sebastian-software/palamedes/commit/9405053fd8c7a8052ce5d482c2d603effbec941f))
- **site:** register route for new cli-binary-plugin API doc ([14695b0](https://github.com/sebastian-software/palamedes/commit/14695b0e61ad1063924310b7d347804b0b5b4179))
- transform macros in Trans component attributes ([5488c13](https://github.com/sebastian-software/palamedes/commit/5488c1374ffda82a6c3c491fbc964d854b4dcfeb))
- transform macros in Trans component attributes ([f7c0df0](https://github.com/sebastian-software/palamedes/commit/f7c0df06222eaea491ce605ef17cfbb5ff82ba77))
- **ui:** make Trans catalog parsing resilient ([f5c5e87](https://github.com/sebastian-software/palamedes/commit/f5c5e87cb1c0e69b445e0a34fb2d593759e1f0af))
- **ui:** make Trans catalog parsing resilient ([9d57535](https://github.com/sebastian-software/palamedes/commit/9d57535c6a941ad08a678e0c56cef8029c13c80c))

## [1.5.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.5.0...palamedes-v1.5.1) (2026-07-24)

### Bug Fixes

- correct published TypeScript declarations ([335aae5](https://github.com/sebastian-software/palamedes/commit/335aae57e668f371cdd3978f5a031d301fa512e1))
- correct published TypeScript declarations ([abdf985](https://github.com/sebastian-software/palamedes/commit/abdf9851ace033d33014f01ab56427df68b9fc1e))
- preserve legacy TypeScript resolution ([684f438](https://github.com/sebastian-software/palamedes/commit/684f438354f68cdb7fa05e017ec69b31451eab6f))

## [1.5.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.4.0...palamedes-v1.5.0) (2026-07-23)

### Features

- remove deferred messages and enforce eager macro scope ([e4ae4ef](https://github.com/sebastian-software/palamedes/commit/e4ae4ef9d05a02d903a5c5b90930ceb1a63d38c1))

### Bug Fixes

- support interpolated descriptor templates ([cb3e893](https://github.com/sebastian-software/palamedes/commit/cb3e893212cb338d7753d4132461a013d5f41ef0))
- validate interpolated descriptor values ([9bb6eb0](https://github.com/sebastian-software/palamedes/commit/9bb6eb05d0eea17f86b0779211e7331272b6af23))

## [1.4.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.3.0...palamedes-v1.4.0) (2026-07-22)

### Features

- add Remix locale catalog flow ([cb111bd](https://github.com/sebastian-software/palamedes/commit/cb111bdd20167151fe86b1de721d9a9de9450c9a))
- add Remix request i18n scope ([aa71708](https://github.com/sebastian-software/palamedes/commit/aa71708a16641795c7fc8f5208a804337b344d80))
- add Remix v3 register hook ([d52e876](https://github.com/sebastian-software/palamedes/commit/d52e876abacd5a6a83ca4fbcf7ce0f75efb12a17))
- **benchmarks:** model realistic extract-time parse volume ([5ec2430](https://github.com/sebastian-software/palamedes/commit/5ec24305c20bfc9ae45d22e59b56b09ec2fae52d))
- **cli:** add explicit namespaced plugin commands ([#368](https://github.com/sebastian-software/palamedes/issues/368)) ([c2bb14e](https://github.com/sebastian-software/palamedes/commit/c2bb14e04c08d7119b95a885c5a4add1504ebf45)), closes [#365](https://github.com/sebastian-software/palamedes/issues/365)
- **remix:** add server API and locale strategy examples ([ed1426e](https://github.com/sebastian-software/palamedes/commit/ed1426e873b446ce20769568adb74d411d2144a0))
- **remix:** load PO catalogs through node hooks ([56d1cc0](https://github.com/sebastian-software/palamedes/commit/56d1cc08b3b85e80bb368ea0fca09404c26c2a1f))
- **site:** polish homepage and add realistic 10k-message benchmark ([cc47a75](https://github.com/sebastian-software/palamedes/commit/cc47a7551aec64b46858c318799814b579bccfb9))

### Bug Fixes

- address Remix review feedback ([18ec453](https://github.com/sebastian-software/palamedes/commit/18ec453b81861980a6cdf3840033bddac6c1db83))
- **benchmarks:** read multiline PO msgids ([a207ed2](https://github.com/sebastian-software/palamedes/commit/a207ed2d3dfef9af49a995f6e09a570f6b6ec641))
- extract interpolated plural branches ([#366](https://github.com/sebastian-software/palamedes/issues/366)) ([306fe64](https://github.com/sebastian-software/palamedes/commit/306fe648b67d11fd344c7164770d895edae4857c)), closes [#363](https://github.com/sebastian-software/palamedes/issues/363)
- **remix:** address server parity review comments ([4ab7db3](https://github.com/sebastian-software/palamedes/commit/4ab7db3ae63d21836249726e59cf525412f66f4d))
- satisfy Remix example lint ([8ea7741](https://github.com/sebastian-software/palamedes/commit/8ea77410b3346c8b77c5fcb5f8c48a1ddefeb6e3))

## [1.3.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.2.0...palamedes-v1.3.0) (2026-07-06)

### Features

- **site:** adopt ARDO generated routes ([d31343a](https://github.com/sebastian-software/palamedes/commit/d31343af7a2b650ad58081a39b1eea72d7174e2b))
- **site:** live smoke-test after Pages deploys and canonical palamedes.dev metadata ([43210df](https://github.com/sebastian-software/palamedes/commit/43210df0b4445a03d782671db14571b7cd1b813a))
- **site:** marry the Swiss spec grid with the Palamedes Greek identity ([6577f00](https://github.com/sebastian-software/palamedes/commit/6577f00a5409005023f8dd3f6565d226f1bc568c))
- **site:** route docs links internally ([ee0a074](https://github.com/sebastian-software/palamedes/commit/ee0a074e16f6a6ee25eea13e1dfe3a568ae89c6d))

### Bug Fixes

- **site:** address ARDO review comments ([8b73468](https://github.com/sebastian-software/palamedes/commit/8b7346845ae88dadf6b3e28b844193facd8eecda))
- **site:** address ARDO-coupling review notes on the wordmark and meander ([b248f03](https://github.com/sebastian-software/palamedes/commit/b248f0387913e1cede4dd5f4c4b993266f51bc89))
- **site:** anchor lede removal by offsets and skip headings inside blocks ([d97704c](https://github.com/sebastian-software/palamedes/commit/d97704c2f773048fac10fd02ed4335146aab7cbc))
- **site:** reconcile ARDO chrome with the Swiss-spec-grid design ([948a606](https://github.com/sebastian-software/palamedes/commit/948a606dbb82f9fbddc84962f47fc9693606f453))
- **site:** set hero and CTA headlines in capitals to surface the Hellenic glyphs ([53c66c1](https://github.com/sebastian-software/palamedes/commit/53c66c1b05a0eec7b146c8380388b1354f1591b2))

## [1.2.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.1.2...palamedes-v1.2.0) (2026-07-05)

### Features

- **site:** build the Palamedes website — Swiss spec grid with CLI-first hero ([4a98e23](https://github.com/sebastian-software/palamedes/commit/4a98e2387f97b6964322c662b7d29e35d4a39879))
- **site:** deploy the website to GitHub Pages ([11f028d](https://github.com/sebastian-software/palamedes/commit/11f028de6f5d57413c8c772b4d40b672707339e3))
- **site:** scaffold @palamedes/site workspace with prerendered React Router app ([b2d9528](https://github.com/sebastian-software/palamedes/commit/b2d95283b0168b2700f758a687999d24748fef59))
- **site:** serve corrected llms.txt context files from the site root ([a5f0dd2](https://github.com/sebastian-software/palamedes/commit/a5f0dd2301629b753f6ee6da69d60b6893f0c99c)), closes [#309](https://github.com/sebastian-software/palamedes/issues/309)

### Bug Fixes

- render and compile-validate self-closing component placeholders ([#330](https://github.com/sebastian-software/palamedes/issues/330)) ([4441284](https://github.com/sebastian-software/palamedes/commit/4441284d8013fdbba835bf0806b5c413e2bcbee3)), closes [#328](https://github.com/sebastian-software/palamedes/issues/328)

## [1.1.2](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.1.1...palamedes-v1.1.2) (2026-07-05)

### Bug Fixes

- **release:** build musl core-node cdylib with a musl-native toolchain ([#325](https://github.com/sebastian-software/palamedes/issues/325)) ([e1c9e64](https://github.com/sebastian-software/palamedes/commit/e1c9e6473f02bf5d10e9c887a78a5f0006755228))

## [1.1.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.1.0...palamedes-v1.1.1) (2026-07-04)

### Bug Fixes

- **release:** build musl node addon with the default self-contained linker ([#300](https://github.com/sebastian-software/palamedes/issues/300)) ([530a778](https://github.com/sebastian-software/palamedes/commit/530a778cdcfdd69a07677c7e76cef09675f705b7))

## [1.1.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v1.0.0...palamedes-v1.1.0) (2026-07-04)

### Features

- **examples:** map the .com tld to en for the tld demos ([#299](https://github.com/sebastian-software/palamedes/issues/299)) ([e4ebbd4](https://github.com/sebastian-software/palamedes/commit/e4ebbd41ee205fc1b07bf2094ff6e7227878a5f4))

### Bug Fixes

- **release:** build musl cdylib addon via target-scoped RUSTFLAGS ([#296](https://github.com/sebastian-software/palamedes/issues/296)) ([c1dcdee](https://github.com/sebastian-software/palamedes/commit/c1dcdee5a14b76500c8c4f08dcd11fd44df3700b))

## [1.0.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.11.4...palamedes-v1.0.0) (2026-07-04)

### ⚠ BREAKING CHANGES

- Palamedes 1.0 documents the Ferrocat 2 catalog migration, removes NDJSON migration paths, and promotes stable app-facing surfaces to SemVer.

### Features

- **benchmarks:** add end-to-end workflow comparison ([7888450](https://github.com/sebastian-software/palamedes/commit/788845048a30cf33477cd0959239a1599d81e5a0))
- **cli:** add FCL catalog workflows ([4f9c05d](https://github.com/sebastian-software/palamedes/commit/4f9c05daba2b6b7426172f2b06cd5854dfc3a821))
- **core:** migrate catalogs to Ferrocat FCL ([640ffdd](https://github.com/sebastian-software/palamedes/commit/640ffdd66faee4c2cab47ceee8aca219e4582eba))
- **examples:** add authoritative subdomain locale strategy across all frameworks ([#291](https://github.com/sebastian-software/palamedes/issues/291)) ([1494a0a](https://github.com/sebastian-software/palamedes/commit/1494a0a63fe43762b723f2aa757639bc1b3fc53c))
- **extract:** emit stable origin scopes ([18245db](https://github.com/sebastian-software/palamedes/commit/18245db52863a45a06b4cfbf8e3bb8810014c89b))
- **locale:** add top-level-domain (tld) locale strategy with examples ([#293](https://github.com/sebastian-software/palamedes/issues/293)) ([995a7c1](https://github.com/sebastian-software/palamedes/commit/995a7c102ea9c3b2a73948c4d2b1978f87f63f98))
- **node:** expose FCL catalog formats ([60d5707](https://github.com/sebastian-software/palamedes/commit/60d5707030b12a8e0bb7a365f217e44f0acfaaa4))

### Bug Fixes

- **release:** bump minor instead of major for pre-1.0 breaking changes ([#294](https://github.com/sebastian-software/palamedes/issues/294)) ([c19d831](https://github.com/sebastian-software/palamedes/commit/c19d83163f5b2f625cf2321ced1d7b8202ee1f32))

### Documentation

- prepare Palamedes 1.0 migration ([724067c](https://github.com/sebastian-software/palamedes/commit/724067ca20e9825a6552095508b21cf5aed6d3fb))

## [0.11.4](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.11.3...palamedes-v0.11.4) (2026-07-03)

### Bug Fixes

- **ci:** repair main pipeline formatting and musl addon build ([372dc4f](https://github.com/sebastian-software/palamedes/commit/372dc4f05ac3392c0d1039851147854ff78e33a6))
- **ci:** repair main pipeline formatting and musl addon build ([b1bf8e4](https://github.com/sebastian-software/palamedes/commit/b1bf8e4b13c3106e6706f35640bad64c2e3f885b))

## [0.11.3](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.11.2...palamedes-v0.11.3) (2026-07-02)

### Bug Fixes

- **ci:** unblock native package publish on Windows and musl ([#278](https://github.com/sebastian-software/palamedes/issues/278)) ([bb65f13](https://github.com/sebastian-software/palamedes/commit/bb65f13ea857533109ae5a5ab038e15c4315fccf))

## [0.11.2](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.11.1...palamedes-v0.11.2) (2026-07-02)

### Bug Fixes

- **examples:** allow deployed preview host for tanstack examples ([#276](https://github.com/sebastian-software/palamedes/issues/276)) ([58878fe](https://github.com/sebastian-software/palamedes/commit/58878fe848530c88511d096b4a021a937d124759))

## [0.11.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.11.0...palamedes-v0.11.1) (2026-07-02)

### Bug Fixes

- **ci:** build examples container for amd64 (x86_64 target host) ([#274](https://github.com/sebastian-software/palamedes/issues/274)) ([efdf6da](https://github.com/sebastian-software/palamedes/commit/efdf6da74ef49ad51c2d89bbf20849e44b038843))

## [0.11.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.10.0...palamedes-v0.11.0) (2026-07-02)

### Features

- **core:** add headless @palamedes/core/locale controls ([5b78fad](https://github.com/sebastian-software/palamedes/commit/5b78fad685990acae23d77e4714c57640db1242f))
- **examples:** run all examples side by side in one container ([#272](https://github.com/sebastian-software/palamedes/issues/272)) ([ba54ef4](https://github.com/sebastian-software/palamedes/commit/ba54ef42774b3cffd5e3dd0f9380b4a5f0a8cfd7))
- **examples:** stop the locale banner from nagging after an explicit choice ([af03646](https://github.com/sebastian-software/palamedes/commit/af03646bcc00669d895bc94abb59dd71f445d495))
- **examples:** unify the example matrix on one shared design ([47a42ab](https://github.com/sebastian-software/palamedes/commit/47a42abbad2607ddc2ab2d3d39719712e15be3cd))

### Bug Fixes

- **cli:** match dot-path includes and warn on empty catalogs ([b2ae950](https://github.com/sebastian-software/palamedes/commit/b2ae95047cbe963ac932f12e660aff4128f40e36))
- **examples:** render route locale switchers as links, style both elements ([2296ebb](https://github.com/sebastian-software/palamedes/commit/2296ebbdb9120b733c9f5f9a459d3d1e195c62d2))
- **release:** handle follow-up native publish failures ([1825938](https://github.com/sebastian-software/palamedes/commit/182593847e22bfd26f5c46230cfdfb6d5c2fb4be))
- **release:** handle follow-up native publish failures ([1345842](https://github.com/sebastian-software/palamedes/commit/1345842e751e8225a7cab9c2801aaa7457e209a0))
- **release:** repair native publish reruns ([0346cef](https://github.com/sebastian-software/palamedes/commit/0346cef61922a7a16f8584d63d34df1a86c95540))
- **release:** repair native publish reruns ([682539c](https://github.com/sebastian-software/palamedes/commit/682539c27b6bdf95e67122c14cdd98024b4a8432))
- **solid:** make Trans and t/plural follow client-side locale switches ([8e5f21e](https://github.com/sebastian-software/palamedes/commit/8e5f21e16084dfab6b205b2c7fcf6656d1b5f1f2))

## [0.10.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.9.0...palamedes-v0.10.0) (2026-06-30)

### Features

- **release:** add linux x64 musl native packages ([1d32765](https://github.com/sebastian-software/palamedes/commit/1d32765fb40e9d457ac841b8ca4c7d4b48a2ba9c))
- **release:** add linux x64 musl native packages ([aa37892](https://github.com/sebastian-software/palamedes/commit/aa37892c5d7f65ce7fcf27794711f6422f49cdec))

### Bug Fixes

- make release publishing retryable ([32f4c1f](https://github.com/sebastian-software/palamedes/commit/32f4c1fba1594753922e8b86438a85f774ce6340))
- make release publishing retryable ([ed7fe73](https://github.com/sebastian-software/palamedes/commit/ed7fe7357ec81292b64e48ff90d50f2215ebda37))
- **release:** avoid unknown libc musl fallback ([449434a](https://github.com/sebastian-software/palamedes/commit/449434a2f32878f9f659479edb3217a6a02c4069))
- **release:** tighten native libc selection ([0f78265](https://github.com/sebastian-software/palamedes/commit/0f78265f485c5c7f58cb5464a1a52258e09a29d3))

## [0.9.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.8.0...palamedes-v0.9.0) (2026-06-28)

### Features

- make pmds a native rust cli ([a6ab3db](https://github.com/sebastian-software/palamedes/commit/a6ab3dbcc4d1e5ffc84f304363ff02afcf35e40c))
- render vite catalog modules in rust ([07ef4f1](https://github.com/sebastian-software/palamedes/commit/07ef4f148a773c1dea3fecbb29686b144832f762))

## [0.8.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.12...palamedes-v0.8.0) (2026-06-27)

### Features

- **config:** default PO origins to git root ([c68950e](https://github.com/sebastian-software/palamedes/commit/c68950e378d16fac29a75fa8939c92f458abf1bb))

### Bug Fixes

- **cli:** keep parent include PO origins relative ([bfe5431](https://github.com/sebastian-software/palamedes/commit/bfe543180b7c24543e0bc775a1c2b5371462f72c))

## [0.7.12](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.11...palamedes-v0.7.12) (2026-06-27)

### Bug Fixes

- **transform:** keep nested choice branches as expressions ([d204513](https://github.com/sebastian-software/palamedes/commit/d204513e14e4af6e3ee6662481029be1fa03784c))

## [0.7.11](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.10...palamedes-v0.7.11) (2026-06-27)

### Bug Fixes

- **transform:** accept fallback choice values ([d261341](https://github.com/sebastian-software/palamedes/commit/d261341da9fc9278a3e03e612edb73a92a61912b))

## [0.7.10](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.9...palamedes-v0.7.10) (2026-06-27)

### Bug Fixes

- **transform:** align JSX choice value handling ([7835a58](https://github.com/sebastian-software/palamedes/commit/7835a589c906e8734bd98a8414c70d06b62f9305))

## [0.7.9](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.8...palamedes-v0.7.9) (2026-06-26)

### Bug Fixes

- **extract:** match Lingui JSX whitespace at expression boundaries ([2826451](https://github.com/sebastian-software/palamedes/commit/28264516f44e91f4ab9d88aa9f6187bb6cbbfe51)), closes [#246](https://github.com/sebastian-software/palamedes/issues/246)

## [0.7.8](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.7...palamedes-v0.7.8) (2026-06-26)

### Bug Fixes

- **extractor:** detect nested macros in JSX expressions ([c529959](https://github.com/sebastian-software/palamedes/commit/c529959b03eefd35836128dfef16f9f7e766d0d3))
- **extractor:** ignore render prop macros in nested scan ([41d507c](https://github.com/sebastian-software/palamedes/commit/41d507ca6552ab1ec33c74c134bfd64e2b7103d3))
- **extractor:** reject nested message macros ([488a4fb](https://github.com/sebastian-software/palamedes/commit/488a4fb63edc5c04fb3381f92ca1c55fc20d985c))
- **transform:** preserve self-closing rich placeholders ([76bf244](https://github.com/sebastian-software/palamedes/commit/76bf244f7be976332622ed188374e4e9e1d50f00))
- **transform:** preserve spaces around inline empty placeholders ([611c554](https://github.com/sebastian-software/palamedes/commit/611c554135ad1a795f5dc58be8eec56476935a27))

## [0.7.7](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.6...palamedes-v0.7.7) (2026-06-26)

### Bug Fixes

- **core:** align JSX separator whitespace ([80d87ab](https://github.com/sebastian-software/palamedes/commit/80d87ab1e65ec1b05c330b399afce0ffaacd814b))
- **core:** preserve literal JSX brace text boundaries ([dd26425](https://github.com/sebastian-software/palamedes/commit/dd26425d7778c49ad185ce88b337f0a180c8fca4))

## [0.7.6](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.5...palamedes-v0.7.6) (2026-06-26)

### Bug Fixes

- **extractor:** normalize rich-text placeholder whitespace ([65ed86f](https://github.com/sebastian-software/palamedes/commit/65ed86f967763771b3737523f162d66a34c58341))

## [0.7.5](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.4...palamedes-v0.7.5) (2026-06-25)

### Bug Fixes

- **transform:** normalize rich-text placeholder whitespace ([9a5fc5a](https://github.com/sebastian-software/palamedes/commit/9a5fc5a6ae69f6ed8ea44d19b166df41a31dedd1))

## [0.7.4](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.3...palamedes-v0.7.4) (2026-06-25)

### Performance Improvements

- **core:** release Ferrocat 1.3.1 catalog optimizations ([706ae81](https://github.com/sebastian-software/palamedes/commit/706ae81d54f1b5524659fbc301ee306a0bc33b90))

## [0.7.3](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.2...palamedes-v0.7.3) (2026-06-25)

### Bug Fixes

- **extractor:** decode jsx entities in message keys ([54b1c91](https://github.com/sebastian-software/palamedes/commit/54b1c9105bd120ea93d616798a576498a0f5ec62))
- **extractor:** preserve raw jsx expression entities ([a681310](https://github.com/sebastian-software/palamedes/commit/a681310a71ccc5d1cfaeae335dcc1e91b51d1ae6))

## [0.7.2](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.1...palamedes-v0.7.2) (2026-06-24)

### Bug Fixes

- **release:** publish supported native targets only ([5dd4db4](https://github.com/sebastian-software/palamedes/commit/5dd4db4084c12b84beab8c40217d10643a3b7738))

## [0.7.1](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.7.0...palamedes-v0.7.1) (2026-06-24)

### Bug Fixes

- **core:** accept literal apostrophes in catalog audit ([71f7a0d](https://github.com/sebastian-software/palamedes/commit/71f7a0d853a9960f330bfff38626e3c855f36630)), closes [#192](https://github.com/sebastian-software/palamedes/issues/192)

## [0.7.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.6.0...palamedes-v0.7.0) (2026-06-12)

### Features

- **cli:** add catalog completeness report ([#179](https://github.com/sebastian-software/palamedes/issues/179)) ([37a0934](https://github.com/sebastian-software/palamedes/commit/37a093453b729057e472aa3594d3f6bd0c500b36))
- **cli:** add xliff bridge ([#182](https://github.com/sebastian-software/palamedes/issues/182)) ([0338cab](https://github.com/sebastian-software/palamedes/commit/0338cabf37f2bba1eed90be3053bfecc5db549e6))
- **core-node:** add native target packages ([#174](https://github.com/sebastian-software/palamedes/issues/174)) ([63594e0](https://github.com/sebastian-software/palamedes/commit/63594e068a29a5371ab71bfe1e5fac31267d3058))
- **core:** add runtime fallback hooks ([#175](https://github.com/sebastian-software/palamedes/issues/175)) ([fd68a24](https://github.com/sebastian-software/palamedes/commit/fd68a244ebc63e7d531413fd9b53f60acd1f7b8b))
- **core:** format ICU number and date arguments ([#176](https://github.com/sebastian-software/palamedes/issues/176)) ([5a13d1d](https://github.com/sebastian-software/palamedes/commit/5a13d1d8cb3a71deb1a791585318ca27cf3d2cfd))

### Bug Fixes

- **cli:** report package version ([ee1ad58](https://github.com/sebastian-software/palamedes/commit/ee1ad583690493777a132f5e614ebb507e436e70))
- **cli:** report package version ([a5c9405](https://github.com/sebastian-software/palamedes/commit/a5c940570b2ab9bcd465d282de56be5f26964b14))
- **core:** resolve descriptor ids through active catalog ([#141](https://github.com/sebastian-software/palamedes/issues/141)) ([4447b07](https://github.com/sebastian-software/palamedes/commit/4447b07b7ed80c46fa3dcc21b47c66cb174b312f))
- **next-plugin:** suppress false apostrophe ICU diagnostics ([#139](https://github.com/sebastian-software/palamedes/issues/139)) ([39f7f8b](https://github.com/sebastian-software/palamedes/commit/39f7f8b2908844733f5afb5d3e054e6a81a602e8))
- **runtime:** add request-local server i18n scope ([#142](https://github.com/sebastian-software/palamedes/issues/142)) ([2088f81](https://github.com/sebastian-software/palamedes/commit/2088f81261ab2e24c8cc2d95b0eb5985140ab6ec))
- **transform:** emit valid JSX for macro replacements ([16dfcc4](https://github.com/sebastian-software/palamedes/commit/16dfcc4218a3061029e4d84063aca3b498c4afd0))
- **transform:** validate descriptor macro values ([#180](https://github.com/sebastian-software/palamedes/issues/180)) ([3b37189](https://github.com/sebastian-software/palamedes/commit/3b371890ef721004e5f8ef50a293d5cf99955cd4))

## [0.6.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.5.0...palamedes-v0.6.0) (2026-05-22)

### Bug Fixes

- fix transform rich text component placeholders ([90cb1eb](https://github.com/sebastian-software/palamedes/commit/90cb1eb98780dbf4f5aeedb5ef0991233a6d2e84))

## [0.5.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.4.0...palamedes-v0.5.0) (2026-05-21)

### Features

- **catalog:** add merge driver support ([6f4757a](https://github.com/sebastian-software/palamedes/commit/6f4757a5ab9b4b5db5ac841ff9c08d071573dd41))

### Performance Improvements

- **extractor:** add native batch extraction path ([09106fe](https://github.com/sebastian-software/palamedes/commit/09106fe4a2f579cb488e265f55933dd2457bd98b))
- **extractor:** use native source hot path ([b2ba469](https://github.com/sebastian-software/palamedes/commit/b2ba4696b1d5745f8bb97740acda7cfc25654173))

## [0.4.0](https://github.com/sebastian-software/palamedes/compare/palamedes-v0.3.0...palamedes-v0.4.0) (2026-05-21)

### Features

- **cli:** add pmds audit command for catalog QA ([25b2f7b](https://github.com/sebastian-software/palamedes/commit/25b2f7b42b0b6e00ddbb9db70fa3556e1699cc27))
- **core:** add catalog audit API backed by Ferrocat ([0b6e6cb](https://github.com/sebastian-software/palamedes/commit/0b6e6cb7e95b882a3884d29c8f1a12caacfd2262))
- **core:** add catalog combine API backed by Ferrocat ([067d88a](https://github.com/sebastian-software/palamedes/commit/067d88a4ad40d9889a4b2e010299fd1af53d0954))
- **core:** expose ICU message metadata validation helpers ([0615ecd](https://github.com/sebastian-software/palamedes/commit/0615ecd7137386399f6a0fb17303ffde1c8c3270))
- reject unnamed placeholders ([efa2c84](https://github.com/sebastian-software/palamedes/commit/efa2c84524e03572d422ee881ff3ba0e5f862a11))

### Bug Fixes

- **catalog:** preserve extracted placeholders ([3364eb4](https://github.com/sebastian-software/palamedes/commit/3364eb4403a6a561369225a297f3faca1334e10d))
- **extractor:** preserve template placeholder source ([a1453dd](https://github.com/sebastian-software/palamedes/commit/a1453ddd89a60ba9b1e703fe3b2752bba5ca8200))
- sourcemap sourcesContent nullability ([8e192c8](https://github.com/sebastian-software/palamedes/commit/8e192c83f0d8f66fcba9e407533d904368326d38))
- transform unicode edit offsets ([964dce3](https://github.com/sebastian-software/palamedes/commit/964dce352ac25b71e3c145e9453f144d216d0b7d))
