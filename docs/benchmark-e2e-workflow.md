# End-to-End Extraction Workflow Benchmark

This benchmark measures the local extraction workflow a team would actually
run after source changes:

- Palamedes: `pmds extract`
- Lingui: `lingui extract`
- React Intl: `formatjs extract`
- fbtee: `fbtee collect` + `fbtee prepare-translations`
- i18next-cli: `i18next-cli extract`
- General Translation: `gtx-cli generate`

It is separate from the Lingui v6 hot-path benchmark. This harness
includes source scanning, extraction, and output writes in one timed workflow.
Palamedes, Lingui, fbtee, i18next-cli, and General Translation also update
existing `en` and `de` catalogs. The React Intl lane instead uses
`@formatjs/cli` to write one aggregated extracted-message JSON artifact; it
does not provide a locale-catalog merge in this command, so its narrower scope
is called out throughout the report.

## What This Benchmark Times

The reported medians time each tool's documented local workflow:

- Palamedes: `pmds extract --config palamedes.yaml`
- Lingui: `lingui extract --config lingui.config.mjs`
- React Intl: `formatjs extract "src/generated/**/*.{ts,tsx}" --out-file src/locales/extracted.json --id-interpolation-pattern "[sha512:contenthash:base64:6]"`
- fbtee: `fbtee collect --src src/generated --out source_strings.json --include-default-strings=false --disable-babel-config` followed by `fbtee prepare-translations --source-strings source_strings.json --output-dir src/locales --locales en de`
- i18next-cli: `i18next-cli extract --config i18next.config.mjs --sync-all --trust-derived --quiet`
- General Translation: `gtx-cli generate --quiet`

That means the measured time includes:

| Area                                        | Included in the timed median? | Notes                                                                                                                                                                                                                             |
| ------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source file discovery                       | Yes                           | Each tool scans the generated source tree through its own normal config.                                                                                                                                                          |
| Source parsing / code inspection            | Yes                           | This is the parser work needed to find messages. It is not a separate type-check or lint pass.                                                                                                                                    |
| Message extraction                          | Yes                           | The command has to read the authored source syntax and produce the current message set.                                                                                                                                           |
| Catalog update / merge                      | Except React Intl             | Existing catalogs start with unchanged, changed, and removed messages; the source tree also contains new messages. React Intl's extraction workflow overwrites one extracted-message artifact instead of merging locale catalogs. |
| Catalog file writes                         | Yes                           | Five tools write updated `en` and `de` catalogs. React Intl's extraction workflow writes one aggregated JSON artifact with content-hash IDs.                                                                                      |
| Semantic result validation                  | No                            | The harness checks the written catalogs after the command so bad extraction cannot publish timings, but that check is outside the measured median.                                                                                |
| Runtime catalog/artifact compile            | No                            | Compiling catalogs into runtime artifacts is a separate benchmark surface.                                                                                                                                                        |
| Type-checking, linting, bundling, app build | No                            | This benchmark is about catalog extraction/update workflows, not app validation.                                                                                                                                                  |

For Palamedes, the JSON report also includes the `PALAMEDES_TIMING_JSON=1`
breakdown from inside `pmds extract` (`glob`, `extract`, and `write`). The
headline median still uses the outer process timing so CLI startup and normal
command overhead remain part of the workflow measurement.

## Commands

The [framework workflow extension](../benchmarks/e2e-workflow/frameworks/README.md)
uses the same deterministic inventory with Vue SFCs, Svelte components, and Solid
TSX. It adds framework-specific Lingui/i18next extractors, Wuchale,
and an Intlayer conformance check:

```sh
pnpm benchmark:framework-workflow
pnpm benchmark:framework-workflow:quick
```

Its [report](../benchmarks/e2e-workflow/results/frameworks/latest.md) is measured
in the same workflow run as the React result below. The website's [framework tables](https://palamedes.dev/proof#framework-benchmarks)
show all three corpus sizes and their medians. The homepage chart lets
readers select a framework and uses that report's own environment and command.
The framework views use different corpora and do not establish a cross-framework ranking.
Wuchale's CLI also transforms and compiles, so its
whole-command times are labeled as a broader scope. Candidates that lose
translations or fail the catalog inventory check receive a diagnostic receipt
instead of a timing. The extension records actual source sizes and validates
both catalogs and translation preservation after every sample.

