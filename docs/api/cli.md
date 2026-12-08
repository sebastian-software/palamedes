# `@palamedes/cli`

`@palamedes/cli` publishes the `pmds` command. A minimal npm launcher selects
the packaged native executable; Rust owns built-ins and explicit binary plugin
commands.

## Commands

- `pmds extract` (`--check` verifies catalog drift without rewriting files)
- `pmds lint`
- `pmds audit`
- `pmds report`
- `pmds catalog merge`
- `pmds catalog merge-driver`
- `pmds catalog convert`
- `pmds catalog compile`
- `pmds version`
- `pmds telemetry` (optional usage reporting, off until you opt in)

See the [CLI reference](../cli.md) for flags and examples.

Release builds enable update checks by default in CI. A silent background
worker handles the request. Outside CI, checks run with an interactive stderr
terminal or with `PALAMEDES_UPDATE_CHECK=1`. With a supporting SDK and service
statistics enabled, the GET User-Agent can supply bounded version, platform,
CI, and Node.js fields for aggregate counts. Stdout, JSON output, and exit
status are unaffected. `--no-update-check`, `DO_NOT_TRACK=1`,
`PALAMEDES_UPDATE_CHECK=0`, `--offline`, and `PALAMEDES_OFFLINE=1` turn off the
check. `pmds telemetry disable` excludes version requests from service statistics. See
[advisory update checks](../cli.md#advisory-update-checks) and
[optional CLI usage reporting](../telemetry.md).

## Plugins

CLI plugins are native executables using binary plugin protocol version 1 over
newline-delimited JSON. See the [binary plugin protocol](./cli-binary-plugin.md).
For lower-level custom JavaScript tooling, use `@palamedes/core-node` directly.
