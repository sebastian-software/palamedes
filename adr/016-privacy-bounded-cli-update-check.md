# ADR-016: Independent Update Checks and Opt-In CLI Usage Reporting

**Status:** Accepted

**Last updated:** 2026-12-15

Palamedes v2 uses the shared Rust `app-tracking` client and service. Version
checks remain independent of optional usage reporting. The native `pmds`
entry point owns both calls; the npm launcher, Node/Rust APIs, framework
plugins, and application runtimes do not report automatically.

## Decision

- Release builds validate and embed the owned app-tracking version route.
  Ordinary source builds without that configuration make no network calls.
  Updates use the existing oss-metrics release snapshot through the service,
  accept only eligible GitHub releases at least one hour old, and send no
  installation ID, project hash, or usage payload. With service statistics
  enabled and a supporting SDK, the User-Agent can supply bounded release,
  OS, CI, and npm launcher Node.js categories for aggregate request counts.
- Usage reporting is off until an explicit decision after disclosure.
  `pmds telemetry enable` displays the notice without granting consent;
  `--accept telemetry-v1` records the affirmative decision. Existing
  version-service reporting is never imported as consent.
- Count one successfully parsed native command entering execution, regardless
  of its eventual exit status. Use a reviewed fixed command catalog; catalog
  operations have distinct categories. Help/version, telemetry controls,
  automatic Git merge-driver execution, and watch rebuilds are excluded.
  External plugins use a single `plugin` category without their names.
- Reports contain UTC day, tool/version, category, count, a tool/profile-scoped
  installation ID, consent metadata, local/CI scope, and an optional SHA-256
  project identifier from the normalized repository URL. Equivalent clones
  share the project hash across tools. Hashes are guessable and pseudonymous,
  not an anonymity guarantee. Arguments, content, paths, raw repository URLs,
  plugin names, and user/machine names are excluded.
- The shared client owns private state, bounded durable batches, retries,
  concurrent-process coordination, withdrawal, deletion, and expiry. `status`
  and `preview` send nothing. Disabling clears unsent reports; deletion stays
  visibly pending until the service acknowledges it. Lost credentials cannot
  authenticate remote deletion.
- `DO_NOT_TRACK=1` vetoes telemetry and updates. `--no-update-check` and
  `PALAMEDES_UPDATE_CHECK=0` control only updates. `pmds telemetry disable`
  and the telemetry environment vetoes suppress usage reporting and update
  statistics. Offline settings prevent networking, including deletion, but
  explicitly consented local counts can
  accumulate within the client's limits. CI needs separate informed opt-in
  and a private state directory unique to the job/run.
- In standard mode, a due update GET for a configured checkout can carry
  one pseudonymous SHA-256 hash of the normalized Git origin and OS machine
  ID. Both reporting generations must be undecided and the service statistics
  veto must allow the check before project or device lookup. The private
  dashboard counts distinct pairs in a 30-day window. Detailed usage reports
  remain on their opt-in path with separate reporting and project identities.
- Ordinary failures remain silent and advisory. Run invocation accounting and
  offer any update notice before command execution, so watch interruption does
  not bypass invocation accounting or advisory delivery. Watch rebuilds do not
  re-enter this lifecycle. Automatic updates use a short-lived, silent worker
  with a separate cache in CI. The command never waits for the update worker.
  Outside CI, updates require an interactive stderr terminal or an explicit
  update enable setting. Existing offline and do-not-track vetoes always win. No lossless counting is promised for a
  process killed before its local write or for state/queue failures.
  Persist telemetry locally and
  send one due operation in a short-lived background copy of the same binary;
  the command does not wait for network delivery. Its reserved worker entry
  runs before normal parsing, locale/config/plugin setup, update checks, and
  counting. It rechecks current policy and private state before sending.
  There is no permanent daemon or postinstall reporting. Updates retain their
  independent 200-ms network deadline. Local state, discovery, spawning, and
  scheduling add overhead; existing stdout/JSON and exit codes remain authoritative.
  Flush/deletion return pending status until a worker acknowledgement. Queues,
  retry suppression, offline/withdrawal rules, and generation-safe ACKs remain
  shared-client responsibilities.

