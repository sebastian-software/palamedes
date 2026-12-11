import assert from "node:assert/strict";
import path from "node:path";

/*
 * A Palamedes 2 release binary loads its own UI language catalogs at startup.
 * A bare `cargo build` leaves them in the build script's OUT_DIR, so the
 * harnesses read both locations from `cargo build --message-format=json`.
 * Builds without a build-script catalog directory (Palamedes 1) report only
 * the executable.
 */
export function cliArtifacts(stdout) {
  const messages = stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));
  const artifact = messages.find(
    (m) => m.reason === "compiler-artifact" && m.target?.name === "pmds" && m.executable,
  );
  assert.ok(artifact?.executable, "Cargo must report the CLI executable");
  const build = messages.find(
    (m) => m.reason === "build-script-executed" && m.package_id === artifact.package_id,
  );
  return {
    binary: artifact.executable,
    catalogDirectory: build?.out_dir ? path.join(build.out_dir, "catalogs") : null,
  };
}

export const CLI_BUILD_ARGS = [
  "build",
  "--release",
  "--locked",
  "-p",
  "palamedes-cli",
  "--message-format=json",
];
