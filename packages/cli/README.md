# @palamedes/cli

[![npm version](https://img.shields.io/npm/v/%40palamedes%2Fcli?logo=npm)](https://www.npmjs.com/package/@palamedes/cli)
[![CI](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebastian-software/palamedes/actions/workflows/ci.yml)
[![Sponsored by Sebastian Software](https://img.shields.io/badge/Sponsored%20by-Sebastian%20Software-0f172a.svg)](https://oss.sebastian-software.com/)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-0f172a.svg)](https://github.com/sebastian-software/palamedes#license)

The native Palamedes command-line interface for keeping local catalogs healthy
and hosting explicitly configured binary workflow commands. The npm launcher
only selects the installed platform package; Rust owns all command parsing,
configuration, plugin dispatch, output, and exit codes.

## When To Use This Package

Use `@palamedes/cli` when you want:

- a supported extraction command for Palamedes projects
- a non-mutating catalog drift check for CI
- structured catalog audits in CI
- watch mode during development
- a clean way to update `.po` catalogs in CI, with opt-in `.fcl` storage
- a semantic catalog merge command for Git merge drivers
- explicit third-party workflow commands without wrapping or forking `pmds`

If you are building your own extraction workflow inside your i18n config or custom tooling, look at [`@palamedes/extractor`](https://www.npmjs.com/package/@palamedes/extractor) instead.

## Installation

```bash
pnpm add -D @palamedes/cli
```

Or run it without adding it to your project first:

```bash
pnpm dlx @palamedes/cli extract
```

See [Platform support](https://github.com/sebastian-software/palamedes/blob/main/docs/platform-support.md)
before installing the native CLI. It is the authoritative list of published
targets, Linux libc variants, unsupported Node processes, and recovery steps.

The `pmds` launcher selects the matching optional native package when the
command runs. Installation does not require npm lifecycle scripts, so package
managers may safely disable them for `@palamedes/cli`:

```bash
pnpm install --ignore-scripts
pnpm exec pmds --version
```

Keep optional dependencies enabled. If the matching package or its binary is
missing, `pmds` reports the expected platform package and how to add it
explicitly.

When the platform is known ahead of time — CI images, deployment targets — the
platform package can be installed directly instead. Each platform package
declares its own `pmds` bin, so the native binary runs without any Node
launcher process:

```bash
pnpm add -D @palamedes/cli-linux-x64-musl
pnpm exec pmds --version
```

Native packages include external UI catalogs in `bin/pmds-locales/`. When copying
the executable into another image or installation, copy that directory beside it
as well. English is external too. `PALAMEDES_UI_CATALOG_DIR` can select another
catalog directory; missing or incompatible catalogs fail explicitly. See the
[output-language reference](https://github.com/sebastian-software/palamedes/blob/main/docs/cli.md#output-language).

## Usage

```bash
pnpm exec pmds extract
pnpm exec pmds extract --watch
pnpm exec pmds extract --clean
pnpm exec pmds extract --force-clean
pnpm exec pmds extract --check
pnpm exec pmds extract --check --json
pnpm exec pmds extract --fail-on-empty-catalog
pnpm exec pmds extract --config ./palamedes.yaml
pnpm exec pmds extract --threads 1
pnpm exec pmds extract --no-cache
pnpm exec pmds extract --verbose
pnpm exec pmds lint
pnpm exec pmds lint --json
pnpm exec pmds lint src/view.tsx src/actions.ts --json --fail-on warning
pnpm exec pmds lint --fail-on warning
pnpm exec pmds lint --threads 1
pnpm exec pmds lint --no-cache
pnpm exec pmds audit
pnpm exec pmds audit --json
pnpm exec pmds audit --fail-on warning
pnpm exec pmds audit --fail-on info
pnpm exec pmds report
pnpm exec pmds report --locale de,fr --fail-if-below 95
pnpm exec pmds report --json
pnpm exec pmds catalog merge --output src/locales/de.po src/locales/de.po other.po
pnpm exec pmds catalog convert src/locales/de.po --to fcl --output src/locales/de.fcl
```

`pmds audit` reports missing translations, extra catalog entries, obsolete
messages, fuzzy review markers, and ICU compatibility issues through the same `ferrocat`
catalog engine that powers Palamedes builds.
Use `--fail-on info` when informational findings such as `catalog.fuzzy_flag`
must fail CI; the default continues to fail only on errors.

`pmds lint` is non-mutating and checks Palamedes authoring across the same
configured sources as extraction. It supports stable human and JSON output,
configured rule levels, code-specific line suppressions, and CI thresholds.
Explicit file arguments replace discovery and resolve relative to the invocation
directory. They bypass catalog include/exclude patterns while retaining project
lint policy. Pass literal files, not directories or quoted globs. Missing,
unreadable, or unsupported inputs appear in `failedFiles` and exit with code
`4`. Targeted runs preserve cache entries for other project files. Omit file
arguments for the full configured source check before handoff or in CI.

Lint source analysis uses the same bounded parallel worker policy as
extraction; `--threads` overrides `extract-threads` and `1` runs it serially.

`pmds extract --check` projects configured PO and FCL catalogs through the
same extraction and serialization path without changing catalog files or
creating missing catalog directories. Add `--json` for deterministic CI
output. The extraction cache may still be updated unless `--no-cache` is
present.

Add `--fail-on-empty-catalog` when a source-discovery mismatch must fail CI
instead of projecting an empty catalog. If any configured catalog matches no
source files, the command exits with code `1` before writing or marking any
catalog entry obsolete. Without the flag, extraction keeps its warning-only
behavior. `--check --json` reports the guarded failure as status `error`; watch
mode reports the failed cycle, keeps catalogs unchanged, and continues watching.

```bash
pnpm exec pmds extract --check --json --fail-on-empty-catalog
```

## Exit codes

CI can distinguish a completed policy verdict from a command that could not
run:

| Code | Meaning                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------- |
| `0`  | The command completed and its configured policy passed.                                              |
| `1`  | Configuration, I/O, serialization, or another operational failure prevented completion.              |
| `2`  | Invalid command-line usage rejected by Clap.                                                         |
| `3`  | `extract --check` completed and found catalog drift.                                                 |
| `4`  | `lint` completed and its `--fail-on` policy failed, or source analysis failed for one or more files. |
| `5`  | `audit` completed and its `--fail-on` policy failed.                                                 |
| `6`  | `report` completed and one or more locales were below `--fail-if-below`.                             |

`pmds catalog convert` preserves translator comments, obsolete state, and
review markers such as `fuzzy` when converting PO catalogs to FCL.

`--threads <COUNT>` sets the worker threads for the parallel extraction pass,
overriding `extract-threads` in the config; it defaults to `4` and `1` runs
serial. `--no-cache` on `extract` or `lint` ignores and does not write their
shared source-analysis cache in `.palamedes/` — use it for a cold run; the cache
is on by default.

For local performance checks, set `PALAMEDES_TIMING_JSON=1` on `pmds extract`.
The command prints a machine-readable timing line with total, glob, extract,
and catalog-write timings.

See [Catalog formats](https://github.com/sebastian-software/palamedes/blob/main/docs/catalog-formats.md)
for when to keep PO storage and when to opt into FCL.

### Binary CLI Plugins

Plugins are loaded only when they are explicitly declared and a non-built-in
namespace is invoked:

```yaml
plugins:
  - ["@acme/palamedes-workflows", { policy: strict }]
```

```bash
pnpm exec pmds acme sync
pnpm exec pmds acme sync --json
pnpm exec pmds acme sync --config ./palamedes.yaml
```

A plugin package points at a native executable:

```json
{
  "name": "@acme/palamedes-workflows-darwin-arm64",
  "os": ["darwin"],
  "cpu": ["arm64"],
  "palamedes": { "pluginBinary": "./bin/palamedes-workflows" }
}
```

The executable answers the versioned JSON-lines protocol on stdin/stdout. The
Rust [`palamedes-plugin`](https://github.com/sebastian-software/palamedes/tree/main/crates/palamedes-plugin)
crate provides the supported SDK for command registration, resolved config,
catalog discovery, structured diagnostics, results, and built-in command
execution. A configured plugin has the same local permissions as a build tool,
so review and pin plugin dependencies.

Validated plugin manifests are cached under `.palamedes` by canonical binary
path, file metadata, and content digest. A changed binary, host version, or
protocol version is described again; cache read/write failures are non-fatal.
For a plugin whose unchanged entry executable delegates to other files, pass
`--refresh-plugin-manifests` once to describe all configured plugins again and
replace the cached manifests.

See the [binary plugin protocol](https://github.com/sebastian-software/palamedes/blob/main/docs/api/cli-binary-plugin.md)
for packaging, output envelopes, exit codes, and collision rules.

### Completeness Report

`pmds report` prints a per-locale translation-management view:

```text
Locale  Translated  Missing  Complete
de      483/520     37       92.9%
fr      510/520     10       98.1%
```

By default, it reports configured target locales and skips the source locale
and pseudo-locale. Use `--locale de,fr` to select locales, `--json` for bots
and dashboards, and `--fail-if-below 95` to make CI fail when any reported
locale is below the threshold.

### Catalog Merge

`pmds catalog merge` combines two current catalog files. Supplying `--base`
activates a true ancestor/ours/theirs merge: deletions are preserved, a
one-sided deletion beats an unchanged opposite side, and modify/delete cases
follow `--conflict-strategy`. New entries from either side remain in the
result. PO and FCL both identify entries by source message plus optional
gettext context.

```bash
pnpm exec pmds catalog merge ours.po theirs.po --base base.po --output merged.po
pnpm exec pmds catalog merge ours.fcl theirs.fcl --base base.fcl --output merged.fcl
```

`--format` can be omitted when all input and output extensions are supported
and match. `.po` maps to `po`; `.fcl` maps to `fcl`. Supply `--format` only
to explicitly override that inference.

For Git merge-driver usage:

```gitattributes
*.po merge=palamedes-catalog
*.fcl merge=palamedes-catalog
```

```bash
git config merge.palamedes-catalog.driver \
  'pmds catalog merge-driver %O %A %B %A --path %P --conflict-strategy=use-first'
```

Git's temporary paths may be extensionless, so `--path %P` supplies the
logical catalog path and lets this one driver infer PO or FCL. Add
`--format=po` or `--format=fcl` only to explicitly override that inference.

Git runs the driver at the worktree root, and config discovery searches upward
from there. `--path` does not discover an app config. For a monorepo with
`apps/web/palamedes.yaml`, use an app-specific driver:

```gitattributes
apps/web/locales/**/*.po merge=palamedes-web
apps/web/locales/**/*.fcl merge=palamedes-web
```

```bash
git config merge.palamedes-web.driver \
  'pmds catalog merge-driver %O %A %B %A --path %P --config apps/web/palamedes.yaml --conflict-strategy=use-first'
```

Place the app patterns after any generic patterns in the root `.gitattributes`.
Register a separate driver and config path for each app. Relative `--config`
paths start at the worktree root; catalog patterns stay relative to the config
directory. An absolute `--config` path can select settings from a trusted
checkout for automation.

Without a discoverable config, the merge still succeeds with default PO
formatting and a note on stderr. This can rewrap messages configured with
`po.line-breaks: "off"`. An explicit missing or invalid `--config` fails without
changing the output file.

`--source-locale` is optional. The command uses an explicit value first, then
the configured Palamedes config when available, then `en`.

`merge-driver` maps Git's roles explicitly. In a normal merge, `%A` is ours.
During a rebase Git reverses the logical branch roles, so the command detects
the rebase and makes `%B` logical ours. Therefore `use-first` always favors the
branch being merged or rebased. `use-last` favors the incoming or upstream
side, while `error` rejects translation and modify/delete conflicts without
changing `%A`. A resolved modify/delete conflict emits the stable Ferrocat
diagnostic code `combine.modify_delete_resolved` through the Core API.

## Configuration

`@palamedes/cli` uses `palamedes.yaml` by default. It also supports
`palamedes.yml`, `palamedes.json`, and `palamedes.toml`.
JavaScript and TypeScript files are not CLI configuration.

```yaml
locales: [en, de]
source-locale: en
source-reference-root: git
reference-scopes: false
catalogs:
  - path: src/locales/{locale}
    include: [src]
```

`source-reference-root` controls catalog references written by `pmds extract`.
The default is `"git"`, so monorepo references are emitted relative to the
nearest Git repository root. Use `"lingui"` or `"config"` to keep references
relative to the config directory, matching Lingui's default behavior.
`reference-scopes` defaults to `true`; set it to `false` to skip scope
extraction and emit file-only PO `#:` and FCL `r=` references.

## Network and Privacy

Release builds run an advisory update check before ordinary commands, only
when stderr is an interactive terminal outside CI. It is a plain GET with no
installation ID, project hash, installed version, or platform; failures are
silent, and stdout, JSON output, and exit codes never change. Any of
`DO_NOT_TRACK=1`, `PALAMEDES_UPDATE_CHECK=0`, `--offline`, or
`PALAMEDES_OFFLINE=1` turns it off.

Usage reporting is off until you opt in. `pmds telemetry enable` shows the full
notice, `pmds telemetry enable --accept telemetry-v1` gives consent, and
`pmds telemetry disable` stops reporting and discards unsent data. The npm
launcher itself never reports anything.

See [advisory update checks](https://github.com/sebastian-software/palamedes/blob/main/docs/cli.md#advisory-update-checks)
and [optional CLI usage reporting](https://github.com/sebastian-software/palamedes/blob/main/docs/telemetry.md)
for the details.

## Related Packages

- [`@palamedes/extractor`](https://www.npmjs.com/package/@palamedes/extractor) for low-level extraction
- [`@palamedes/vite-plugin`](https://www.npmjs.com/package/@palamedes/vite-plugin) for Vite integration
- [`@palamedes/next-plugin`](https://www.npmjs.com/package/@palamedes/next-plugin) for Next.js integration
- [`@palamedes/runtime`](https://www.npmjs.com/package/@palamedes/runtime) for runtime wiring

<!-- ferramenta-family:start -->

**palamedes** is part of the [Ferramenta](https://ferramenta.dev) family — A family of Rust tools.

Siblings: [ferroni](https://sebastian-software.github.io/ferroni/) — Oniguruma-compatible regex engine · [ferriki](https://github.com/sebastian-software/ferriki) — Shiki-compatible syntax highlighting · [ferromark](https://sebastian-software.github.io/ferromark/) — Markdown to HTML with a secure default and every GFM extension included. · [ferrolex](https://github.com/sebastian-software/ferrolex) — Spell checking for text and code · [ferrocat](https://ferrocat.dev) — Translation catalog engine · [ferrovia](https://github.com/sebastian-software/ferrovia) — SVGO-compatible SVG optimizer · [ferralk](https://github.com/sebastian-software/ferralk) — Glob matching and parallel filesystem walking · [ferrugo](https://github.com/sebastian-software/ferrugo) — PDF previews for untrusted files.
<!-- ferramenta-family:end -->

## License

[![Sebastian Software](https://brand.sebastian-software.com/sebastian-software/logo-software.svg)](https://oss.sebastian-software.com/)

MIT OR Apache-2.0 © 2026 Sebastian Software