The pinned Intlayer 9.7.0 JSON configuration retains removed entries and loses
unchanged interpolated translations in this fixture, so it has no published
timing. A separate untimed TypeScript/JSON countercheck in all three frameworks
shows that TypeScript preserves those translations, while both formats retain
removed entries. The proof page links the format-specific receipts. These
observations apply to the recorded version and configurations.

The site build validates the framework report's samples and semantic receipts
before generating a compact display payload. Raw timings, source hashes, and
local executable paths remain in the checked report, outside the browser bundle.

Build the release `pmds` binary and run the full default benchmark:

```bash
pnpm benchmark:e2e-workflow
```

For a smaller sample:

```bash
pnpm benchmark:e2e-workflow:quick
```

For semantic validation only:

```bash
pnpm --filter @palamedes/benchmark-e2e-workflow validate
```

A full run replaces the one current report:

- `benchmarks/e2e-workflow/results/latest.json`
- `benchmarks/e2e-workflow/results/latest.md`

No dated copies are kept; earlier reports are in Git history.

## Methodology

The harness generates a deterministic logical source inventory and renders it
into each tool's idiomatic source shape. Before every warmup and measured run,
catalogs are reset to a baseline containing unchanged, changed, and removed
messages. The source tree also contains new messages.

Palamedes 2 keeps a per-user reporting state outside the workspace. An operator
who enabled usage reporting pays a fixed cost on every `pmds` invocation, so the
harness gives `pmds` a fresh, empty state directory for each harness run, as on
a new installation. The report names the state it measured;
`--palamedes-state operator` measures the operator's own profile instead.

After each tool runs, the harness normalizes active catalog messages and checks
them against the generated current inventory. The benchmark does not assume
that every parser extracted the same result just because the command exited
successfully.

The i18next-cli corpus uses natural-language keys so active
messages can be compared directly. Teams using key-only i18next architectures
may see different catalog shapes and timings. React Intl source uses
`defineMessages` and `FormattedMessage`; validation compares the extracted
`defaultMessage` values rather than treating its generated content-hash IDs as
message semantics.

General Translation source uses `useGT()` strings and `<T>` components. Its
catalogs are keyed by a content hash the CLI computes itself, so validation maps
the target catalog's keys back through the source catalog instead of reading the
keys as message text. Two General Translation specifics are worth knowing when
reading its median: new entries are seeded with the source text rather than left
empty, and removed entries are dropped immediately instead of being marked
obsolete, so General Translation does slightly less bookkeeping than the PO
lanes. The harness additionally asserts that the run preserved every existing
translation — if General Translation's hashing ever changed shape, the merge
would silently reseed each entry and the lane would stop doing the catalog work
it is timed for.

fbtee source uses idiomatic `fbs()` calls plus a checked `<fbt>` JSX message.
Its official local update path has two CLI commands: `collect` creates the
hash-keyed source inventory, then `prepare-translations` merges the existing
locale records. Validation maps those hash keys through `source_strings.json`,
compares the active source messages with the shared inventory, and separately
asserts that existing German translations survived the merge.

## Reading The React Intl Row

The React Intl lane does less work than every other lane in the table.
`formatjs extract` scans sources and writes one aggregated extracted-message
artifact; it never reads an existing catalog, never merges, and never writes a
per-locale file. Its median therefore answers a narrower question than the five
catalog-update medians next to it and must not be read as a catalog-update
number.

It stays in the matrix because React Intl is one of the most widely used React
i18n libraries, and dropping the second-largest tool in the field while keeping
smaller ones would say more about lane selection than about performance. The
honest handling is to keep the row and label its scope, which is what the
generated report does on every run.

## Reading The fbtee Row

The fbtee row is a full two-catalog update lane, but its workflow shape differs
from the single-command lanes. The timed boundary includes both documented CLI
commands and therefore two command startups. Since fbtee 4 each one is a small
Node launcher that spawns fbtee's native Rust/Oxc executable; reports recorded
against fbtee 3 measured its earlier Babel-based JavaScript CLI. The boundary
also includes the intermediate `source_strings.json` write and read.

