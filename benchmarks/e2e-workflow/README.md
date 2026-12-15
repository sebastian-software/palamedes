# End-to-End Workflow Benchmark

This workspace package benchmarks the full local extraction workflow a team
would run to update catalogs:

- Palamedes: `pmds extract`
- Lingui: `lingui extract`
- React Intl: `formatjs extract`
- fbtee: `fbtee collect` + `fbtee prepare-translations`
- i18next-cli: `i18next-cli extract`
- General Translation: `gtx-cli generate`

The harness generates the same logical source inventory for each tool, renders
it into each tool's idiomatic source shape, resets catalogs before every timed
run, then measures scan, extract, and output writes together. Palamedes, Lingui,
fbtee, i18next-cli, and General Translation update `en` and `de` catalogs. The
React Intl lane uses `@formatjs/cli` to write one aggregated extracted-message
JSON artifact instead; the generated report records that narrower scope
explicitly.

The fbtee lane measures its official two-command local workflow. `fbtee collect`
scans the sources and writes `source_strings.json`; `fbtee
prepare-translations` then merges the `en` and `de` JSON catalogs. Since fbtee 5
the `fbtee` command ships in `@nkzw/fbtee-compiler`, which replaced
`@nkzw/fbtee-cli`; the commands and flags of the lane are unchanged. Since
fbtee 4 the command is a native Rust/Oxc executable behind a small Node
launcher, where reports up to fbtee 3 measured a Babel-based JavaScript CLI.
Each of the two commands therefore pays one Node launcher startup plus the
native process it spawns, and both stay inside the timed boundary.

The Lingui lane runs the default `lingui extract`. Lingui's opt-in experimental
extractor, which gained a native macro transformer in Lingui 6.9, crawls
dependency trees from entry points and is a different workflow; it is not
measured here.

The General Translation lane runs `gtx-cli generate`, General Translation's
path for teams handling their own translations: it extracts and merges catalogs
entirely locally, with no API key and no network access. General Translation's
default workflow (`gtx-cli translate`) sends content to the General Translation
API and is out of scope here. Because General Translation keys catalogs by a
content hash it computes itself, the baseline catalogs for that lane are derived
from a real `gtx-cli generate` run rather than from a reimplementation of its
hashing.

The timed median does not include runtime catalog/artifact compilation, linting,
type-checking, bundling, or the post-run semantic validation. The validation is
there to reject bad results before publishing timings; it is not part of the
measured number.

Run from the repo root:

```bash
pnpm benchmark:e2e-workflow
pnpm benchmark:e2e-workflow:quick
pnpm --filter @palamedes/benchmark-e2e-workflow validate
```

A full run replaces `benchmarks/e2e-workflow/results/latest.*`; a
validation-only run writes no file. Local runs are for development: the
published report comes from the hosted workflow described under
[Published measurement](#published-measurement).

Palamedes is measured from this checkout: the runner asks Cargo for the release
`pmds` executable and for the UI language catalogs of that same build, because a
Palamedes 2 binary cannot start without them and a bare `cargo build` leaves
them in the build script's output directory. Pass `--pmds-bin` together with
`PALAMEDES_UI_CATALOG_DIR` to measure another build. A source build embeds no
update endpoint, so the measured command performs no update check.

Palamedes 2 also keeps a per-user reporting state outside the workspace, and
what `pmds` does on every invocation depends on it. An operator who enabled
usage reporting pays for recording each invocation: on the recording machine
that added about 11 ms to every `pmds extract` in these workspaces. Published
numbers must not depend on the operator's own consent, so the harness gives
`pmds` a fresh, empty state directory (`APP_TRACKING_STATE_DIR`) for each
harness run, as on a new installation where the reporting decision is still
open. Local reports before December 2026 measured Palamedes 1, which had no such
state. Pass `--palamedes-state operator` to measure with your own profile
instead. Every report names the state and the reporting decision it measured.

Every other tool is pinned to an exact version in `package.json`. Raise the pins
to the current releases before recording a report meant for publication, and
read each tool's release notes for changes to its lane. The generated report
records the versions it measured.

The latest checked report is summarized in
[`docs/benchmark-e2e-workflow.md`](../../docs/benchmark-e2e-workflow.md).

The [framework workflow extension](frameworks/README.md) adds Vue, Svelte, and
Solid component sources, Wuchale, and an Intlayer conformance lane.
Run it with `pnpm benchmark:framework-workflow`. It reuses this suite's message
inventory and keeps its own report.

## Published measurement

The repository keeps exactly one current report per suite, and the website reads
only that report: `results/latest.*` for the React comparison and
`results/frameworks/latest.*` for the Vue, Svelte and Solid extension. Earlier
reports are in Git history; no dated copies are kept, and a local run is not
published.

The published reports come from the manual
[Extraction benchmarks workflow](../../.github/workflows/benchmarks.yml). It
runs one job on a standard GitHub-hosted `ubuntu-24.04` runner: build the
release CLI, then measure every comparator of both suites serially on that one
machine. Dependency installation, native compilation, fixture preparation and
correctness checks stay outside the timed commands. Each report names the
runner, its CPU, the workflow run and the measured revision.

```sh
gh workflow run benchmarks.yml --ref main
```

Hosted runners are shared machines, so a run is only published when its samples
agree. The spread of a lane is the range of its samples after dropping the
lowest and highest 15 %, relative to the median; with seven samples that is the
range of the middle five. A lane is steady at 10 % or less. The job fails when
any timed lane, cold or warm, is not steady, and the reports still land in the
run's artifact for inspection. Repeat the run, or raise the sample count with `-f runs=15`,
until it is steady. Do not publish an unsteady run, and do not substitute a
report from another machine: every number a page compares has to come from the
same runner in the same run.

To publish a steady run, download its artifact and let the publish script
replace the checked reports and the numbers the site quotes:

```sh
gh run download RUN_ID --name benchmarks-RUN_ID-ATTEMPT --dir /tmp/benchmarks
node scripts/publish-benchmark-reports.mjs /tmp/benchmarks
pnpm format
node scripts/verify-site-bench-data.mjs
```

The script refuses a run that is unsteady, has fewer than seven timed runs,
came from a modified checkout, or was not measured by the hosted workflow. The
site build repeats those checks on the checked reports.

The absolute times belong to that runner, and so does each exact factor: with
the same tool versions Lingui was 30 times slower than Palamedes on a 20-core
Mac and 93 times slower on the four-CPU runner. The medians and exact factors
therefore stay in the report and the tables, next to the machine's name.
Titles, headlines, descriptions and prose quote the rounded ranges in
`BENCH_FACTOR_RANGES` in `site/app/data/bench.ts`, which hold on every machine
measured so far. The publish script does not rewrite them. The site build
fails when a new report's factor falls outside its range; widen the range by
hand then, and reread the copy that quotes it.

## Regression check

There is no stored time series. To see whether Palamedes got slower, measure
the previous release next to the current revision on the same machine in the
same run:

```sh
gh workflow run benchmarks.yml --ref main -f baseline_ref=palamedes-v2.3.0
```

The `compare-release` job builds both revisions with the release profile and
runs `pmds extract` for them alternately on the three corpora, with catalogs
and caches reset before every run and the written catalogs validated outside
the timer. Its summary lists both medians, the change and the spread; a change
smaller than the spread is reported as within spread. The comparison is an
artifact of that run and is not checked in.

The same comparison runs locally against any other checkout:

```sh
git worktree add ../palamedes-previous palamedes-v2.3.0
node benchmarks/e2e-workflow/src/compare-palamedes.mjs \
  --baseline ../palamedes-previous --baseline-label 2.3.0
```