## Context

The v2 CLI needs to distinguish usage of its own tools while keeping updates
available without usage consent. The earlier update-check protocol had no
stable installation or repository identity and could not answer those questions.
A separate opted-in reporting lifecycle supports those measurements without
making an ordinary update check a consent decision.

Accounting and advisory delivery cannot depend on a long-running command
returning. CI checks make release demand visible for automation environments
that rarely opt in to detailed reporting. They run in a silent worker so
waiting for a version response does not delay projects. Separating the CI
cache preserves notices when the same machine is used interactively.

## Consequences

A shared client avoids separate implementations of consent, persistence, and
update delivery in each CLI. Separate installation IDs and repository hashes support detailed project and
command-distribution statistics under explicit consent with withdrawal and
deletion controls. The update service records only the combined pseudonymous
pair and UTC day for its distinct-pair statistic. Opt-in reports do
not measure people, all installations, or total adoption; resets, lost state,
late/dropped batches, shared profiles, and fabricated clients affect coverage.

The previous version-service protocol combined update checks with coarse
request analytics. Existing published binaries keep that protocol; migrated
v2 invocations use only app-tracking. Retiring the old service is a separate
decision. A shared token or self-reported binary hash cannot prove authentic
usage; additional challenges remain deferred.

Production telemetry activation belongs to app-tracking operations, including
provider/privacy settings, request limits, retention, and a verified deployed
revision. Consumer code and synthetic tests alone do not certify that service.
The [CLI reference](../docs/cli.md#advisory-update-checks),
[telemetry guide](../docs/telemetry.md), and
[shared contract](https://github.com/sebastian-software/app-tracking/blob/main/docs/telemetry-api.md)
own exact controls, wire values, and delivery evidence.

## Change history

- 2026-12-15: Delegate stream choice, cached project-hash discovery, and
  counting storage to `app-tracking` `0.12.0` (#1587). Durable authority
  (`state.json`: consent, identity, credentials, batches, `generation`,
  `queue_epoch`) stays on the synced atomic write path; open invocation counts
  live in a separate unsynced `queue.json` bound to `generation` and
  `queue_epoch`, avoiding per-run disk cache flushes and periodic fold pauses
  while keeping deletion credentials untouched on the hot path and preventing
  double counting across recovery. Project identity hashes are cached per
  profile in a private `stat`-validated `project-cache.json` keyed by salted
  path hashes (never raw URLs or paths), falling back to a single `git config`
  call on cache misses on all platforms. `pmds` reuses the observed status from
  invocation recording for update checks and reminders instead of reopening
  state files.
- 2026-12-08: Enable update checks in CI by default using a silent background
  worker. Preserve runner cleanup and the existing update opt-outs.
- 2026-12-08: Offer the SDK's ordinary unified reporting reminder after selected
  successful, interactive commands. Preserve existing legacy choices and skip
  unattended, machine-readable, and offline runs. The SDK owns the deferral
  schedule and saves affirmative choices for future invocations.
- 2026-10-27: Run the invocation lifecycle before commands; make automatic updates
  interactive and local, with explicit CI/noninteractive opt-in.
- 2026-10-26: Move telemetry networking out of the command process after live
  registration attempts could not be acknowledged within the former 200-ms
  deadline. Adopt the shared bounded background worker; keep updates independent.

### Additional-permission rollout (2026-10-28)

The existing legacy grant remains unchanged. The additional `telemetry usage`
settings select the unified SDK only after a fresh expanded-field grant, stop
legacy collection, and preserve its authenticated inspection/deletion controls.
One invocation selects one stream. Top-level withdrawal and deletion cover both.

Monthly history, public publication, and local cross-tool linking require separate
revisioned choices and pending acknowledgement. Public totals use an independently
screened permitted population; private history is never republished implicitly.
History withdrawal also revokes publication. Linking remains independent and cannot
run in CI. Unlink/shared reset and ordinary deletion remain distinct. The shared
library owns all three disclosures, choice persistence, exact acknowledgements,
and future-only eligibility. Explicit settings commands own all three additional
choices and their synchronization. Dalo and
Ferriki adoption remains outside this rollout.