The resulting work is close enough to compare as an end-to-end developer
workflow: scan authored sources, extract the current message set, merge existing
`en` and `de` translations, and write the updated catalogs. It is not internally
identical. fbtee uses hash-keyed JSON rather than PO and drops removed entries
instead of retaining obsolete catalog history. The row therefore supports a
scoped workflow comparison, not a universal claim about either implementation.

## Tools Not In The Matrix

- **next-intl `useExtracted`** remains a stretch comparison. Extraction is
  integrated into a Next.js Turbopack/Webpack build rather than exposed as an
  equivalent standalone CLI workflow, and the API is still experimental.
  Including it would mix bundler overhead into only one row.
- **Paraglide JS** has no source-extraction command. Messages live in the
  inlang project and its comparable local step is compile-time code generation,
  which belongs to a compile benchmark.
- **Vue I18n** has no first-party extraction CLI to time; discovery is commonly
  handled by editor tooling such as i18n Ally.
- **Tolgee** has no local command that produces catalogs. Its CLI extracts
  locally only through `tolgee extract print` and `tolgee extract check`, which
  report to the console and write no files; catalogs reach the repository via
  `tolgee pull`, which downloads an export from the Tolgee platform and needs an
  API key. Timing a console dump against catalog-update commands would compare
  even less than the React Intl row does.

## Cold And Warm

The report has two lanes per profile, and they answer different questions.

**Cold** clears every tool cache along with the catalogs before each run. It is
the like-for-like comparison — the same work for every tool — and the only lane
that feeds the speedup table. Both cold medians and Palamedes warm medians feed
`site/app/data/bench.ts` and the corresponding figures quoted on the website.

**Warm** keeps tool caches, resets the catalogs, and touches a few source files
to model an edit before each run. It answers "what does the next run cost?",
which is what a developer actually experiences. It is not a like-for-like
comparison: Palamedes reuses its extraction cache
([ADR-022](../adr/022-extraction-cache.md)), while the other tools have no
comparable local cache and re-extract in full, so their warm and cold numbers
are the same by design. Those numbers are deliberately kept out of every
speedup ratio.

The cold reset is a correctness requirement, not a detail. The corpus is
generated once per profile and never changes, so a cache surviving between runs
would be hit by every run after the first and the cold medians would silently
become warm ones.

## Latest Checked Run

The checked result is one run on one machine, not a claim about the current
checkout. It is measured by the manual
[Extraction benchmarks workflow](https://github.com/sebastian-software/palamedes/blob/main/.github/workflows/benchmarks.yml) on a
GitHub-hosted `ubuntu-24.04` runner, where every tool runs serially in the same
job. Its generated report is the single source for the timestamp, runner, tool
versions, corpus shape, samples, medians, and speedup ratios:

- [`benchmarks/e2e-workflow/results/latest.md`](../benchmarks/e2e-workflow/results/latest.md)
- [`benchmarks/e2e-workflow/results/latest.json`](../benchmarks/e2e-workflow/results/latest.json)

Start the workflow again after releases or material benchmark changes, then
publish its artifact as the
[harness README](../benchmarks/e2e-workflow/README.md#published-measurement)
describes. A run is published only when the samples of every timed lane agree;
the report lists the spread next to each median. `pnpm benchmark:e2e-workflow`
runs the same harness locally for development and is not a source for the
published numbers.

The medians and exact factors belong to the machine the report names. With the
same tool versions, Lingui was 30 times slower than Palamedes on a 20-core Mac
and 93 times slower on the four-CPU runner. Pages therefore show exact values
only in tables beside the machine's name; titles and prose quote rounded ranges
that held on both machines, and the site build checks the current report
against them.

The repository keeps no benchmark history. To check for a regression, the same
workflow measures the previous Palamedes release next to the current revision
on one runner in one run; see
[Regression check](../benchmarks/e2e-workflow/README.md#regression-check).

## Reading The Numbers

These are CLI workflow timings from one hosted runner, not universal
cross-machine claims. The comparison between tools is the signal; your hardware
will give other absolute times. They are useful because the corpus, semantic
validation, raw samples, and generated report are checked in and reproducible.

Use the checked report when quoting numbers.

The Palamedes timing breakdown in the JSON comes from `PALAMEDES_TIMING_JSON=1`
on `pmds extract`; the end-to-end median still uses the outer process timing so
CLI startup and catalog writes stay inside the measured workflow.
