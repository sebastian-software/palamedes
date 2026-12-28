import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  generateCliReleaseMetadata,
  parseReleaseVersionFromTag,
  renderHomebrewFormula,
} from "./generate-homebrew-formula.mjs";
import { CLI_ARCHIVE_TARGETS } from "./package-cli-release-archive.mjs";

describe("generate-homebrew-formula", () => {
  it("accepts only stable palamedes-vX.Y.Z tags", () => {
    assert.equal(parseReleaseVersionFromTag("palamedes-v2.6.0"), "2.6.0");
    assert.throws(() => parseReleaseVersionFromTag("v2.6.0"));
    assert.throws(() => parseReleaseVersionFromTag("palamedes-v2.6.0-rc.1"));
  });

  it("generates palamedes.rb and SHA256SUMS for all six CLI archives", () => {
    const workDir = mkdtempSync(join(tmpdir(), "palamedes-formula-test-"));
    try {
      for (const spec of Object.values(CLI_ARCHIVE_TARGETS)) {
        writeFileSync(join(workDir, spec.archiveName), `fixture-${spec.target}\n`, "utf8");
      }

      const { formulaPath, checksumsPath, checksums } = generateCliReleaseMetadata({
        dir: workDir,
        tag: "palamedes-v2.6.0",
      });

      const formula = readFileSync(formulaPath, "utf8");
      assert.match(formula, /^class Palamedes < Formula/u);
      assert.ok(formula.includes('version "2.6.0"'));
      assert.ok(formula.includes('license any_of: ["MIT", "Apache-2.0"]'));
      assert.ok(formula.includes("depends_on arch: :arm64"));
      assert.ok(
        formula.includes(
          "https://github.com/sebastian-software/palamedes/releases/download/palamedes-v2.6.0/palamedes-aarch64-apple-darwin.tar.gz",
        ),
      );
      assert.ok(
        formula.includes(
          "https://github.com/sebastian-software/palamedes/releases/download/palamedes-v2.6.0/palamedes-aarch64-unknown-linux-gnu.tar.gz",
        ),
      );
      assert.ok(
        formula.includes(
          "https://github.com/sebastian-software/palamedes/releases/download/palamedes-v2.6.0/palamedes-x86_64-unknown-linux-gnu.tar.gz",
        ),
      );
      assert.ok(formula.includes('bin.install "bin/pmds"'));
      assert.ok(
        formula.includes(
          '(share/"palamedes/locales").install Dir["share/palamedes/locales/*.pmd.json"]',
        ),
      );
      assert.ok(
        formula.includes('assert_match version.to_s, shell_output("#{bin}/pmds --version")'),
      );
      assert.ok(
        formula.includes(
          'assert_match "Aufruf:", shell_output("PALAMEDES_UI_LOCALE=de #{bin}/pmds --help")',
        ),
      );

      const sums = readFileSync(checksumsPath, "utf8").trim().split("\n");
      assert.equal(sums.length, 7);
      for (const [name, sha] of Object.entries(checksums)) {
        assert.match(sha, /^[a-f0-9]{64}$/u);
        assert.ok(sums.includes(`${sha}  ${name}`), `missing ${name} in SHA256SUMS`);
      }
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("rejects missing archives instead of writing a partial formula", () => {
    const workDir = mkdtempSync(join(tmpdir(), "palamedes-formula-incomplete-"));
    try {
      writeFileSync(join(workDir, "palamedes-aarch64-apple-darwin.tar.gz"), "partial\n", "utf8");
      assert.throws(
        () => generateCliReleaseMetadata({ dir: workDir, tag: "palamedes-v2.6.0" }),
        /Missing expected CLI release archive/u,
      );
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("rejects invalid checksum values in renderHomebrewFormula", () => {
    assert.throws(
      () =>
        renderHomebrewFormula({
          tag: "palamedes-v2.6.0",
          checksums: { "palamedes-aarch64-apple-darwin.tar.gz": "not-a-sha" },
        }),
      /Missing valid darwin arm64 archive sha256/u,
    );
  });
});
