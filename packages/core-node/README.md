# @palamedes/core-node

[![npm version](https://img.shields.io/npm/v/%40palamedes%2Fcore-node?logo=npm)](https://www.npmjs.com/package/@palamedes/core-node)
[![CI](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml)
[![Sponsored by Sebastian Software](https://img.shields.io/badge/Sponsored%20by-Sebastian%20Software-0f172a.svg)](https://oss.sebastian-software.com/)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-0f172a.svg)](https://github.com/sebastian-software/palamedes#license)

The Node.js wrapper around Palamedes' native core.

Use this package when you are building tooling on top of Palamedes and want
direct access to the careful parts of the system: PO/FCL catalog updates,
audits, metadata validation, `.po` parsing, MDX analysis, extraction, and macro
transformation.

The public catalog model is source-string-first: `message + context` is the
semantic identity, while compact lookup keys remain internal compile/runtime
details.

## When To Use This Package

Reach for `@palamedes/core-node` when you are:

- building custom tooling around Palamedes
- integrating the native transform or extractor outside the first-party plugins
- working on Palamedes internals

If you are integrating Palamedes into an app, you usually want one of these instead:

- [`@palamedes/vite-plugin`](https://www.npmjs.com/package/@palamedes/vite-plugin)
- [`@palamedes/next-plugin`](https://www.npmjs.com/package/@palamedes/next-plugin)
- [`@palamedes/cli`](https://www.npmjs.com/package/@palamedes/cli)

## Installation

```bash
pnpm add @palamedes/core-node
```

See [Platform support](https://github.com/sebastian-software/palamedes/blob/main/docs/platform-support.md)
before installing the native binding. It is the authoritative list of published
targets, Linux libc variants, unsupported Node processes, and recovery steps.

## Example

```ts
import {
  combineCatalogFiles,
  getNativeInfo,
  mergeCatalogFilesThreeWay,
  parsePo,
  updateCatalogFile,
} from "@palamedes/core-node";

const info = getNativeInfo();
const po = parsePo(`
msgid ""
msgstr ""
"Language: en\\n"
`);
updateCatalogFile({
  targetPath: "src/locales/en.po",
  locale: "en",
  sourceLocale: "en",
  clean: false,
  po: { lineBreaks: "off" },
  messages: [{ message: "Hello {name}", extractedComments: [], origins: [] }],
});
combineCatalogFiles({
  inputPaths: ["src/locales/de.po", "incoming/de.po"],
  outputPath: "src/locales/de.po",
  format: "po",
  sourceLocale: "en",
});
mergeCatalogFilesThreeWay({
  ancestorPath: "git/base/de.po",
  oursPath: "src/locales/de.po",
  theirsPath: "incoming/de.po",
  outputPath: "src/locales/de.po",
  format: "po",
  sourceLocale: "en",
  conflictStrategy: "useFirst",
});
combineCatalogFiles({
  inputPaths: ["src/locales/de.fcl", "incoming/de.fcl"],
  outputPath: "src/locales/de.fcl",
  format: "fcl",
  sourceLocale: "en",
});

console.log(info.palamedesVersion);
console.log(po.headers.Language);
```

`findTranslationReferences({ references, targets, maxReferences: 5 })` returns
bounded exact source/context/locale hints from caller-selected translated facts.
It builds one native index per batch and never infers quality or replaces values.
Use known explicit candidate IDs to read translated PO/FCL facts; default candidate
enumeration supplies missing entries. See [reference hints](https://github.com/sebastian-software/palamedes/blob/main/docs/translation-candidate-patches.md#exact-reference-hints).

`checkTranslationTargets({ targets: patches, checks: { boundaryWhitespace: true,
metadataLeakage: true } })` provides read-only, opt-in review warnings before
patch writeback. The same native checks run during `auditCatalogs` through
`checks.targetText`. Results group candidate identity, checked text, and UTF-8 byte spans;
see [target-text review](https://github.com/sebastian-software/palamedes/blob/main/docs/api/core-node.md#review-proposed-or-stored-target-text)
for source-aware exemptions and span semantics.

`matchTerminology({ message, entries })` matches caller-supplied protected or
advisory terms against decoded ICU literals and returns deterministic
longest-first relevance with UTF-8 byte ranges. See
[caller-supplied terminology](https://github.com/sebastian-software/palamedes/blob/main/docs/translation-candidate-patches.md#caller-supplied-terminology).

## Available APIs

- `getNativeInfo()`
- `parsePo(source)`
- `updateCatalogFile(request)`
- `updateCatalogFileAsync(request, taskOptions?)`
- `parseCatalog(request)`
- `listTranslationCandidates(request)`
- `findTranslationReferences(request)`
- `applyTranslationPatches(request)`
- `applyTranslationPatchesAsync(request, taskOptions?)`
- `isTranslationPatchWriteError(error)`
- `auditCatalogs(config, options?)`
- `checkTranslationTargets(request)`
- `matchTerminology(request)`
- `inspectCatalogMachineTranslations(config, options?)`
- `inspectCatalogMachineTranslationsAsync(config, options?, taskOptions?: AsyncTaskOptions)`
- `deriveMessageMetadata(message, context?)`
- `normalizeMessageMetadata(input)`
- `validateMessageMetadata(input)`
- `combineCatalogs(request)`
- `combineCatalogFiles(request)`
- `mergeCatalogsThreeWay(request)`
- `mergeCatalogFilesThreeWay(request)`
- `compileCatalogArtifact(config, resourcePath)`
- `compileCatalogArtifactAsync(config, resourcePath, taskOptions?)`
- `compileCatalogArtifactSelected(config, resourcePath, compiledIds)`
- `compileCatalogArtifactSelectedAsync(config, resourcePath, compiledIds, taskOptions?)`
- `compileCatalogModule(config, resourcePath, options)`
- `compileCatalogModuleAsync(config, resourcePath, options, taskOptions?)`
- `renderCatalogModule(messages)`
- `extractMessagesNative(source, filename, mdxOptions?)`
- `analyzeSourceNative(source, filename, options?)`
- `analyzeMdxNative(source, filename, options?)`
- `extractCatalogMessagesFromFiles(request)`
- `extractCatalogMessagesFromFilesAsync(request, taskOptions?)`
- `transformMacrosNative(source, filename, options?)`

`analyzeMdxNative()` and `transformMacrosNative()` omit authored source-message
metadata by default. Pass `includeSourceMetadata: true` when generated runtime
code must retain it for diagnostics. The v1 `keepSourceFallbacks` name throws a
migration error, as does the removed inverse option `stripMessageField`.

`assertNoRemovedPalamedesOptions(options, names)` throws the shared v2
migration error when an options object still sets one of the named removed
options. The first-party adapters use it so every surface reports the same
message.

`inspectCatalogMachineTranslations()` and its `Async` variant inspect stored
PO/FCL machine claims without rewriting files. They expose Ferrocat
`current`/`stale`/`absent`/`invalid` counters and identity/status details.
Integrity does not verify authorship or translation quality; malformed metadata
may be rejected or discarded before review. See the
[inspection API](https://github.com/sebastian-software/palamedes/blob/main/docs/api/core-node.md#inspect-stored-machine-translation-claims).

Catalog operations use Ferrocat for parsing, updates, audits, ICU authoring
diagnostics, metadata validation, and deterministic combine workflows. That
keeps custom tooling close to the same semantics used by the official CLI and
framework plugins.

`updateCatalogFile()` accepts an optional PO output control through `po`:
`lineBreaks` (`"auto"` or `"off"`). Catalog order is not configurable —
Ferrocat sorts PO and FCL catalogs by message and then context using the CLDR
root order that `Intl.Collator("en-US")` produces. PO options are rejected for
FCL updates.

The wrapper exposes lowercase public format values (`"po"` and `"fcl"`) while
mapping to the native Ferrocat-backed API internally.

`analyzeMdxNative` uses the same FerroMark-backed semantic workflow as native
catalog extraction. It returns extracted messages, structured source-ranged
diagnostics, React or Solid JSX, compiled message IDs, and a source map.

`analyzeSourceNative` is the shared JS, TS, JSX, TSX, and MDX authoring entry
point. It returns extracted messages plus deterministic diagnostics with a
stable code, lowercase severity, filename, exact UTF-8 byte range, one-based
line and Unicode-scalar column, actionable help, and an optional related range.
The recommended `placeholderOnly` rule defaults to `"warning"`; the narrower
`emptyComponentOnly` rule defaults to `"off"`; and the readability-oriented
`preferTransInJsx` suggestion defaults to `"info"`. These rules accept `"off"`,
`"info"`, `"warning"`, or `"error"` through `options.rules`. The JSX rule never
treats `t` as invalid and the initial diagnostic does not auto-fix imports or
unsafe attribute, restricted-element, or non-render rewrites.

The opt-in `pseudoPlural` rule defaults to `"off"`. Pass
`{ sourceLocale: "en", rules: { pseudoPlural: "warning" } }` to diagnose a
single runtime interpolation followed by an English `word(s)` spelling.
Unknown and non-English source locales are skipped. The
[source lint configuration](https://github.com/sebastian-software/palamedes/blob/main/docs/configuration.md#source-lint) defines
the narrow syntax and ignored ambiguous forms; this diagnostic has no autofix.

`compileCatalogModule(config, resourcePath, options)` is the direct module
rendering API used by the first-party Vite, Next, and Remix `.po` loaders. Pass
the artifact config, the resource path, and options such as `locale`, `pseudoLocale`,
and `failOnMissing`. Invalid or unsupported ICU always fails in development and
production; the removed `failOnCompileError` option throws a migration error. The generated module contains one map
of constant strings and executable message functions lowered from Ferrocat's
AST, so valid dynamic messages need neither ICU parsing nor AST interpretation
in the browser.

Use the `Async` variants for file reads, catalog writes, and catalog
compilation on a server or build-tool event loop. They preserve the synchronous
result and error shapes, but schedule one owned operation on Node's shared
libuv worker pool. The first-party Vite and Next loaders await these variants;
the Remix synchronous module hook keeps the compatible synchronous API.

The seven async APIs accept an optional `{ signal }` task-options object. Aborting
the signal rejects work that is still queued for a libuv worker with an
`AbortError`; native work that has already started finishes normally. When
custom tooling starts many independent operations, still limit its own
concurrency instead of creating an unbounded `Promise.all` fan-out. The libuv
pool is shared with other Node filesystem and native work;
`UV_THREADPOOL_SIZE` remains Node's process-level control.

Concurrent `compileCatalogArtifactSelectedAsync()` calls for the same catalog
and configuration are coordinated before they enter the worker pool. The first
call performs an initial native build; callers that arrived while it was
running wait in JavaScript and only enter native code after the cache is warm.
If that initial build fails, waiting callers retry one at a time so cancellation
or a selected-ID compilation error from one caller does not reject another.
Independent catalogs can still compile concurrently.

This build coordination is process-wide. The CommonJS and ESM entry points,
and multiple copies of the package, share one coordinator through a
`globalThis` holder. The synchronous `compileCatalogArtifactSelected()` API
uses ready native cache entries, but if a matching async build is in flight it
compiles its request independently. This can duplicate cold-build work, but it
never waits on an in-flight worker-pool build or parks the Node.js event loop.
Event-loop-sensitive integrations should still use the async API for
concurrent builds.

Async catalog mutations targeting the same resolved file are also serialized
process-wide, including calls across the CommonJS and ESM entry points and
across `updateCatalogFileAsync` and `applyTranslationPatchesAsync`. Mutations
of different files can still run concurrently. Separate Node.js processes and
concurrent synchronous mutations must coordinate access themselves.

`renderCatalogModule(messages)` exposes that same canonical native generator
for compatibility helpers and custom integrations that already have a compiled
message map.

## Related Packages

- [`@palamedes/transform`](https://www.npmjs.com/package/@palamedes/transform)
- [`@palamedes/extractor`](https://www.npmjs.com/package/@palamedes/extractor)
- [`@palamedes/vite-plugin`](https://www.npmjs.com/package/@palamedes/vite-plugin)
- [`@palamedes/next-plugin`](https://www.npmjs.com/package/@palamedes/next-plugin)

<!-- ferramenta-family:start -->

**palamedes** is part of the [Ferramenta](https://ferramenta.dev) family — A family of Rust tools.

Siblings: [ferroni](https://sebastian-software.github.io/ferroni/) — Oniguruma-compatible regex engine · [ferriki](https://github.com/sebastian-software/ferriki) — Shiki-compatible syntax highlighting · [ferromark](https://sebastian-software.github.io/ferromark/) — Markdown to HTML with a secure default and every GFM extension included. · [ferrolex](https://github.com/sebastian-software/ferrolex) — Spell checking for text and code · [ferrocat](https://ferrocat.dev) — Translation catalog engine · [ferrovia](https://github.com/sebastian-software/ferrovia) — SVGO-compatible SVG optimizer · [ferralk](https://github.com/sebastian-software/ferralk) — Glob matching and parallel filesystem walking · [ferrugo](https://github.com/sebastian-software/ferrugo) — PDF previews for untrusted files.
<!-- ferramenta-family:end -->

## License

[![Sebastian Software](https://brand.sebastian-software.com/sebastian-software/logo-software.svg)](https://oss.sebastian-software.com/)

MIT OR Apache-2.0 © 2026 Sebastian Software
